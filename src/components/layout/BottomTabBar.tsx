import React from 'react';
import { motion } from 'framer-motion';
import { CalendarHeart, ListChecks, Mail, MessageCircle } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { TabKey } from '../../types';
import { hapticLight } from '../../utils/haptics';

// 严格按用户要求排序：1.聊天(主页面) → 2.信封 → 3.清单 → 4.预约
const TABS: Array<{ key: TabKey; label: string; icon: React.FC<{ className?: string }> }> = [
  { key: 'chat', label: '聊天', icon: MessageCircle },
  { key: 'envelope', label: '信封', icon: Mail },
  { key: 'list', label: '清单', icon: ListChecks },
  { key: 'schedule', label: '预约', icon: CalendarHeart },
];

export const BottomTabBar: React.FC = () => {
  const {
    activeTab,
    setActiveTab,
    unreadChatCount,
    unreadLetterCount,
    pendingAppointmentCount,
  } = useApp();

  const getBadge = (key: TabKey) => {
    if (key === 'chat') return unreadChatCount;
    if (key === 'envelope') return unreadLetterCount;
    if (key === 'schedule') return pendingAppointmentCount;
    return 0;
  };

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 flex justify-center px-4 pb-[max(env(safe-area-inset-bottom,0px),10px)]">
      <nav
        aria-label="主导航"
        className="pointer-events-auto w-full max-w-[368px] apple-glass border shadow-[0_12px_36px_rgba(0,0,0,0.09)] rounded-[28px] p-1.5 grid grid-cols-4 gap-1"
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
              className="relative flex flex-col items-center justify-center py-1.5 rounded-[22px] transition-colors active:scale-95"
            >
              {active && (
                <motion.span
                  layoutId="apple-tab-pill"
                  transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                  className="absolute inset-0 rounded-[22px] bg-[#1C1C1E]/[0.06]"
                />
              )}
              <span className="relative z-10 flex items-center justify-center">
                <Icon
                  className={`w-[20px] h-[20px] transition-colors ${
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
                className={`relative z-10 text-[10px] mt-0.5 font-medium transition-colors ${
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
