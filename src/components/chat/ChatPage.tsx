import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Film,
  Heart,
  HeartPulse,
  Image as ImageIcon,
  Keyboard,
  Loader2,
  Lock,
  Mail,
  MapPin,
  MapPinned,
  Mic,
  Phone,
  Play,
  Plus,
  Send,
  Smile,
  Sparkles,
  Square,
  Sticker,
  TrainFront,
  Trash2,
  UtensilsCrossed,
  Video,
  Volume2,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { getTodayQuestion } from '../../data/foodCatalog';
import { STATUS_PRESETS } from '../../data/mockData';
import type { ChatLocationMeta, ChatMessage } from '../../types';
import {
  addDays,
  getDaysTogether,
  getTodayISO,
  pad2,
  parseDateISO,
} from '../../utils/date';
import { hapticLight, hapticMedium } from '../../utils/haptics';
import { useViewport } from '../../utils/useViewport';
import schemaSqlRaw from '../../../supabase/schema.sql?raw';
import { Avatar } from '../common/Avatar';
import { SheetModal } from '../common/SheetModal';
import { LocationPickerModal, LocationViewerModal } from './LocationModal';

const QUICK_EMOJIS = [
  '❤️', '🥰', '😘', '🥺', '😂', '😭', '😤', '🤗', '✨', '🌸', '🧋', '🍜', '🌙', '💤', '👍', '🫶',
];

const POKE_ACTIONS = [
  '轻轻拍了拍你的肩膀',
  '隔空摸了摸你的头',
  '偷偷塞给你一颗草莓糖',
  '给你送了一个暖暖的抱抱',
  '戳了戳你的脸颊',
];

