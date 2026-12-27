import React from 'react';
import { CloudOff, Phone, Settings2, Video } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Avatar } from '../common/Avatar';

export const TopHeader: React.FC = () => {
  const {
    config,
    activeTab,
    partnerRole,
    isCloudActive,
    partnerOnline,
    partnerTyping,
    setShowSettings,
    setCloudModalOpen,
    startCall,
  } = useApp();

  const partner = config.profiles[partnerRole];
  const isChatTab = activeTab === 'chat';

  const tabTitle: Record<typeof activeTab, string> = {
    chat: partner.bound ? partner.nickname : config.spaceName,
    envelope: '信封',
    map: '足迹打卡',
    list: '清单',
    schedule: '课表与预约',
  };

  return (
    <header className="safe-top px-4 pb-2.5 flex items-center justify-between shrink-0 z-20 apple-glass border-b">
      {isChatTab ? (
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="relative shrink-0">
            <Avatar
              value={partner.avatar}
              size={38}
              ringColor={partnerOnline ? '#34C759' : 'rgba(60,60,67,0.12)'}
              bgColor="#FFFFFF"
            />
            {partnerOnline && (
              <span className="absolute -right-0.5 -bottom-0.5 w-3 h-3 rounded-full bg-[#34C759] ring-2 ring-white" />
            )}
          </div>
          <div className="min-w-0">
            <h1 className="text-[16px] font-semibold tracking-tight text-[#1C1C1E] truncate leading-tight">
              {partner.bound ? partner.nickname : config.spaceName}
            </h1>
            <p className="text-[11px] leading-tight mt-0.5 truncate">
              {partnerTyping ? (
                <span className="text-[#007AFF] font-medium">对方正在输入中…</span>
              ) : partnerOnline ? (
                <span className="text-[#34C759] font-medium">
                  在线 · {partner.status.emoji} {partner.status.label}
                </span>
              ) : (
                <span className="text-[#8E8E93]">
                  {partner.status.emoji} {partner.status.label}
                </span>
              )}
            </p>
          </div>
        </div>
      ) : (
        <div className="min-w-0 pl-1">
          <h1 className="text-[20px] font-bold tracking-tight text-[#1C1C1E] leading-tight">
            {tabTitle[activeTab]}
          </h1>
          <p className="text-[11px] text-[#8E8E93] leading-tight mt-0.5 truncate">
            {config.spaceName}
            {partnerOnline ? ` · ${partner.nickname} 在线` : ''}
          </p>
        </div>
      )}

      <div className="flex items-center gap-1.5 shrink-0">
        {isChatTab && (
          <>
            <button
              type="button"
              onClick={() => startCall('audio')}
              aria-label="语音通话"
              className="w-8.5 h-8.5 rounded-full bg-[#F2F2F7] text-[#1C1C1E] flex items-center justify-center active:scale-90 transition-transform"
            >
              <Phone className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => startCall('video')}
              aria-label="视频通话"
              className="w-8.5 h-8.5 rounded-full bg-[#F2F2F7] text-[#1C1C1E] flex items-center justify-center active:scale-90 transition-transform"
            >
              <Video className="w-4 h-4" />
            </button>
          </>
        )}

        {!isCloudActive && (
          <button
            type="button"
            onClick={() => setCloudModalOpen(true)}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#FFF1F0] text-[#FF3B30] text-[11px] font-medium active:scale-95 transition-transform"
          >
            <CloudOff className="w-3.5 h-3.5" />
            <span>联网</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => setShowSettings(true)}
          aria-label="打开设置"
          className="w-8.5 h-8.5 rounded-full bg-[#F2F2F7] text-[#1C1C1E] flex items-center justify-center active:scale-90 transition-transform"
        >
          <Settings2 className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
};
