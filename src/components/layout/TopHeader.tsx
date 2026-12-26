import React from 'react';
import { Cloud, CloudOff, Heart, RefreshCw, Settings2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const TopHeader: React.FC = () => {
  const {
    config,
    currentRole,
    partnerRole,
    isCloudActive,
    cloudSyncState,
    partnerOnline,
    setShowSettings,
    setCloudModalOpen,
    refreshFromCloud,
  } = useApp();

  const me = config.profiles[currentRole];
  const partner = config.profiles[partnerRole];

  return (
    <header className="safe-top px-5 pb-2.5 flex items-center justify-between shrink-0 z-20 bg-[#FAF8F5]/85 backdrop-blur-md border-b border-[#EFEAE2]/60">
      <div className="flex items-center gap-2 min-w-0">
        <div className="w-7 h-7 rounded-full bg-[#FDF1ED] border border-[#F5D4C8] flex items-center justify-center shrink-0">
          <Heart className="w-3.5 h-3.5 text-[#E88D72] fill-[#E88D72]" />
        </div>
        <div className="min-w-0">
          <h1 className="text-[15.5px] font-semibold tracking-tight text-[#2D2A26] truncate leading-tight">
            {config.spaceName}
          </h1>
          <p className="text-[10px] text-[#8A8279] leading-tight mt-0.5 truncate">
            {me.nickname} 的小窝
            {partner.bound ? ` · 与 ${partner.nickname} 同步中` : ' · 等待 TA 加入'}
          </p>
        </div>
      </div>

      {/* 右侧：实时在线小绿点 / 联网状态胶囊 + 设置（彻底无角色切换按钮） */}
      <div className="flex items-center gap-2 shrink-0">
        {isCloudActive ? (
          <button
            type="button"
            onClick={() => refreshFromCloud()}
            title="点击手动刷新云端同步"
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border text-[11.5px] font-medium transition-all active:scale-95 ${
              partnerOnline
                ? 'bg-[#EFF6F1] border-[#CEE3D2] text-[#3F6B46]'
                : 'bg-white border-[#EFEAE2] text-[#6B635B]'
            }`}
          >
            {partnerOnline ? (
              <>
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#68A873] opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-[#5C9A67]" />
                </span>
                <span>TA 在线</span>
              </>
            ) : cloudSyncState === 'connecting' ? (
              <>
                <RefreshCw className="w-3 h-3 animate-spin text-[#E88D72]" />
                <span>同步中</span>
              </>
            ) : (
              <>
                <Cloud className="w-3.5 h-3.5 text-[#8FB996]" />
                <span>已连线</span>
              </>
            )}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCloudModalOpen(true)}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#FDF1ED] border border-[#F5D4C8] text-[#C96B51] text-[11.5px] font-medium active:scale-95 transition-transform"
          >
            <CloudOff className="w-3.5 h-3.5" />
            <span>去联网</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => setShowSettings(true)}
          aria-label="打开设置"
          className="w-8 h-8 rounded-full bg-white border border-[#EFEAE2] flex items-center justify-center text-[#6B635B] shadow-[0_2px_8px_rgba(45,42,38,0.04)] active:scale-90 transition-transform"
        >
          <Settings2 className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
};