function formatChatTime(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const isSameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  const hhmm = `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  if (isSameDay) return hhmm;
  return `${d.getMonth() + 1}月${d.getDate()}日 ${hhmm}`;
}

export const ChatPage: React.FC = () => {
  const {
    config,
    currentRole,
    partnerRole,
    partnerOnline,
    chats,
    stickers,
    chatTableMissing,
    sendTextMessage,
    sendImageMessage,
    sendStickerMessage,
    sendVideoMessage,
    sendAudioMessage,
    sendLocationMessage,
    saveImageAsSticker,
    deleteSticker,
    markAllChatRead,
    notifyTyping,
    startCall,
    pokePartner,
    updateMyStatus,
    updateSharedSpace,
    submitDailyAnswer,
    setActiveTab,
    openLetterComposer,
    showToast,
  } = useApp();

  const { isKeyboardOpen, viewportHeight } = useViewport();

  const me = config.profiles[currentRole];
  const partner = config.profiles[partnerRole];
  const today = getTodayISO();

  // 顶部 Apple 灵动小窝条展开/收起
  const [hubExpanded, setHubExpanded] = useState(false);
  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [meetModalOpen, setMeetModalOpen] = useState(false);
  const [meetDateInput, setMeetDateInput] = useState(config.nextMeetDate || today);
  const [meetNoteInput, setMeetNoteInput] = useState(config.nextMeetNote || '');
  const [dailyAnswerInput, setDailyAnswerInput] = useState('');

  // 输入栏与扩展面板状态
  const [text, setText] = useState('');
  const [voiceMode, setVoiceMode] = useState(false);
  const [panelMode, setPanelMode] = useState<'none' | 'emoji' | 'tools'>('none');
  const [emojiTab, setEmojiTab] = useState<'classic' | 'stickers'>('classic');
  const [managingStickers, setManagingStickers] = useState(false);
  const [savingStickerUrl, setSavingStickerUrl] = useState<string | null>(null);
  const [uploadingMedia, setUploadingMedia] = useState<string | null>(null);

  // 语音录制
  const [recording, setRecording] = useState(false);
  const [recordSec, setRecordSec] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);
  const recordStartRef = useRef<number>(0);

  // 语音播放
  const [playingId, setPlayingId] = useState<string | null>(null);
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);

  // 图片灯箱 & 定位弹窗
  const [previewImg, setPreviewImg] = useState<string | null>(null);
  const [locPickerOpen, setLocPickerOpen] = useState(false);
  const [viewingLoc, setViewingLoc] = useState<{
    loc: ChatLocationMeta;
    senderName: string;
  } | null>(null);

  const imgInputRef = useRef<HTMLInputElement>(null);
  const stickerFileInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const textInputRef = useRef<HTMLInputElement>(null);
  const msgListRef = useRef<HTMLDivElement>(null);
  const scrollEndRef = useRef<HTMLDivElement>(null);

  const stickerUrlSet = useMemo(() => new Set(stickers.map((s) => s.url)), [stickers]);

  const scrollToLatest = useCallback((smooth = false) => {
    const el = msgListRef.current;
    if (!el) return;
    if (smooth) {
      el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    } else {
      el.scrollTop = el.scrollHeight;
    }
  }, []);

  const daysTogether = useMemo(() => getDaysTogether(config.startDate), [config.startDate]);

  const nextMeetInfo = useMemo(() => {
    if (!config.nextMeetDate) return null;
    const target = parseDateISO(config.nextMeetDate);
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const diff = Math.round((target.getTime() - todayStart.getTime()) / 86400000);
    return { diff, note: config.nextMeetNote };
  }, [config.nextMeetDate, config.nextMeetNote]);

  // 经期温柔关怀提醒计算（临近前3天或经期内提醒）
  const careHint = useMemo(() => {
    const c = config.careCycle;
    if (!c?.enabled || !c.lastStartDate) return null;
    const last = parseDateISO(c.lastStartDate);
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    let nextStart = addDays(last, c.cycleDays || 28);
    while (addDays(nextStart, c.durationDays || 5).getTime() < todayStart.getTime()) {
      nextStart = addDays(nextStart, c.cycleDays || 28);
    }
    const diff = Math.round((nextStart.getTime() - todayStart.getTime()) / 86400000);
    if (diff >= -((c.durationDays || 5) - 1) && diff <= 3) {
      const targetName =
        c.ownerSlot === currentRole ? '你' : partner.nickname;
      if (diff > 0) {
        return `🌸 贴心关怀：${targetName}距离生理期还有 ${diff} 天，记得备点热饮少着凉`;
      }
      return `🌸 贴心关怀：${targetName}这几天正值特殊时期，记得多喝热水、温柔哄哄哦`;
    }
    return null;
  }, [config.careCycle, currentRole, partner.nickname]);

  // 每日一问双盲状态
  const todayQuestion = useMemo(() => getTodayQuestion(today), [today]);
  const todayAnswers = config.dailyAnswers?.[today] || {};
  const myDailyAns = todayAnswers[currentRole];
  const partnerDailyAns = todayAnswers[partnerRole];
  const bothAnswered = Boolean(myDailyAns && partnerDailyAns);

  // 进入聊天页或收到/发出新消息时自动滚到底部并标记已读
  useEffect(() => {
    markAllChatRead();
    requestAnimationFrame(() => scrollToLatest(false));
    const t = window.setTimeout(() => scrollToLatest(false), 60);
    return () => window.clearTimeout(t);
  }, [chats.length, markAllChatRead, scrollToLatest]);

  // 软键盘弹起、可视视口高度变化或面板展开时自动将最新已发消息顶至输入框正上方
  useEffect(() => {
    if (isKeyboardOpen || panelMode !== 'none') {
      requestAnimationFrame(() => scrollToLatest(false));
      const t1 = window.setTimeout(() => scrollToLatest(false), 120);
      const t2 = window.setTimeout(() => scrollToLatest(false), 300);
      return () => {
        window.clearTimeout(t1);
        window.clearTimeout(t2);
      };
    }
  }, [isKeyboardOpen, viewportHeight, panelMode, scrollToLatest]);

  const handleSendText = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!text.trim()) return;
    const content = text;
    setText('');
    await sendTextMessage(content);
    requestAnimationFrame(() => scrollToLatest(false));
    window.setTimeout(() => scrollToLatest(false), 60);
  };

  const handleSaveImgToSticker = async (imgUrl: string) => {
    if (savingStickerUrl) return;
    setSavingStickerUrl(imgUrl);
    try {
      await saveImageAsSticker(imgUrl);
    } finally {
      setSavingStickerUrl(null);
    }
  };

  const handlePickStickerFromGallery = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingMedia('正在把图片转成表情…');
    try {
      await saveImageAsSticker(file);
      setEmojiTab('stickers');
    } finally {
      setUploadingMedia(null);
      e.target.value = '';
    }
  };

  const handlePickImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPanelMode('none');
    setUploadingMedia('正在发送图片…');
    try {
      await sendImageMessage(file);
    } catch {
      showToast('图片发送失败，请重试');
    } finally {
      setUploadingMedia(null);
      e.target.value = '';
    }
  };

  const handlePickVideo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPanelMode('none');
    setUploadingMedia('正在上传短视频…');
    try {
      await sendVideoMessage(file);
    } catch {
      showToast('视频发送失败，请检查文件大小后重试');
    } finally {
      setUploadingMedia(null);
      e.target.value = '';
    }
  };

  // 开始录音（兼容 iOS Safari audio/mp4 与 Android audio/webm）
  const startRecording = async () => {
    if (recording) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferredTypes = [
        'audio/mp4',
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/ogg',
      ];
      const mimeType =
        typeof MediaRecorder !== 'undefined'
          ? preferredTypes.find((t) => MediaRecorder.isTypeSupported?.(t)) || ''
          : '';
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      audioChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      recorder.start();
      mediaRecorderRef.current = recorder;
      recordStartRef.current = Date.now();
      setRecording(true);
      setRecordSec(0);
      hapticMedium();

      recordTimerRef.current = window.setInterval(() => {
        setRecordSec(Math.floor((Date.now() - recordStartRef.current) / 1000));
      }, 250);
    } catch {
      showToast('需要允许麦克风权限才能发送语音哦');
    }
  };

  const stopRecording = (send: boolean) => {
    const recorder = mediaRecorderRef.current;
    if (!recorder) return;
    if (recordTimerRef.current) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    const elapsed = Math.max(1, Math.round((Date.now() - recordStartRef.current) / 1000));
    const finalMime = recorder.mimeType || 'audio/webm';

    recorder.onstop = async () => {
      recorder.stream.getTracks().forEach((t) => t.stop());
      setRecording(false);
      setRecordSec(0);
      if (send && audioChunksRef.current.length > 0) {
        const blob = new Blob(audioChunksRef.current, { type: finalMime });
        setUploadingMedia('正在发送语音…');
        try {
          await sendAudioMessage(blob, elapsed, finalMime);
        } catch {
          showToast('语音发送失败');
        } finally {
          setUploadingMedia(null);
        }
      }
      audioChunksRef.current = [];
    };

    try {
      recorder.stop();
    } catch {
      setRecording(false);
    }
    mediaRecorderRef.current = null;
  };

  const togglePlayAudio = (msg: ChatMessage) => {
    if (!msg.mediaUrl) return;
    if (playingId === msg.id) {
      audioPlayerRef.current?.pause();
      setPlayingId(null);
      return;
    }
    if (audioPlayerRef.current) {
      audioPlayerRef.current.pause();
    }
    const audio = new Audio(msg.mediaUrl);
    audioPlayerRef.current = audio;
    setPlayingId(msg.id);
    audio.onended = () => setPlayingId(null);
    audio.onerror = () => {
      setPlayingId(null);
      showToast('语音播放失败，当前设备可能不支持该编码');
    };
    audio.play().catch(() => setPlayingId(null));
  };

  const handlePoke = () => {
    const action = POKE_ACTIONS[Math.floor(Math.random() * POKE_ACTIONS.length)];
    pokePartner(action);
    showToast(`你${action.replace('你', partner.nickname)}`);
  };

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* 顶部 Apple 灵动小窝胶囊条（可一键展开/收起） */}
      <div className="px-3.5 pt-2 pb-1.5 shrink-0 z-10">
        <div className="apple-card rounded-[20px] overflow-hidden">
          <button
            type="button"
            onClick={() => {
              hapticLight();
              setHubExpanded((v) => !v);
            }}
            className="w-full px-3.5 py-2 flex items-center justify-between gap-2 text-left active:bg-black/[0.02] transition-colors"
          >
            <div className="flex items-center gap-2 min-w-0 text-[12px]">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FFF1F0] text-[#FF5E62] font-semibold shrink-0 tabular-nums">
                <Heart className="w-3 h-3 fill-[#FF5E62]" />
                第 {daysTogether} 天
              </span>
              {nextMeetInfo && nextMeetInfo.diff >= 0 ? (
                <span className="text-[#3A3A3C] truncate font-medium">
                  {nextMeetInfo.diff === 0
                    ? '🎉 今天见面啦'
                    : `距下次见面 ${nextMeetInfo.diff} 天`}
                </span>
              ) : (
                <span className="text-[#8E8E93] truncate">点此展开小窝状态与每日一问</span>
              )}
            </div>
            <span className="inline-flex items-center gap-1 text-[11px] text-[#8E8E93] shrink-0">
              <span>{me.status.emoji}</span>
              {hubExpanded ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </span>
          </button>

          {/* 经期温柔关怀提醒（仅临近时自动出现） */}
          {careHint && !hubExpanded && (
            <div className="px-3.5 pb-2 text-[11px] text-[#FF5E62] font-medium flex items-center gap-1.5">
              <HeartPulse className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{careHint}</span>
            </div>
          )}

          {/* 展开态：完整双人互动小窝 + 每日一问双盲默契 */}
          <AnimatePresence>
            {hubExpanded && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden border-t border-black/[0.05]"
              >
                <div className="p-3.5 space-y-3 bg-[#FAFAFC]">
                  {/* 双人状态与拍一拍 */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setStatusModalOpen(true)}
                      className="rounded-2xl bg-white border border-black/[0.05] p-2.5 flex items-center gap-2.5 text-left active:scale-95 transition-transform"
                    >
                      <Avatar value={me.avatar} size={38} ringColor={me.themeColor} />
                      <div className="min-w-0">
                        <div className="text-[12px] font-semibold text-[#1C1C1E] truncate">
                          {me.nickname}
                        </div>
                        <div className="text-[11px] text-[#8E8E93] truncate">
                          {me.status.emoji} {me.status.label}
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={handlePoke}
                      className="rounded-2xl bg-white border border-black/[0.05] p-2.5 flex items-center gap-2.5 text-left active:scale-95 transition-transform"
                    >
                      <div className="relative">
                        <Avatar value={partner.avatar} size={38} ringColor={partner.themeColor} />
                        {partnerOnline && (
                          <span className="absolute -right-0.5 -bottom-0.5 w-2.5 h-2.5 rounded-full bg-[#34C759] ring-2 ring-white" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-[12px] font-semibold text-[#1C1C1E] truncate">
                          拍一拍 {partner.nickname}
                        </div>
                        <div className="text-[10.5px] text-[#FF5E62] truncate">轻点发送震动 👋</div>
                      </div>
                    </button>
                  </div>

                  {/* 下次见面倒计时设置条 */}
                  <button
                    type="button"
                    onClick={() => {
                      setMeetDateInput(config.nextMeetDate || today);
                      setMeetNoteInput(config.nextMeetNote || '');
                      setMeetModalOpen(true);
                    }}
                    className="w-full rounded-2xl bg-[#EDFBF0] border border-[#C5F0CF] px-3 py-2 flex items-center justify-between text-[12px] text-[#1D7A34]"
                  >
                    <span className="inline-flex items-center gap-1.5 truncate font-medium">
                      <TrainFront className="w-3.5 h-3.5 shrink-0" />
                      {nextMeetInfo && nextMeetInfo.diff >= 0
                        ? `下次见面还有 ${nextMeetInfo.diff} 天${
                            nextMeetInfo.note ? ` · ${nextMeetInfo.note}` : ''
                          }`
                        : '点此定下我们下次见面的日子'}
                    </span>
                    <span className="text-[11px] opacity-75 shrink-0 ml-2">修改</span>
                  </button>

                  {/* 每日一问 · 双盲默契问答 */}
                  <div className="rounded-2xl bg-white border border-black/[0.06] p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#007AFF]">
                        <Sparkles className="w-3.5 h-3.5" />
                        每日一问 · 双盲默契
                      </span>
                      <span className="text-[10px] text-[#8E8E93]">双方答完即解锁</span>
                    </div>
                    <p className="text-[12.5px] font-medium text-[#1C1C1E] leading-snug">
                      {todayQuestion}
                    </p>

                    {bothAnswered ? (
                      <div className="space-y-1.5 pt-1 text-[12px]">
                        <div className="rounded-xl bg-[#F2F2F7] px-2.5 py-1.5">
                          <span className="font-semibold text-[#1C1C1E]">{me.nickname}：</span>
                          <span className="text-[#3A3A3C]">{myDailyAns}</span>
                        </div>
                        <div className="rounded-xl bg-[#FFF1F0] px-2.5 py-1.5">
                          <span className="font-semibold text-[#FF5E62]">{partner.nickname}：</span>
                          <span className="text-[#3A3A3C]">{partnerDailyAns}</span>
                        </div>
                      </div>
                    ) : myDailyAns ? (
                      <div className="rounded-xl bg-[#F2F2F7] px-3 py-2 text-[11.5px] text-[#636366] flex items-center gap-1.5">
                        <Lock className="w-3.5 h-3.5 text-[#8E8E93] shrink-0" />
                        <span>你已作答，等待 {partner.nickname} 回答后解锁双方答案</span>
                      </div>
                    ) : (
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={dailyAnswerInput}
                          onChange={(e) => setDailyAnswerInput(e.target.value)}
                          placeholder={
                            partnerDailyAns
                              ? `${partner.nickname} 已作答！写下你的答案立刻解锁…`
                              : '写下你的走心回答…'
                          }
                          className="flex-1 rounded-xl bg-[#F2F2F7] px-3 py-1.5 text-[13px] outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (!dailyAnswerInput.trim()) return;
                            submitDailyAnswer(today, dailyAnswerInput);
                            setDailyAnswerInput('');
                          }}
                          className="px-3 py-1.5 rounded-xl bg-[#007AFF] text-white text-[12px] font-medium shrink-0"
                        >
                          封存
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* 若云端尚未运行 v2 SQL 建 chat_messages 表，给出温和的一键复制提醒 */}
        {chatTableMissing && (
          <div className="mt-2 rounded-2xl bg-[#FFF7E8] border border-[#FFE0A3] px-3 py-2 flex items-center justify-between gap-2 text-[11px] text-[#9A5B00]">
            <span className="leading-snug">
              需在 Supabase 运行一次新版建表 SQL 以云端永久保存聊天记录
            </span>
            <button
              type="button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(schemaSqlRaw);
                  showToast('已复制新版 SQL，去 Supabase SQL Editor 粘贴运行即可');
                } catch {
                  showToast('请打开 supabase/schema.sql 复制运行');
                }
              }}
              className="shrink-0 px-2.5 py-1 rounded-full bg-white border border-[#FFD480] font-semibold inline-flex items-center gap-1"
            >
              <Copy className="w-3 h-3" />
              复制SQL
            </button>
          </div>
        )}
      </div>

      {/* 微信级实时消息流 */}
      <div
        ref={msgListRef}
        onClick={() => panelMode !== 'none' && setPanelMode('none')}
        className="flex-1 min-h-0 overflow-y-auto no-scrollbar px-3.5 py-2 space-y-3"
      >
        {chats.length === 0 && (
          <div className="py-16 text-center space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-white shadow-sm mx-auto flex items-center justify-center text-[22px]">
              💬
            </div>
            <p className="text-[13px] text-[#8E8E93]">
              发一句「想你啦」开启你们的私密实时聊天吧
            </p>
          </div>
        )}

        {chats.map((msg, idx) => {
          const isMine = msg.sender === currentRole;
          const prev = chats[idx - 1];
          const showTime =
            !prev ||
            new Date(msg.createdAt).getTime() - new Date(prev.createdAt).getTime() > 5 * 60000;

          if (msg.type === 'poke') {
            return (
              <div key={msg.id} className="text-center py-1">
                <span className="inline-block px-3 py-1 rounded-full bg-black/[0.05] text-[11px] text-[#636366]">
                  💕 {msg.content}
                </span>
              </div>
            );
          }

          return (
            <div key={msg.id} className="space-y-2">
              {showTime && (
                <div className="text-center">
                  <span className="text-[10.5px] text-[#8E8E93] bg-black/[0.04] px-2.5 py-0.5 rounded-full">
                    {formatChatTime(msg.createdAt)}
                  </span>
                </div>
              )}

              <div className={`flex items-end gap-2 ${isMine ? 'flex-row-reverse' : 'flex-row'}`}>
                <Avatar
                  value={isMine ? me.avatar : partner.avatar}
                  size={34}
                  ringColor="rgba(255,255,255,0.9)"
                />

                <div className={`max-w-[74%] flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
                  {/* 文字气泡 */}
                  {msg.type === 'text' && (
                    <div
                      className={`px-3.5 py-2.5 text-[14.5px] leading-relaxed break-words whitespace-pre-wrap shadow-[0_2px_8px_rgba(0,0,0,0.04)] ${
                        isMine
                          ? 'bg-[linear-gradient(135deg,#FF746C_0%,#FF5E62_100%)] text-white rounded-[20px] rounded-br-[6px]'
                          : 'bg-white text-[#1C1C1E] rounded-[20px] rounded-bl-[6px] border border-black/[0.04]'
                      }`}
                    >
                      {msg.content}
                    </div>
                  )}

                  {/* 图片 / 自定义表情包气泡 */}
                  {msg.type === 'image' && msg.mediaUrl && (
                    <div className={`flex flex-col ${isMine ? 'items-end' : 'items-start'} gap-1`}>
                      <button
                        type="button"
                        onClick={() => setPreviewImg(msg.mediaUrl!)}
                        className={
                          msg.metadata?.isSticker
                            ? 'rounded-2xl overflow-hidden active:scale-95 transition-transform bg-transparent'
                            : 'rounded-[20px] overflow-hidden border border-black/[0.06] shadow-sm active:scale-[0.98] transition-transform bg-white'
                        }
                      >
                        <img
                          src={msg.mediaUrl}
                          alt={msg.metadata?.isSticker ? '自定义表情' : '聊天图片'}
                          onLoad={() => scrollToLatest(false)}
                          className={
                            msg.metadata?.isSticker
                              ? 'max-w-[132px] max-h-[132px] object-contain block'
                              : 'max-w-[220px] max-h-[260px] object-cover block'
                          }
                        />
                      </button>

                      {/* 一键把图片转成存入表情按钮 */}
                      <button
                        type="button"
                        disabled={savingStickerUrl === msg.mediaUrl}
                        onClick={() => handleSaveImgToSticker(msg.mediaUrl!)}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium transition-all active:scale-95 ${
                          stickerUrlSet.has(msg.mediaUrl)
                            ? 'bg-[#EDFBF0] text-[#1D7A34]'
                            : 'bg-white/90 text-[#636366] border border-black/[0.06]'
                        }`}
                      >
                        {savingStickerUrl === msg.mediaUrl ? (
                          <Loader2 className="w-2.5 h-2.5 animate-spin" />
                        ) : stickerUrlSet.has(msg.mediaUrl) ? (
                          <Check className="w-2.5 h-2.5" />
                        ) : (
                          <Sticker className="w-2.5 h-2.5 text-[#FF5E62]" />
                        )}
                        <span>
                          {stickerUrlSet.has(msg.mediaUrl) ? '已存表情' : '存为表情'}
                        </span>
                      </button>
                    </div>
                  )}

                  {/* 视频气泡 */}
                  {msg.type === 'video' && msg.mediaUrl && (
                    <div className="rounded-[20px] overflow-hidden border border-black/[0.08] shadow-sm bg-black max-w-[235px]">
                      <video
                        src={msg.mediaUrl}
                        controls
                        playsInline
                        preload="metadata"
                        className="w-full max-h-[260px] block"
                      />
                    </div>
                  )}

                  {/* 语音气泡 */}
                  {msg.type === 'audio' && (
                    <button
                      type="button"
                      onClick={() => togglePlayAudio(msg)}
                      style={{
                        minWidth: Math.min(200, 92 + (msg.metadata?.durationSec || 2) * 8),
                      }}
                      className={`px-3.5 py-2.5 rounded-[20px] flex items-center gap-2.5 shadow-xs active:scale-95 transition-transform ${
                        isMine
                          ? 'bg-[linear-gradient(135deg,#FF746C_0%,#FF5E62_100%)] text-white rounded-br-[6px] justify-end'
                          : 'bg-white text-[#1C1C1E] border border-black/[0.05] rounded-bl-[6px]'
                      }`}
                    >
                      {playingId === msg.id ? (
                        <Volume2 className="w-4 h-4 animate-pulse shrink-0" />
                      ) : (
                        <Play className="w-3.5 h-3.5 fill-current shrink-0" />
                      )}
                      <span className="text-[13.5px] font-medium tabular-nums">
                        {msg.metadata?.durationSec || 1}″
                      </span>
                    </button>
                  )}

                  {/* 实时位置卡片气泡 */}
                  {msg.type === 'location' && msg.metadata?.location && (
                    <button
                      type="button"
                      onClick={() =>
                        setViewingLoc({
                          loc: msg.metadata!.location!,
                          senderName: isMine ? me.nickname : partner.nickname,
                        })
                      }
                      className="w-[226px] rounded-[20px] overflow-hidden bg-white border border-black/[0.07] shadow-[0_4px_16px_rgba(0,0,0,0.06)] text-left active:scale-[0.98] transition-transform"
                    >
                      <div className="h-[88px] bg-[linear-gradient(135deg,#E6F2FF_0%,#EDFBF0_100%)] relative flex items-center justify-center overflow-hidden">
                        <div className="absolute inset-0 opacity-25 bg-[radial-gradient(#007AFF_1px,transparent_1px)] [background-size:14px_14px]" />
                        <div className="relative z-10 w-9 h-9 rounded-full bg-[#FF3B30] text-white flex items-center justify-center shadow-lg ring-4 ring-[#FF3B30]/20">
                          <MapPin className="w-5 h-5" />
                        </div>
                      </div>
                      <div className="p-3">
                        <div className="text-[13px] font-semibold text-[#1C1C1E] truncate">
                          {msg.metadata.location.address}
                        </div>
                        <div className="text-[11px] text-[#8E8E93] truncate mt-0.5">
                          {msg.metadata.location.detail || '点击查看实时地图并导航'}
                        </div>
                      </div>
                    </button>
                  )}

                  {/* 通话记录气泡 */}
                  {msg.type === 'call' && (
                    <div
                      className={`px-3.5 py-2 rounded-[18px] text-[13px] flex items-center gap-2 ${
                        isMine
                          ? 'bg-[#FFF1F0] text-[#D94A4A] border border-[#FFD6D3]'
                          : 'bg-white text-[#1C1C1E] border border-black/[0.06]'
                      }`}
                    >
                      {msg.metadata?.callType === 'video' ? (
                        <Video className="w-4 h-4 shrink-0" />
                      ) : (
                        <Phone className="w-4 h-4 shrink-0" />
                      )}
                      <span>{msg.content}</span>
                    </div>
                  )}

                  {/* 已读状态指示 */}
                  {isMine && (
                    <span className="text-[9.5px] text-[#AEAEB2] mt-0.5 pr-1 flex items-center gap-0.5">
                      {msg.isRead ? (
                        <>
                          <Check className="w-2.5 h-2.5 text-[#34C759]" />
                          已读
                        </>
                      ) : (
                        '已送达'
                      )}
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })}

        {uploadingMedia && (
          <div className="flex justify-end">
            <div className="px-3.5 py-2 rounded-2xl bg-white border border-black/[0.06] text-[12px] text-[#8E8E93] flex items-center gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#007AFF]" />
              <span>{uploadingMedia}</span>
            </div>
          </div>
        )}

        <div ref={scrollEndRef} className="h-2" />
      </div>

      {/* 微信级输入栏与扩展工具区（键盘弹起时紧贴软键盘上沿，键盘收起时预留悬浮底栏高度） */}
      <div
        className={`shrink-0 apple-glass border-t px-3 pt-2 z-20 transition-[padding] duration-150 ${
          isKeyboardOpen
            ? 'pb-2.5'
            : 'pb-[calc(max(env(safe-area-inset-bottom,0px),10px)+72px)]'
        }`}
      >
        <div className="flex items-center gap-2">
          {/* 语音 / 键盘切换按钮 */}
          <button
            type="button"
            onClick={() => {
              hapticLight();
              setVoiceMode((v) => !v);
              setPanelMode('none');
            }}
            aria-label={voiceMode ? '切回键盘输入' : '切换语音录制'}
            className="w-9 h-9 rounded-full bg-[#F2F2F7] text-[#1C1C1E] flex items-center justify-center shrink-0 active:scale-90 transition-transform"
          >
            {voiceMode ? <Keyboard className="w-4.5 h-4.5" /> : <Mic className="w-4.5 h-4.5" />}
          </button>

          {/* 录音条 或 文本输入框 */}
          {voiceMode ? (
            recording ? (
              <div className="flex-1 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => stopRecording(false)}
                  className="px-3 py-2 rounded-full bg-[#F2F2F7] text-[#8E8E93] text-[12.5px] font-medium"
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={() => stopRecording(true)}
                  className="flex-1 py-2 rounded-full bg-[#FF3B30] text-white text-[13px] font-semibold flex items-center justify-center gap-2 shadow-sm animate-pulse"
                >
                  <Square className="w-3.5 h-3.5 fill-white" />
                  <span>录音中 {recordSec}″ · 点此发送</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={startRecording}
                className="flex-1 py-2.5 rounded-full bg-white border border-black/[0.08] text-[14px] font-medium text-[#1C1C1E] shadow-2xs active:scale-[0.98] transition-transform"
              >
                点击开始说语音消息
              </button>
            )
          ) : (
            <form onSubmit={handleSendText} className="flex-1 flex items-center">
              <input
                ref={textInputRef}
                type="text"
                value={text}
                onFocus={() => {
                  setPanelMode('none');
                  requestAnimationFrame(() => scrollToLatest(false));
                  window.setTimeout(() => scrollToLatest(false), 120);
                  window.setTimeout(() => scrollToLatest(false), 320);
                }}
                onChange={(e) => {
                  setText(e.target.value);
                  notifyTyping();
                }}
                placeholder={`给 ${partner.nickname} 发消息…`}
                className="w-full rounded-full bg-[#F2F2F7] px-4 py-2 text-[15px] outline-none focus:ring-2 focus:ring-[#FF6B6B]/35"
              />
            </form>
          )}

          {/* 表情按钮 */}
          <button
            type="button"
            onClick={() => {
              setVoiceMode(false);
              setPanelMode((p) => (p === 'emoji' ? 'none' : 'emoji'));
            }}
            aria-label="常用表情"
            className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 active:scale-90 transition-transform ${
              panelMode === 'emoji' ? 'bg-[#FFF1F0] text-[#FF5E62]' : 'bg-[#F2F2F7] text-[#1C1C1E]'
            }`}
          >
            <Smile className="w-4.5 h-4.5" />
          </button>

          {/* 有文字时显示发送键，无文字时显示 + 号工具屉 */}
          {text.trim() && !voiceMode ? (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => handleSendText()}
              className="w-9 h-9 rounded-full bg-[#FF5E62] text-white flex items-center justify-center shrink-0 shadow-[0_4px_12px_rgba(255,94,98,0.35)] active:scale-90 transition-transform"
              aria-label="发送消息"
            >
              <Send className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setPanelMode((p) => (p === 'tools' ? 'none' : 'tools'))}
              aria-label="更多发送功能"
              className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 active:scale-90 transition-transform ${
                panelMode === 'tools'
                  ? 'bg-[#1C1C1E] text-white rotate-45'
                  : 'bg-[#F2F2F7] text-[#1C1C1E]'
              }`}
            >
              <Plus className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* 快捷表情与自定义图片表情包面板 */}
        <AnimatePresence>
          {panelMode === 'emoji' && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden"
            >
              <div className="pt-2.5 pb-1 space-y-2.5">
                {/* 表情分页栏 */}
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex bg-[#F2F2F7] rounded-full p-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setEmojiTab('classic');
                        setManagingStickers(false);
                      }}
                      className={`px-3 py-1 rounded-full text-[11.5px] font-medium transition-colors ${
                        emojiTab === 'classic'
                          ? 'bg-white text-[#1C1C1E] shadow-xs'
                          : 'text-[#636366]'
                      }`}
                    >
                      😊 经典表情
                    </button>
                    <button
                      type="button"
                      onClick={() => setEmojiTab('stickers')}
                      className={`px-3 py-1 rounded-full text-[11.5px] font-medium transition-colors inline-flex items-center gap-1 ${
                        emojiTab === 'stickers'
                          ? 'bg-white text-[#FF5E62] shadow-xs'
                          : 'text-[#636366]'
                      }`}
                    >
                      <Heart className="w-3 h-3 fill-current" />
                      <span>收藏表情 ({stickers.length})</span>
                    </button>
                  </div>

                  {emojiTab === 'stickers' && stickers.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setManagingStickers((v) => !v)}
                      className="text-[11.5px] font-medium text-[#007AFF] px-2 py-1"
                    >
                      {managingStickers ? '完成' : '管理'}
                    </button>
                  )}
                </div>

                {emojiTab === 'classic' ? (
                  <div className="grid grid-cols-8 gap-1.5">
                    {QUICK_EMOJIS.map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => setText((prev) => prev + em)}
                        className="h-10 rounded-xl bg-white/80 hover:bg-white text-[22px] flex items-center justify-center active:scale-90 transition-transform"
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="max-h-[196px] overflow-y-auto no-scrollbar">
                    <div className="grid grid-cols-5 gap-2">
                      {/* 第一格：从相册直接把图片转成表情存入 */}
                      <button
                        type="button"
                        onClick={() => stickerFileInputRef.current?.click()}
                        className="aspect-square rounded-2xl border-2 border-dashed border-[#D1D1D6] bg-white/80 flex flex-col items-center justify-center gap-0.5 text-[#8E8E93] active:scale-95 transition-transform"
                      >
                        <Plus className="w-5 h-5 text-[#FF5E62]" />
                        <span className="text-[9.5px] font-medium text-[#636366]">相册转存</span>
                      </button>

                      {stickers.map((stk) => (
                        <div
                          key={stk.id}
                          className="relative aspect-square rounded-2xl bg-white/90 border border-black/[0.06] overflow-hidden flex items-center justify-center p-1"
                        >
                          <button
                            type="button"
                            onClick={async () => {
                              if (managingStickers) return;
                              await sendStickerMessage(stk.url);
                              setPanelMode('none');
                            }}
                            className="w-full h-full flex items-center justify-center active:scale-90 transition-transform"
                          >
                            <img
                              src={stk.url}
                              alt="自定义表情"
                              className="w-full h-full object-contain rounded-xl"
                            />
                          </button>

                          {managingStickers && (
                            <button
                              type="button"
                              onClick={() => deleteSticker(stk.id)}
                              aria-label="删除表情"
                              className="absolute top-1 right-1 w-5 h-5 rounded-full bg-[#FF3B30] text-white flex items-center justify-center shadow"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>

                    {stickers.length === 0 && (
                      <p className="text-[11px] text-[#8E8E93] text-center pt-2">
                        点左上角「相册转存」，或点聊天气泡旁的「存为表情」即可把任意图片转成表情包 ✨
                      </p>
                    )}
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* 微信式「+」多功能扩展工具屉 */}
        <AnimatePresence>
          {panelMode === 'tools' && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden"
            >
              <div className="grid grid-cols-4 gap-3 pt-3.5 pb-1">
                {[
                  {
                    label: '照片',
                    icon: ImageIcon,
                    bg: 'bg-[#EEF6FF]',
                    color: 'text-[#007AFF]',
                    onClick: () => imgInputRef.current?.click(),
                  },
                  {
                    label: '图转表情',
                    icon: Sticker,
                    bg: 'bg-[#FFF0F4]',
                    color: 'text-[#FF5E62]',
                    onClick: () => stickerFileInputRef.current?.click(),
                  },
                  {
                    label: '视频',
                    icon: Film,
                    bg: 'bg-[#F2F1FF]',
                    color: 'text-[#5856D6]',
                    onClick: () => videoInputRef.current?.click(),
                  },
                  {
                    label: '发送位置',
                    icon: MapPin,
                    bg: 'bg-[#EDFBF0]',
                    color: 'text-[#34C759]',
                    onClick: () => {
                      setPanelMode('none');
                      setLocPickerOpen(true);
                    },
                  },
                  {
                    label: '地图打卡',
                    icon: MapPinned,
                    bg: 'bg-[#E8F8F5]',
                    color: 'text-[#0D9488]',
                    onClick: () => {
                      setPanelMode('none');
                      setActiveTab('map');
                    },
                  },
                  {
                    label: '语音通话',
                    icon: Phone,
                    bg: 'bg-[#FFF1F0]',
                    color: 'text-[#FF5E62]',
                    onClick: () => {
                      setPanelMode('none');
                      startCall('audio');
                    },
                  },
                  {
                    label: '视频通话',
                    icon: Video,
                    bg: 'bg-[#FFF7E8]',
                    color: 'text-[#FF9500]',
                    onClick: () => {
                      setPanelMode('none');
                      startCall('video');
                    },
                  },
                  {
                    label: '发送信封',
                    icon: Mail,
                    bg: 'bg-[#FFF0F4]',
                    color: 'text-[#FF758F]',
                    onClick: () => {
                      setPanelMode('none');
                      openLetterComposer({ type: 'whisper' });
                    },
                  },
                  {
                    label: '吃啥摇签',
                    icon: UtensilsCrossed,
                    bg: 'bg-[#F2F2F7]',
                    color: 'text-[#1C1C1E]',
                    onClick: () => {
                      setPanelMode('none');
                      setActiveTab('list');
                    },
                  },
                  {
                    label: '拍一拍TA',
                    icon: Heart,
                    bg: 'bg-[#FFF1F0]',
                    color: 'text-[#FF3B30]',
                    onClick: () => {
                      setPanelMode('none');
                      handlePoke();
                    },
                  },
                ].map((tool) => {
                  const Icon = tool.icon;
                  return (
                    <button
                      key={tool.label}
                      type="button"
                      onClick={tool.onClick}
                      className="flex flex-col items-center gap-1.5 active:scale-90 transition-transform"
                    >
                      <span
                        className={`w-13 h-13 rounded-2xl ${tool.bg} ${tool.color} flex items-center justify-center shadow-2xs`}
                      >
                        <Icon className="w-5.5 h-5.5" />
                      </span>
                      <span className="text-[11px] text-[#636366] font-medium">{tool.label}</span>
                    </button>
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* 隐藏的文件选择器 */}
        <input
          ref={imgInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handlePickImage}
        />
        <input
          ref={stickerFileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handlePickStickerFromGallery}
        />
        <input
          ref={videoInputRef}
          type="file"
          accept="video/*"
          className="hidden"
          onChange={handlePickVideo}
        />
      </div>

      {/* 图片全屏预览灯箱（支持一键转成表情存入表情库） */}
      <AnimatePresence>
        {previewImg && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setPreviewImg(null)}
            className="absolute inset-0 z-[92] bg-black/92 flex flex-col items-center justify-center p-4 gap-4"
          >
            <button
              type="button"
              onClick={() => setPreviewImg(null)}
              aria-label="关闭预览"
              className="absolute right-4 top-12 w-9 h-9 rounded-full bg-white/15 text-white flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={previewImg}
              alt="放大预览"
              onClick={(e) => e.stopPropagation()}
              className="max-w-full max-h-[72%] rounded-2xl object-contain"
            />
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleSaveImgToSticker(previewImg);
              }}
              disabled={savingStickerUrl === previewImg}
              className="px-5 py-2.5 rounded-full bg-white/18 hover:bg-white/25 backdrop-blur-xl text-white text-[13.5px] font-semibold flex items-center gap-2 border border-white/20 active:scale-95 transition-transform"
            >
              {savingStickerUrl === previewImg ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : stickerUrlSet.has(previewImg) ? (
                <Check className="w-4 h-4 text-[#34C759]" />
              ) : (
                <Sticker className="w-4 h-4 text-[#FF8A80]" />
              )}
              <span>
                {stickerUrlSet.has(previewImg)
                  ? '已存入自定义表情库'
                  : '转成表情存入表情库'}
              </span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 定位发送 & 定位查看弹窗 */}
      <LocationPickerModal
        open={locPickerOpen}
        onClose={() => setLocPickerOpen(false)}
        onSend={sendLocationMessage}
      />
      <LocationViewerModal
        location={viewingLoc?.loc || null}
        senderName={viewingLoc?.senderName || ''}
        onClose={() => setViewingLoc(null)}
      />

      {/* 切换我的状态抽屉 */}
      <SheetModal
        open={statusModalOpen}
        onClose={() => setStatusModalOpen(false)}
        title="切换我的实时状态"
        subtitle="让对方一眼看到你此刻正在做什么"
      >
        <div className="grid grid-cols-4 gap-2.5">
          {STATUS_PRESETS.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => {
                updateMyStatus(item.emoji, item.label);
                setStatusModalOpen(false);
              }}
              className={`rounded-2xl py-3 px-2 border flex flex-col items-center gap-1 active:scale-95 transition-transform ${
                me.status.label === item.label
                  ? 'bg-[#FFF1F0] border-[#FF6B6B]'
                  : 'bg-white border-black/[0.06]'
              }`}
            >
              <span className="text-[22px]">{item.emoji}</span>
              <span className="text-[11px] font-medium text-[#1C1C1E]">{item.label}</span>
            </button>
          ))}
        </div>
      </SheetModal>

      {/* 下次见面倒计时设置抽屉 */}
      <SheetModal
        open={meetModalOpen}
        onClose={() => setMeetModalOpen(false)}
        title="下次见面倒计时"
        subtitle="定一个期待的日子，双端实时同步倒数"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await updateSharedSpace({
              nextMeetDate: meetDateInput || '',
              nextMeetNote: meetNoteInput.trim(),
            });
            setMeetModalOpen(false);
          }}
          className="space-y-3.5"
        >
          <div>
            <label className="block text-[12px] text-[#8E8E93] mb-1">见面日期</label>
            <input
              type="date"
              value={meetDateInput}
              onChange={(e) => setMeetDateInput(e.target.value)}
              className="w-full rounded-xl bg-[#F2F2F7] px-3.5 py-2.5 outline-none"
            />
          </div>
          <div>
            <label className="block text-[12px] text-[#8E8E93] mb-1">见面小期待（选填）</label>
            <input
              type="text"
              value={meetNoteInput}
              onChange={(e) => setMeetNoteInput(e.target.value)}
              placeholder="例如：周五晚校门口见"
              className="w-full rounded-xl bg-[#F2F2F7] px-3.5 py-2.5 outline-none"
            />
          </div>
          <button
            type="submit"
            className="w-full py-3 rounded-2xl bg-[#34C759] text-white font-semibold text-[15px]"
          >
            保存见面约定
          </button>
        </form>
      </SheetModal>
    </div>
  );
};
