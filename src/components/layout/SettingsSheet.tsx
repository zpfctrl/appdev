import React, { useEffect, useRef, useState } from 'react';
import { Camera, Cloud, Copy, HeartPulse, Loader2, Lock, Save, Smartphone } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { AVATAR_PRESETS } from '../../data/mockData';
import { getTodayISO } from '../../utils/date';
import { Avatar } from '../common/Avatar';
import { SheetModal } from '../common/SheetModal';

export const SettingsSheet: React.FC = () => {
  const {
    showSettings,
    setShowSettings,
    setCloudModalOpen,
    config,
    currentRole,
    isCloudActive,
    saveSettingsAtomic,
    uploadPhoto,
    lockApp,
    showToast,
  } = useApp();

  const me = config.profiles[currentRole];

  const [myNickname, setMyNickname] = useState(me.nickname);
  const [myAvatar, setMyAvatar] = useState(me.avatar);
  const [myColor, setMyColor] = useState(me.themeColor);
  const [spaceName, setSpaceName] = useState(config.spaceName);
  const [secretCode, setSecretCode] = useState(config.secretCode);
  const [startDate, setStartDate] = useState(config.startDate);

  // 经期温柔关怀配置
  const [careEnabled, setCareEnabled] = useState(Boolean(config.careCycle?.enabled));
  const [careLastDate, setCareLastDate] = useState(config.careCycle?.lastStartDate || getTodayISO());
  const [careCycleDays, setCareCycleDays] = useState(config.careCycle?.cycleDays || 28);

  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const wasOpenRef = useRef(false);

  // 关键修复：仅在设置弹窗从关闭变为打开的一瞬间初始化表单，绝不在用户输入途中被后台同步冲掉！
  useEffect(() => {
    if (showSettings && !wasOpenRef.current) {
      setMyNickname(me.nickname);
      setMyAvatar(me.avatar);
      setMyColor(me.themeColor);
      setSpaceName(config.spaceName);
      setSecretCode(config.secretCode);
      setStartDate(config.startDate);
      setCareEnabled(Boolean(config.careCycle?.enabled));
      setCareLastDate(config.careCycle?.lastStartDate || getTodayISO());
      setCareCycleDays(config.careCycle?.cycleDays || 28);
    }
    wasOpenRef.current = showSettings;
  }, [showSettings, me, config]);

  const handleUploadAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadPhoto(file, 320);
      setMyAvatar(url);
      showToast('新头像已上传，点下方保存即生效');
    } catch {
      showToast('图片处理失败，换一张试试');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSave = async () => {
    if (!myNickname.trim()) {
      showToast('昵称不能为空哦');
      return;
    }
    if (!secretCode.trim()) {
      showToast('恋爱暗号不能为空哦');
      return;
    }
    setSaving(true);
    const ok = await saveSettingsAtomic({
      myNickname: myNickname.trim(),
      myAvatar,
      myColor,
      spaceName: spaceName.trim() || '拾光小窝',
      secretCode: secretCode.trim(),
      startDate: startDate || config.startDate,
      careCycle: {
        enabled: careEnabled,
        ownerSlot: config.careCycle?.ownerSlot || currentRole,
        lastStartDate: careLastDate || getTodayISO(),
        cycleDays: Math.max(20, Math.min(45, Number(careCycleDays) || 28)),
        durationDays: 5,
      },
    });
    setSaving(false);
    if (ok) {
      setShowSettings(false);
    }
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(config.secretCode);
      showToast('已复制恋爱暗号，快发给 TA 吧');
    } catch {
      showToast(`你们的暗号是：${config.secretCode}`);
    }
  };

  const isBlue = myColor === '#5A9BD5' || myColor === '#7CA5C8';

  return (
    <SheetModal
      open={showSettings}
      onClose={() => setShowSettings(false)}
      title="设置与个人资料"
      subtitle="修改保存后立即生效并同步到对方手机"
    >
      <div className="space-y-4">
        {/* 我的个人名片 */}
        <div className="apple-card rounded-[22px] p-4 space-y-3.5">
          <div className="text-[13px] font-semibold text-[#1C1C1E]">我的个人名片</div>

          <div className="flex items-center gap-3.5">
            <div className="relative">
              <Avatar
                value={myAvatar}
                size={64}
                ringColor={myColor}
                bgColor={isBlue ? '#EEF6FF' : '#FFF0F4'}
              />
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
                aria-label="上传头像"
                className="absolute -right-1 -bottom-1 w-7 h-7 rounded-full bg-white border border-black/10 shadow flex items-center justify-center text-[#FF5E62]"
              >
                {uploading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Camera className="w-3.5 h-3.5" />
                )}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleUploadAvatar}
              />
            </div>

            <div className="flex-1 space-y-2">
              <input
                type="text"
                value={myNickname}
                onChange={(e) => setMyNickname(e.target.value)}
                placeholder="输入我的昵称"
                className="w-full rounded-xl bg-[#F2F2F7] px-3.5 py-2 text-[15px] font-medium outline-none focus:ring-2 focus:ring-[#FF6B6B]/40"
              />
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setMyColor('#5A9BD5')}
                  className={`py-1.5 rounded-xl text-[11.5px] font-medium flex items-center justify-center gap-1.5 transition-all ${
                    isBlue
                      ? 'bg-[#EEF6FF] text-[#007AFF] ring-1 ring-[#007AFF]/40'
                      : 'bg-[#F2F2F7] text-[#8E8E93]'
                  }`}
                >
                  <span className="w-2.5 h-2.5 rounded-full bg-[#5A9BD5]" />
                  晴空蓝
                </button>
                <button
                  type="button"
                  onClick={() => setMyColor('#FF758F')}
                  className={`py-1.5 rounded-xl text-[11.5px] font-medium flex items-center justify-center gap-1.5 transition-all ${
                    !isBlue
                      ? 'bg-[#FFF0F4] text-[#FF5E62] ring-1 ring-[#FF758F]/45'
                      : 'bg-[#F2F2F7] text-[#8E8E93]'
                  }`}
                >
                  <span className="w-2.5 h-2.5 rounded-full bg-[#FF758F]" />
                  樱花粉
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5 pt-1">
            {AVATAR_PRESETS.map((em) => (
              <button
                key={em}
                type="button"
                onClick={() => setMyAvatar(em)}
                className={`w-9 h-9 rounded-full text-[18px] transition-transform active:scale-90 ${
                  myAvatar === em
                    ? 'bg-[#FFF1F0] ring-2 ring-[#FF6B6B]'
                    : 'bg-[#F2F2F7]'
                }`}
              >
                {em}
              </button>
            ))}
          </div>
        </div>

        {/* 我们的共同约定 */}
        <div className="apple-card rounded-[22px] p-4 space-y-3">
          <div className="text-[13px] font-semibold text-[#1C1C1E]">我们的共同约定</div>
          <div>
            <label className="block text-[11.5px] text-[#8E8E93] mb-1">小窝名称</label>
            <input
              type="text"
              value={spaceName}
              onChange={(e) => setSpaceName(e.target.value)}
              className="w-full rounded-xl bg-[#F2F2F7] px-3.5 py-2.5 text-[14.5px] outline-none focus:ring-2 focus:ring-[#FF6B6B]/40"
            />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11.5px] text-[#8E8E93]">专属恋爱暗号</label>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="text-[11px] text-[#007AFF] inline-flex items-center gap-0.5 font-medium"
                >
                  <Copy className="w-3 h-3" />
                  复制
                </button>
              </div>
              <input
                type="text"
                value={secretCode}
                onChange={(e) => setSecretCode(e.target.value)}
                className="w-full rounded-xl bg-[#F2F2F7] px-3 py-2 text-[14px] outline-none focus:ring-2 focus:ring-[#FF6B6B]/40"
              />
            </div>
            <div>
              <label className="block text-[11.5px] text-[#8E8E93] mb-1">恋爱起始日</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-xl bg-[#F2F2F7] px-2.5 py-2 text-[13.5px] outline-none focus:ring-2 focus:ring-[#FF6B6B]/40"
              />
            </div>
          </div>
        </div>

        {/* 经期 / 身体贴心关怀提醒（v2 新增） */}
        <div className="apple-card rounded-[22px] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <HeartPulse className="w-4 h-4 text-[#FF5E62]" />
              <div>
                <div className="text-[13px] font-semibold text-[#1C1C1E]">经期温柔关怀提醒</div>
                <div className="text-[10.5px] text-[#8E8E93]">
                  临近前 3 天在对方首页温柔提醒多备热饮
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setCareEnabled((v) => !v)}
              className={`w-11 h-6 rounded-full transition-colors p-0.5 ${
                careEnabled ? 'bg-[#34C759]' : 'bg-[#D1D1D6]'
              }`}
              aria-label="开关经期关怀提醒"
            >
              <div
                className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
                  careEnabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {careEnabled && (
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <div>
                <label className="block text-[11px] text-[#8E8E93] mb-1">上次开始日期</label>
                <input
                  type="date"
                  value={careLastDate}
                  onChange={(e) => setCareLastDate(e.target.value)}
                  className="w-full rounded-xl bg-[#F2F2F7] px-2.5 py-2 text-[13px] outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#8E8E93] mb-1">周期天数</label>
                <input
                  type="number"
                  min={20}
                  max={45}
                  value={careCycleDays}
                  onChange={(e) => setCareCycleDays(Number(e.target.value))}
                  className="w-full rounded-xl bg-[#F2F2F7] px-3 py-2 text-[13.5px] outline-none"
                />
              </div>
            </div>
          )}
        </div>

        {/* 保存按钮 */}
        <button
          type="button"
          disabled={saving}
          onClick={handleSave}
          className="w-full py-3.5 rounded-2xl bg-[#1C1C1E] text-white font-semibold text-[15px] shadow-[0_8px_20px_rgba(0,0,0,0.14)] flex items-center justify-center gap-2 active:scale-[0.98] transition-transform disabled:opacity-60"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          {saving ? '正在同步保存…' : '保存并立即生效'}
        </button>

        {/* 云端与退出 */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => {
              setShowSettings(false);
              setCloudModalOpen(true);
            }}
            className="py-2.5 rounded-2xl bg-white border border-black/[0.06] text-[#1C1C1E] text-[12.5px] font-medium flex items-center justify-center gap-1.5 active:scale-95 transition-transform"
          >
            <Cloud className={`w-4 h-4 ${isCloudActive ? 'text-[#34C759]' : 'text-[#FF5E62]'}`} />
            {isCloudActive ? '云端同步设置' : '配置跨端联网'}
          </button>

          <button
            type="button"
            onClick={lockApp}
            className="py-2.5 rounded-2xl bg-white border border-black/[0.06] text-[#8E8E93] text-[12.5px] flex items-center justify-center gap-1.5 active:scale-95 transition-transform"
          >
            <Lock className="w-3.5 h-3.5" />
            更换暗号 / 退出
          </button>
        </div>

        <div className="rounded-2xl bg-white/80 border border-black/[0.05] p-3 text-[11px] text-[#8E8E93] leading-relaxed flex items-start gap-2">
          <Smartphone className="w-4 h-4 text-[#007AFF] shrink-0 mt-0.5" />
          <div>
            对象 iPhone 在 Safari 打开网址点「分享 → 添加到主屏幕」即可永久全屏使用，与你的安卓安装包实时同步。
          </div>
        </div>
      </div>
    </SheetModal>
  );
};
