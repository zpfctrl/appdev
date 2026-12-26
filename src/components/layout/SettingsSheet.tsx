import React, { useEffect, useRef, useState } from 'react';
import { Camera, Cloud, Copy, Lock, Save, Smartphone } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { AVATAR_PRESETS } from '../../data/mockData';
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
    updateMyProfile,
    updateSharedSpace,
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
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (showSettings) {
      setMyNickname(me.nickname);
      setMyAvatar(me.avatar);
      setMyColor(me.themeColor);
      setSpaceName(config.spaceName);
      setSecretCode(config.secretCode);
      setStartDate(config.startDate);
    }
  }, [showSettings, me, config]);

  const handleUploadAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadPhoto(file, 260);
      setMyAvatar(url);
      showToast('头像已准备好，点保存即同步给 TA');
    } catch {
      showToast('图片处理失败，换一张试试');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSave = () => {
    if (!secretCode.trim()) {
      showToast('恋爱暗号不能为空哦');
      return;
    }
    updateMyProfile({
      nickname: myNickname.trim() || me.nickname,
      avatar: myAvatar,
      themeColor: myColor,
    });
    updateSharedSpace({
      spaceName: spaceName.trim() || '拾光小窝',
      secretCode: secretCode.trim(),
      startDate: startDate || config.startDate,
    });
    setShowSettings(false);
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(config.secretCode);
      showToast('已复制恋爱暗号，快发给 TA 吧');
    } catch {
      showToast(`你们的暗号是：${config.secretCode}`);
    }
  };

  return (
    <SheetModal
      open={showSettings}
      onClose={() => setShowSettings(false)}
      title="我的小窝设置"
      subtitle="只修改你自己的资料与共同设置，对象的资料由 TA 手机同步"
    >
      <div className="space-y-4">
        {/* 我的个人名片（随时可修改） */}
        <div className="warm-card rounded-2xl p-4 space-y-3.5">
          <div className="text-[12.5px] font-semibold text-[#2D2A26]">我的个人名片</div>

          <div className="flex items-center gap-3.5">
            <div className="relative">
              <Avatar
                value={myAvatar}
                size={60}
                ringColor={myColor}
                bgColor={myColor === '#7CA5C8' ? '#EFF5FA' : '#FCF1F2'}
              />
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
                aria-label="上传头像"
                className="absolute -right-1 -bottom-1 w-6 h-6 rounded-full bg-white border border-[#EFEAE2] shadow flex items-center justify-center text-[#E88D72]"
              >
                <Camera className="w-3.5 h-3.5" />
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
                placeholder="我的昵称"
                className="w-full rounded-xl bg-[#FAF8F5] border border-[#EFEAE2] px-3 py-2 text-[14.5px] outline-none focus:border-[#E88D72]"
              />
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setMyColor('#7CA5C8')}
                  className={`py-1 rounded-lg border text-[11px] font-medium flex items-center justify-center gap-1 ${
                    myColor === '#7CA5C8'
                      ? 'bg-[#EFF5FA] border-[#7CA5C8] text-[#4B7599]'
                      : 'bg-white border-[#EFEAE2] text-[#8A8279]'
                  }`}
                >
                  <span className="w-2.5 h-2.5 rounded-full bg-[#7CA5C8]" />
                  雾霾蓝
                </button>
                <button
                  type="button"
                  onClick={() => setMyColor('#E5989B')}
                  className={`py-1 rounded-lg border text-[11px] font-medium flex items-center justify-center gap-1 ${
                    myColor === '#E5989B'
                      ? 'bg-[#FCF1F2] border-[#E5989B] text-[#A85F63]'
                      : 'bg-white border-[#EFEAE2] text-[#8A8279]'
                  }`}
                >
                  <span className="w-2.5 h-2.5 rounded-full bg-[#E5989B]" />
                  樱桃粉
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
                className={`w-9 h-9 rounded-full text-[18px] border transition-transform active:scale-90 ${
                  myAvatar === em
                    ? 'bg-[#FDF1ED] border-[#E88D72]'
                    : 'bg-[#FAF8F5] border-[#EFEAE2]'
                }`}
              >
                {em}
              </button>
            ))}
          </div>
        </div>

        {/* 我们的共同信息（含暗号可修改） */}
        <div className="warm-card rounded-2xl p-4 space-y-3">
          <div className="text-[12.5px] font-semibold text-[#2D2A26]">我们的共同约定</div>
          <div>
            <label className="block text-[11.5px] text-[#8A8279] mb-1">小窝名称</label>
            <input
              type="text"
              value={spaceName}
              onChange={(e) => setSpaceName(e.target.value)}
              className="w-full rounded-xl bg-[#FAF8F5] border border-[#EFEAE2] px-3.5 py-2.5 text-[14.5px] outline-none focus:border-[#E88D72]"
            />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11.5px] text-[#8A8279]">专属恋爱暗号</label>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="text-[10.5px] text-[#E88D72] inline-flex items-center gap-0.5"
                >
                  <Copy className="w-3 h-3" />
                  复制
                </button>
              </div>
              <input
                type="text"
                value={secretCode}
                onChange={(e) => setSecretCode(e.target.value)}
                className="w-full rounded-xl bg-[#FAF8F5] border border-[#EFEAE2] px-3 py-2 text-[14px] outline-none focus:border-[#E88D72]"
              />
            </div>
            <div>
              <label className="block text-[11.5px] text-[#8A8279] mb-1">恋爱起始日</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-xl bg-[#FAF8F5] border border-[#EFEAE2] px-2.5 py-2 text-[13.5px] outline-none focus:border-[#E88D72]"
              />
            </div>
          </div>
        </div>

        {/* 保存按钮 */}
        <button
          type="button"
          onClick={handleSave}
          className="w-full py-3 rounded-2xl bg-[#E88D72] text-white font-medium text-[15px] shadow-[0_8px_20px_rgba(232,141,114,0.3)] flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
        >
          <Save className="w-4 h-4" />
          保存并同步
        </button>

        {/* 云端联网 & 双端安装入口 */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => {
              setShowSettings(false);
              setCloudModalOpen(true);
            }}
            className="py-2.5 rounded-2xl bg-white border border-[#EFEAE2] text-[#4E4740] text-[12.5px] font-medium flex items-center justify-center gap-1.5 active:scale-95 transition-transform"
          >
            <Cloud className={`w-4 h-4 ${isCloudActive ? 'text-[#5C9A67]' : 'text-[#E88D72]'}`} />
            {isCloudActive ? '云端联网设置' : '配置跨端联网'}
          </button>

          <button
            type="button"
            onClick={lockApp}
            className="py-2.5 rounded-2xl bg-white border border-[#EFEAE2] text-[#6B635B] text-[12.5px] flex items-center justify-center gap-1.5 active:scale-95 transition-transform"
          >
            <Lock className="w-3.5 h-3.5" />
            更换暗号 / 退出
          </button>
        </div>

        {/* iOS & Android 免费装机贴士 */}
        <div className="rounded-2xl bg-white/80 border border-[#EFEAE2] p-3 text-[11px] text-[#8A8279] leading-relaxed flex items-start gap-2">
          <Smartphone className="w-4 h-4 text-[#E88D72] shrink-0 mt-0.5" />
          <div>
            <span className="font-medium text-[#4E4740]">双端免费使用提示：</span>
            对象 iPhone 在 Safari 打开部署链接 → 点分享 →「添加到主屏幕」即可免费获得永不掉签全屏 App；你的安卓可直接装免费构建的 `.apk`。
          </div>
        </div>
      </div>
    </SheetModal>
  );
};
