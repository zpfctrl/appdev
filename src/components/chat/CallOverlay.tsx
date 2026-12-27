import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Mic, MicOff, Phone, PhoneOff, SwitchCamera, Video, VideoOff } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { CallSignalPayload } from '../../types';
import { hapticMedium, hapticSuccess } from '../../utils/haptics';
import { Avatar } from '../common/Avatar';

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun.miwifi.com:3478' },
    { urls: 'stun:stun.qq.com:3478' },
    { urls: 'stun:stun.cloudflare.com:3478' },
  ],
};

function formatCallDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const CallOverlay: React.FC = () => {
  const {
    config,
    partnerRole,
    activeCall,
    setActiveCall,
    sendCallSignal,
    registerCallSignalListener,
    sendCallLogMessage,
    showToast,
  } = useApp();

  const partner = config.profiles[partnerRole];

  const [muted, setMuted] = useState(false);
  const [camOff, setCamOff] = useState(false);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [elapsedSec, setElapsedSec] = useState(0);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const pendingIceRef = useRef<RTCIceCandidateInit[]>([]);
  const callRef = useRef(activeCall);
  callRef.current = activeCall;

  const cleanupMedia = useCallback(() => {
    try {
      pcRef.current?.close();
    } catch {
      // ignore
    }
    pcRef.current = null;
    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    localStreamRef.current = null;
    remoteStreamRef.current = null;
    pendingIceRef.current = [];
    setMuted(false);
    setCamOff(false);
    setElapsedSec(0);
  }, []);

  const createPeer = useCallback(
    (callId: string, callType: 'audio' | 'video') => {
      const pc = new RTCPeerConnection(RTC_CONFIG);
      pcRef.current = pc;

      pc.onicecandidate = (e) => {
        if (e.candidate) {
          sendCallSignal({
            callId,
            kind: 'ice',
            callType,
            candidate: e.candidate.toJSON(),
          });
        }
      };

      pc.ontrack = (e) => {
        const stream = e.streams[0] || new MediaStream([e.track]);
        remoteStreamRef.current = stream;
        if (remoteVideoRef.current) {
          remoteVideoRef.current.srcObject = stream;
        }
        if (remoteAudioRef.current) {
          remoteAudioRef.current.srcObject = stream;
          remoteAudioRef.current.play().catch(() => {});
        }
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'connected') {
          setActiveCall((prev) =>
            prev ? { ...prev, status: 'connected', startedAt: prev.startedAt || Date.now() } : null
          );
        }
      };

      return pc;
    },
    [sendCallSignal, setActiveCall]
  );

  // 去电自动初始化媒体并发送 WebRTC Offer
  useEffect(() => {
    if (!activeCall || activeCall.direction !== 'outgoing' || pcRef.current) return;
    let cancelled = false;

    const startOutgoing = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: activeCall.callType === 'video' ? { facingMode: 'user' } : false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        localStreamRef.current = stream;
        if (localVideoRef.current) localVideoRef.current.srcObject = stream;

        const pc = createPeer(activeCall.callId, activeCall.callType);
        stream.getTracks().forEach((track) => pc.addTrack(track, stream));

        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        sendCallSignal({
          callId: activeCall.callId,
          kind: 'offer',
          callType: activeCall.callType,
          sdp: offer,
        });
      } catch {
        showToast('需要允许麦克风/摄像头权限才能通话哦');
        cleanupMedia();
        setActiveCall(null);
      }
    };

    startOutgoing();
    return () => {
      cancelled = true;
    };
  }, [activeCall, createPeer, sendCallSignal, showToast, cleanupMedia, setActiveCall]);

  // 监听对方发来的信令
  useEffect(() => {
    const handler = async (sig: CallSignalPayload) => {
      const current = callRef.current;
      if (!current || sig.callId !== current.callId) return;

      if (sig.kind === 'answer' && sig.sdp && pcRef.current) {
        await pcRef.current.setRemoteDescription(new RTCSessionDescription(sig.sdp));
        for (const c of pendingIceRef.current) {
          await pcRef.current.addIceCandidate(new RTCIceCandidate(c)).catch(() => {});
        }
        pendingIceRef.current = [];
        setActiveCall((prev) =>
          prev ? { ...prev, status: 'connected', startedAt: Date.now() } : null
        );
        hapticSuccess();
      } else if (sig.kind === 'ice' && sig.candidate) {
        if (pcRef.current && pcRef.current.remoteDescription) {
          await pcRef.current.addIceCandidate(new RTCIceCandidate(sig.candidate)).catch(() => {});
        } else {
          pendingIceRef.current.push(sig.candidate);
        }
      } else if (sig.kind === 'reject') {
        showToast(`${partner.nickname} 暂时不太方便接听`);
        cleanupMedia();
        setActiveCall(null);
      } else if (sig.kind === 'hangup') {
        showToast('通话已结束');
        cleanupMedia();
        setActiveCall(null);
      }
    };

    registerCallSignalListener(handler);
    return () => registerCallSignalListener(null);
  }, [registerCallSignalListener, cleanupMedia, setActiveCall, showToast, partner.nickname]);

  // 计时器
  useEffect(() => {
    if (!activeCall || activeCall.status !== 'connected') return;
    const timer = window.setInterval(() => {
      setElapsedSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeCall?.status]);

  // 来电点击接听
  const handleAccept = async () => {
    if (!activeCall || !activeCall.incomingOffer) return;
    hapticSuccess();
    setActiveCall((prev) => (prev ? { ...prev, status: 'connecting' } : null));
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: activeCall.callType === 'video' ? { facingMode: 'user' } : false,
      });
      localStreamRef.current = stream;
      if (localVideoRef.current) localVideoRef.current.srcObject = stream;

      const pc = createPeer(activeCall.callId, activeCall.callType);
      stream.getTracks().forEach((track) => pc.addTrack(track, stream));

      await pc.setRemoteDescription(new RTCSessionDescription(activeCall.incomingOffer));
      for (const c of pendingIceRef.current) {
        await pc.addIceCandidate(new RTCIceCandidate(c)).catch(() => {});
      }
      pendingIceRef.current = [];

      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      sendCallSignal({
        callId: activeCall.callId,
        kind: 'answer',
        callType: activeCall.callType,
        sdp: answer,
      });
      setActiveCall((prev) =>
        prev ? { ...prev, status: 'connected', startedAt: Date.now() } : null
      );
    } catch {
      showToast('无法获取麦克风/摄像头权限，接听失败');
      sendCallSignal({
        callId: activeCall.callId,
        kind: 'reject',
        callType: activeCall.callType,
      });
      cleanupMedia();
      setActiveCall(null);
    }
  };

  // 挂断或拒接
  const handleHangup = async () => {
    if (!activeCall) return;
    hapticMedium();
    const isIncomingRinging =
      activeCall.direction === 'incoming' && activeCall.status === 'ringing';
    sendCallSignal({
      callId: activeCall.callId,
      kind: isIncomingRinging ? 'reject' : 'hangup',
      callType: activeCall.callType,
    });

    const label = activeCall.callType === 'video' ? '视频通话' : '语音通话';
    if (activeCall.status === 'connected') {
      await sendCallLogMessage(
        activeCall.callType,
        `${label} ${formatCallDuration(elapsedSec)}`,
        'ended'
      );
    } else if (activeCall.direction === 'outgoing') {
      await sendCallLogMessage(activeCall.callType, `${label}已取消`, 'cancelled');
    } else if (isIncomingRinging) {
      await sendCallLogMessage(activeCall.callType, `已婉拒${label}`, 'rejected');
    }

    cleanupMedia();
    setActiveCall(null);
  };

  const toggleMute = () => {
    const next = !muted;
    localStreamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = !next;
    });
    setMuted(next);
  };

  const toggleCamera = () => {
    const next = !camOff;
    localStreamRef.current?.getVideoTracks().forEach((t) => {
      t.enabled = !next;
    });
    setCamOff(next);
  };

  const switchCamera = async () => {
    if (!activeCall || activeCall.callType !== 'video' || !pcRef.current) return;
    const nextMode = facingMode === 'user' ? 'environment' : 'user';
    try {
      const newStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: nextMode },
      });
      const newTrack = newStream.getVideoTracks()[0];
      const sender = pcRef.current.getSenders().find((s) => s.track?.kind === 'video');
      if (sender && newTrack) {
        await sender.replaceTrack(newTrack);
      }
      localStreamRef.current?.getVideoTracks().forEach((t) => t.stop());
      if (localStreamRef.current && newTrack) {
        localStreamRef.current.removeTrack(localStreamRef.current.getVideoTracks()[0]);
        localStreamRef.current.addTrack(newTrack);
        if (localVideoRef.current) localVideoRef.current.srcObject = localStreamRef.current;
      }
      setFacingMode(nextMode);
    } catch {
      showToast('切换摄像头失败');
    }
  };

  return (
    <AnimatePresence>
      {activeCall && (
        <motion.div
          initial={{ opacity: 0, scale: 1.04 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 1.04 }}
          className="absolute inset-0 z-[95] bg-[#1C1C1E] text-white flex flex-col justify-between overflow-hidden"
        >
          {/* 隐藏音频播放节点 */}
          <audio ref={remoteAudioRef} autoPlay playsInline className="hidden" />

          {/* 视频模式下远端画面全屏 */}
          {activeCall.callType === 'video' && (
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className="absolute inset-0 w-full h-full object-cover"
            />
          )}

          {/* 背景优雅模糊渐变层 */}
          <div
            className={`absolute inset-0 ${
              activeCall.callType === 'video' && activeCall.status === 'connected'
                ? 'bg-gradient-to-b from-black/45 via-transparent to-black/65'
                : 'bg-[radial-gradient(circle_at_top,#3A3A48_0%,#1C1C1E_70%)]'
            }`}
          />

          {/* 视频模式下右上角本地画中画小窗 */}
          {activeCall.callType === 'video' && (
            <div className="absolute right-4 top-14 z-20 w-[96px] h-[138px] rounded-2xl overflow-hidden bg-black/50 border border-white/25 shadow-xl">
              <video
                ref={localVideoRef}
                autoPlay
                muted
                playsInline
                className={`w-full h-full object-cover ${camOff ? 'opacity-0' : ''}`}
              />
            </div>
          )}

          {/* 顶部对方头像与状态 */}
          <div className="relative z-10 safe-top pt-12 flex flex-col items-center text-center px-6">
            <motion.div
              animate={
                activeCall.status === 'ringing' ? { scale: [1, 1.08, 1] } : { scale: 1 }
              }
              transition={{ duration: 1.6, repeat: Infinity }}
              className="mb-4"
            >
              <Avatar value={partner.avatar} size={88} ringColor="rgba(255,255,255,0.35)" />
            </motion.div>
            <h2 className="text-[24px] font-semibold tracking-tight">{partner.nickname}</h2>
            <p className="text-[14px] text-white/75 mt-1.5 tabular-nums">
              {activeCall.status === 'connected'
                ? formatCallDuration(elapsedSec)
                : activeCall.direction === 'incoming'
                ? `邀请你进行${activeCall.callType === 'video' ? '视频' : '语音'}通话…`
                : `正在呼叫对方${activeCall.callType === 'video' ? '视频' : '语音'}通话…`}
            </p>
          </div>

          {/* 底部 Apple 通话控制按键 */}
          <div className="relative z-10 safe-bottom pb-10 px-8">
            {activeCall.direction === 'incoming' && activeCall.status === 'ringing' ? (
              <div className="flex items-center justify-around">
                <button
                  type="button"
                  onClick={handleHangup}
                  className="flex flex-col items-center gap-2"
                >
                  <span className="w-16 h-16 rounded-full bg-[#FF3B30] flex items-center justify-center shadow-lg active:scale-90 transition-transform">
                    <PhoneOff className="w-7 h-7 text-white" />
                  </span>
                  <span className="text-[12px] text-white/80">挂断</span>
                </button>

                <button
                  type="button"
                  onClick={handleAccept}
                  className="flex flex-col items-center gap-2"
                >
                  <span className="w-16 h-16 rounded-full bg-[#34C759] flex items-center justify-center shadow-lg active:scale-90 transition-transform">
                    <Phone className="w-7 h-7 text-white" />
                  </span>
                  <span className="text-[12px] text-white/80">接听</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center justify-around">
                <button
                  type="button"
                  onClick={toggleMute}
                  className="flex flex-col items-center gap-2"
                >
                  <span
                    className={`w-14 h-14 rounded-full flex items-center justify-center backdrop-blur-md transition-colors ${
                      muted ? 'bg-white text-[#1C1C1E]' : 'bg-white/18 text-white'
                    }`}
                  >
                    {muted ? <MicOff className="w-6 h-6" /> : <Mic className="w-6 h-6" />}
                  </span>
                  <span className="text-[11px] text-white/75">{muted ? '已静音' : '静音'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleHangup}
                  className="flex flex-col items-center gap-2"
                >
                  <span className="w-16 h-16 rounded-full bg-[#FF3B30] flex items-center justify-center shadow-xl active:scale-90 transition-transform">
                    <PhoneOff className="w-7 h-7 text-white" />
                  </span>
                  <span className="text-[11px] text-white/80">挂断</span>
                </button>

                {activeCall.callType === 'video' ? (
                  <>
                    <button
                      type="button"
                      onClick={toggleCamera}
                      className="flex flex-col items-center gap-2"
                    >
                      <span
                        className={`w-14 h-14 rounded-full flex items-center justify-center backdrop-blur-md ${
                          camOff ? 'bg-white text-[#1C1C1E]' : 'bg-white/18 text-white'
                        }`}
                      >
                        {camOff ? <VideoOff className="w-6 h-6" /> : <Video className="w-6 h-6" />}
                      </span>
                      <span className="text-[11px] text-white/75">
                        {camOff ? '开镜头' : '关镜头'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={switchCamera}
                      className="flex flex-col items-center gap-2"
                    >
                      <span className="w-14 h-14 rounded-full bg-white/18 text-white flex items-center justify-center backdrop-blur-md">
                        <SwitchCamera className="w-6 h-6" />
                      </span>
                      <span className="text-[11px] text-white/75">翻转</span>
                    </button>
                  </>
                ) : (
                  <div className="w-14" />
                )}
              </div>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
