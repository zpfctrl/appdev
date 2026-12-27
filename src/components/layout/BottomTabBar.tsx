import React from 'react';
import { CalendarDays, ListChecks, Mail, MapPinned, MessageCircle } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { TabKey } from '../../types';
import { hapticLight } from '../../utils/haptics';
import { useViewport } from '../../utils/useViewport';

// 第三版五栏导航：1.聊天 → 2.信封 → 3.打卡(照片地图) → 4.清单 → 5.课表(课表与预约)
const TABS: Array<{ key: TabKey; label: string; icon: React.FC<{ className?: string }> }> = [
  { key: 'chat', label: '聊天', icon: MessageCircle },
  { key: 'envelope', label: '信封', icon: Mail },
  { key: 'map', label: '打卡', icon: MapPinned },
  { key: 'list', label: '清单', icon: ListChecks },
  { key: 'schedule', label: '课表', icon: CalendarDays },
];

export const BottomTabBar: React.FC = () => {
  const {
    activeTab,
    setActiveTab,
    unreadChatCount,
    unreadLetterCount,
    pendingAppointmentCount,
  } = useApp();
  const { isKeyboardOpen } = useViewport();

  // 软键盘弹起时自动隐藏悬浮底栏，避免遮挡或挤压聊天输入框与已发消息
  if (isKeyboardOpen) {
    return null;
  }

  const getBadge = (key: TabKey) => {
    if (key === 'chat') return unreadChatCount;
    if (key === 'envelope') return unreadLetterCount;
    if (key === 'schedule') return pendingAppointmentCount;
    return 0;
  };

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 flex justify-center px-3 pb-[max(env(safe-area-inset-bottom,0px),10px)]">
      <nav
        aria-label="主导航"
        className="pointer-events-auto w-full max-w-[396px] apple-glass border shadow-[0_12px_36px_rgba(0,0,0,0.09)] rounded-[28px] p-1.5 grid grid-cols-5 gap-0.5"
      >
        {TABS.map(({ key, label, icon: Icon }) => {
          const active = activeTab === key;
          const badge = getBadge(key);
          return (
            <button
              key={key}
              type="button"
              onClick={() => {
                if (activeTab !== key) {
                  hapticLight();
                  setActiveTab(key);
                }
              }}
              className={`relative flex flex-col items-center justify-center py-1.5 rounded-[22px] transition-all duration-150 active:scale-95 ${
                active ? 'bg-[#1C1C1E]/[0.065]' : 'bg-transparent'
              }`}
            >
              <span className="relative z-10 flex items-center justify-center">
                <Icon
                  className={`w-[20px] h-[20px] transition-colors duration-150 ${
                    active ? 'text-[#FF5E62]' : 'text-[#8E8E93]'
                  }`}
                />
                {badge > 0 && (
                  <span className="absolute -top-1 -right-2.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#FF3B30] text-white text-[9.5px] font-semibold flex items-center justify-center ring-2 ring-white">
                    {badge > 99 ? '99+' : badge}
                  </span>
                )}
              </span>
              <span
                className={`relative z-10 text-[10px] mt-0.5 font-medium transition-colors duration-150 ${
                  active ? 'text-[#FF5E62]' : 'text-[#8E8E93]'
                }`}
              >
                {label}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
