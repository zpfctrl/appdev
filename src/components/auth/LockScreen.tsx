import React, { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Cloud,
  CloudOff,
  Heart,
  KeyRound,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { useApp, type PairProbeResult } from '../../context/AppContext';
import { AVATAR_PRESETS } from '../../data/mockData';
import type { RoleId } from '../../types';
import { getTodayISO } from '../../utils/date';
import { hapticWarning } from '../../utils/haptics';
import { isCloudConfigured } from '../../services/supabase';
import { Avatar } from '../common/Avatar';

export const LockScreen: React.FC = () => {
  const {
    config,
    setCloudModalOpen,
    probeSecretCode,
    completeCreateSpace,
    completeJoinOrClaim,
    completeLocalBind,
    uploadPhoto,
    showToast,
  } = useApp();

  const [step, setStep] = useState<'code' | 'profile' | 'claim'>('code');
  const [probe, setProbe] = useState<PairProbeResult | null>(null);
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorShake, setErrorShake] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');

  // 本机唯一身份资料（可随时在设置中修改）
  const [nickname, setNickname] = useState('');
  const [avatar, setAvatar] = useState('🧸');
  const [themeColor, setThemeColor] = useState<string>('#7CA5C8');
  const [spaceName, setSpaceName] = useState(config.spaceName || '拾光小窝');
  const [startDate, setStartDate] = useState(config.startDate || getTodayISO());
  const fileRef = useRef<HTMLInputElement>(null);

  const cloudReady = isCloudConfigured();
  const isIosBrowser =
    typeof navigator !== 'undefined' &&
    /iPhone|iPad|iPod/i.test(navigator.userAgent) &&
    typeof window !== 'undefined' &&
    !window.matchMedia?.('(display-mode: standalone)').matches;

  const handleProbeCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = code.trim();
    if (!trimmed) {
      hapticWarning();
      setErrorMsg('请输入你们共同约定的恋爱暗号哦');
      setErrorShake((s) => s + 1);
      return;
    }

    setLoading(true);
    setErrorMsg('');
    try {
      const result = await probeSecretCode(trimmed);
      setProbe(result);

      if (result.mode === 'auto_resume') {
        const me = result.space.profiles[result.slot];
        await completeJoinOrClaim({
          space: result.space,
          slot: result.slot,
          nickname: me.nickname,
          avatar: me.avatar,
          themeColor: me.themeColor,
        });
        return;
      }

      if (result.mode === 'claim_existing') {
        setStep('claim');
        return;
      }

      if (result.mode === 'join_second') {
        const otherSlot: RoleId = result.slot === 'a' ? 'b' : 'a';
        const otherColor = result.space.profiles[otherSlot].themeColor;
        setThemeColor(otherColor === '#7CA5C8' ? '#E5989B' : '#7CA5C8');
        setAvatar(otherColor === '#7CA5C8' ? '🌻' : '🧸');
        setNickname('');
        setStep('profile');
        return;
      }

      // create_new 或 local_setup
      setNickname('');
      setAvatar('🧸');
      setThemeColor('#7CA5C8');
      setStep('profile');
    } catch (err) {
      hapticWarning();
      setErrorMsg(
        err instanceof Error ? err.message : '连接云端失败，请检查右上角云端配置'
      );
      setErrorShake((s) => s + 1);
    } finally {
      setLoading(false);
    }
  };

  const handleUploadAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await uploadPhoto(file, 260);
      setAvatar(url);
    } catch {
      showToast('图片处理失败，换一张试试');
    } finally {
      e.target.value = '';
    }
  };

  const handleEnterWithProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nickname.trim()) {
      hapticWarning();
      showToast('先给自己起一个专属昵称吧');
      return;
    }
    if (!probe) return;
    setLoading(true);
    try {
      if (probe.mode === 'create_new') {
        await completeCreateSpace({
          secretCode: probe.secretCode,
          spaceName,
          startDate,
          nickname,
          avatar,
          themeColor,
        });
      } else if (probe.mode === 'join_second') {
        await completeJoinOrClaim({
          space: probe.space,
          slot: probe.slot,
          nickname,
          avatar,
          themeColor,
        });
      } else if (probe.mode === 'local_setup') {
        completeLocalBind({
          secretCode: probe.secretCode,
          spaceName,
          startDate,
          nickname,
          avatar,
          themeColor,
        });
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : '进入空间失败，请重试');
    } finally {
      setLoading(false);
    }
  };

  const handleClaimSlot = async (slot: RoleId) => {
    if (!probe || probe.mode !== 'claim_existing') return;
    const profile = probe.space.profiles[slot];
    setLoading(true);
    try {
      await completeJoinOrClaim({
        space: probe.space,
        slot,
        nickname: profile.nickname,
        avatar: profile.avatar,
        themeColor: profile.themeColor,
      });
    } catch (err) {
      showToast(err instanceof Error ? err.message : '恢复绑定失败');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative w-full h-full flex flex-col px-6 paper-surface overflow-y-auto no-scrollbar">
      {/* 背景柔雾光斑 */}
      <div className="pointer-events-none absolute -top-20 -right-16 w-60 h-60 rounded-full bg-[#E88D72]/12 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -left-16 w-64 h-64 rounded-full bg-[#7CA5C8]/12 blur-3xl" />

      {/* 顶部云端状态按钮 */}
      <div className="safe-top flex items-center justify-between relative z-10 pb-2">
        {step !== 'code' ? (
          <button
            type="button"
            onClick={() => setStep('code')}
            className="inline-flex items-center gap-1 text-[12px] text-[#8A8279] bg-white/80 border border-[#EFEAE2] px-3 py-1.5 rounded-full"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            返回
          </button>
        ) : (
          <span />
        )}

        <button
          type="button"
          onClick={() => setCloudModalOpen(true)}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-[11.5px] font-medium transition-all active:scale-95 ${
            cloudReady
              ? 'bg-[#EFF6F1] border-[#CEE3D2] text-[#3F6B46]'
              : 'bg-white border-[#EFEAE2] text-[#C96B51]'
          }`}
        >
          {cloudReady ? <Cloud className="w-3.5 h-3.5" /> : <CloudOff className="w-3.5 h-3.5" />}
          <span>{cloudReady ? '云端同步已就绪' : '配置跨端联网'}</span>
        </button>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center py-6 relative z-10">
        <AnimatePresence mode="wait">
          {step === 'code' && (
            <motion.div
              key="step-code"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -14 }}
              className="w-full max-w-[335px]"
            >
              <div className="flex flex-col items-center text-center mb-7">
                <motion.div
                  animate={{ y: [0, -5, 0] }}
                  transition={{ duration: 3.6, repeat: Infinity, ease: 'easeInOut' }}
                  className="w-16 h-16 rounded-[22px] bg-white border border-[#EFEAE2] shadow-[0_12px_30px_rgba(232,141,114,0.16)] flex items-center justify-center mb-5"
                >
                  <Heart className="w-7 h-7 text-[#E88D72] fill-[#E88D72]" />
                </motion.div>
                <h1 className="text-[24px] font-semibold tracking-tight text-[#2D2A26]">
                  拾光小窝
                </h1>
                <p className="text-[13px] text-[#8A8279] mt-1.5 leading-relaxed">
                  安卓与 iOS 专属实时双人空间
                  <br />
                  输入共同恋爱暗号，绑定你的唯一身份
                </p>
              </div>

              <motion.form
                key={errorShake}
                animate={errorShake ? { x: [0, -8, 8, -6, 6, 0] } : {}}
                transition={{ duration: 0.36 }}
                onSubmit={handleProbeCode}
                className="warm-card rounded-[26px] p-5 space-y-4"
              >
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-[#B3ABA1] absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    autoComplete="off"
                    value={code}
                    onChange={(e) => {
                      setCode(e.target.value);
                      if (errorMsg) setErrorMsg('');
                    }}
                    placeholder="输入你们的恋爱暗号..."
                    className="w-full rounded-2xl bg-[#FAF8F5] border border-[#EFEAE2] pl-11 pr-4 py-3.5 text-[16px] tracking-[0.14em] text-center outline-none focus:border-[#E88D72]"
                  />
                </div>

                {errorMsg && (
                  <p className="text-[12px] text-[#C96B51] text-center leading-relaxed">
                    {errorMsg}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3.5 rounded-2xl bg-[#E88D72] text-white font-medium text-[15px] shadow-[0_8px_22px_rgba(232,141,114,0.34)] flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
                >
                  {loading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <span>下一步</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>

                <p className="text-[11px] text-[#8A8279] text-center leading-relaxed pt-0.5">
                  {cloudReady
                    ? '两台手机输入相同暗号即可自动配对；也可随时在设置中修改资料与暗号'
                    : '未配置云端时可先输入任意暗号（如 5201314）本地体验，点右上角可随时接入 Supabase 联网'}
                </p>

                {isIosBrowser && (
                  <div className="rounded-xl bg-[#FDF1ED] border border-[#F5D4C8] px-3 py-2 text-[11px] text-[#B85842] text-center leading-relaxed">
                    iPhone 小贴士：点 Safari 底部「分享 → 添加到主屏幕」，即可变成无地址栏全屏 App
                  </div>
                )}
              </motion.form>
            </motion.div>
          )}

          {step === 'profile' && probe && (
            <motion.form
              key="step-profile"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -14 }}
              onSubmit={handleEnterWithProfile}
              className="w-full max-w-[345px] warm-card rounded-[28px] p-5 space-y-4"
            >
              <div className="text-center">
                {probe.mode === 'join_second' ? (
                  <div className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#EFF6F1] border border-[#CEE3D2] text-[#3F6B46] text-[11.5px] font-medium mb-2">
                    <Sparkles className="w-3.5 h-3.5" />
                    已找到「
                    {probe.space.profiles[probe.slot === 'a' ? 'b' : 'a'].nickname}
                    」创建的小窝
                  </div>
                ) : (
                  <div className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#FDF1ED] border border-[#F5D4C8] text-[#C96B51] text-[11.5px] font-medium mb-2">
                    <Sparkles className="w-3.5 h-3.5" />
                    设置我的专属名片
                  </div>
                )}
                <h2 className="text-[19px] font-semibold text-[#2D2A26]">
                  只需填你自己的信息
                </h2>
                <p className="text-[11.5px] text-[#8A8279] mt-0.5">
                  本机将永久绑定为你的身份，进入后随时可在设置修改
                </p>
              </div>

              {/* 我的头像 */}
              <div className="flex flex-col items-center gap-2.5">
                <div className="relative">
                  <Avatar
                    value={avatar}
                    size={72}
                    ringColor={themeColor}
                    bgColor={themeColor === '#7CA5C8' ? '#EFF5FA' : '#FCF1F2'}
                  />
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    aria-label="上传我的头像"
                    className="absolute -right-1 -bottom-1 w-7 h-7 rounded-full bg-white border border-[#EFEAE2] shadow flex items-center justify-center text-[#E88D72]"
                  >
                    <Camera className="w-3.5 h-3.5" />
                  </button>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleUploadAvatar}
                  />
                </div>
                <div className="flex flex-wrap justify-center gap-1.5">
                  {AVATAR_PRESETS.slice(0, 8).map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => setAvatar(em)}
                      className={`w-8 h-8 rounded-full text-[16px] border ${
                        avatar === em
                          ? 'bg-[#FDF1ED] border-[#E88D72]'
                          : 'bg-[#FAF8F5] border-[#EFEAE2]'
                      }`}
                    >
                      {em}
                    </button>
                  ))}
                </div>
              </div>

              {/* 我的昵称与专属代表色 */}
              <div className="space-y-3">
                <div>
                  <label className="block text-[11.5px] text-[#8A8279] mb-1">我的昵称</label>
                  <input
                    type="text"
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    placeholder="希望 TA 在小窝里怎么叫你？"
                    className="w-full rounded-xl bg-[#FAF8F5] border border-[#EFEAE2] px-3.5 py-2.5 outline-none focus:border-[#E88D72]"
                  />
                </div>

                <div>
                  <label className="block text-[11.5px] text-[#8A8279] mb-1.5">
                    我的专属代表色（用于课表与心情区分）
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setThemeColor('#7CA5C8')}
                      className={`py-2 rounded-xl border text-[12px] font-medium flex items-center justify-center gap-1.5 ${
                        themeColor === '#7CA5C8'
                          ? 'bg-[#EFF5FA] border-[#7CA5C8] text-[#4B7599]'
                          : 'bg-white border-[#EFEAE2] text-[#8A8279]'
                      }`}
                    >
                      <span className="w-3 h-3 rounded-full bg-[#7CA5C8]" />
                      雾霾蓝
                    </button>
                    <button
                      type="button"
                      onClick={() => setThemeColor('#E5989B')}
                      className={`py-2 rounded-xl border text-[12px] font-medium flex items-center justify-center gap-1.5 ${
                        themeColor === '#E5989B'
                          ? 'bg-[#FCF1F2] border-[#E5989B] text-[#A85F63]'
                          : 'bg-white border-[#EFEAE2] text-[#8A8279]'
                      }`}
                    >
                      <span className="w-3 h-3 rounded-full bg-[#E5989B]" />
                      浅樱桃粉
                    </button>
                  </div>
                </div>

                {/* 创建新空间时顺手填小窝名和恋爱起始日 */}
                {(probe.mode === 'create_new' || probe.mode === 'local_setup') && (
                  <div className="grid grid-cols-2 gap-2.5 pt-1 border-t border-[#EFEAE2]">
                    <div>
                      <label className="block text-[11.5px] text-[#8A8279] mb-1">小窝名称</label>
                      <input
                        type="text"
                        value={spaceName}
                        onChange={(e) => setSpaceName(e.target.value)}
                        className="w-full rounded-xl bg-[#FAF8F5] border border-[#EFEAE2] px-3 py-2 text-[14px] outline-none focus:border-[#E88D72]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11.5px] text-[#8A8279] mb-1">恋爱起始日</label>
                      <input
                        type="date"
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                        className="w-full rounded-xl bg-[#FAF8F5] border border-[#EFEAE2] px-2.5 py-2 text-[13px] outline-none focus:border-[#E88D72]"
                      />
                    </div>
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 rounded-2xl bg-[#E88D72] text-white font-medium text-[15px] shadow-[0_8px_22px_rgba(232,141,114,0.34)] flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
              >
                {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>
                  {probe.mode === 'join_second' ? '牵手进入小窝' : '进入我们的小窝'}
                </span>
              </button>
            </motion.form>
          )}

          {/* 换手机/重装找回已有双人空间时的单次认领 */}
          {step === 'claim' && probe?.mode === 'claim_existing' && (
            <motion.div
              key="step-claim"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -14 }}
              className="w-full max-w-[340px] text-center space-y-5"
            >
              <div>
                <h2 className="text-[20px] font-semibold text-[#2D2A26]">
                  欢迎回到「{probe.space.spaceName}」
                </h2>
                <p className="text-[12.5px] text-[#8A8279] mt-1">
                  检测到换机或重新登录，请认领本机属于哪一位主人（确认后即锁定为单一身份）
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3.5">
                {(['a', 'b'] as RoleId[]).map((slot) => {
                  const p = probe.space.profiles[slot];
                  const isBlue = p.themeColor === '#7CA5C8';
                  return (
                    <button
                      key={slot}
                      type="button"
                      disabled={loading}
                      onClick={() => handleClaimSlot(slot)}
                      className={`rounded-[24px] p-4 border flex flex-col items-center gap-2.5 active:scale-95 transition-transform ${
                        isBlue
                          ? 'bg-[#EFF5FA] border-[#D7E6F4]'
                          : 'bg-[#FCF1F2] border-[#F5D8DA]'
                      }`}
                    >
                      <Avatar value={p.avatar} size={64} ringColor={p.themeColor} bgColor="#fff" />
                      <span className="text-[15px] font-semibold text-[#2D2A26]">{p.nickname}</span>
                      <span className="text-[11px] text-[#8A8279]">这是我的手机</span>
                    </button>
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};
