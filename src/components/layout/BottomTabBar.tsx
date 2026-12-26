import React from 'react';
import { motion } from 'framer-motion';
import { CalendarHeart, Home, ListChecks, Mail } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { TabKey } from '../../types';
import { hapticLight } from '../../utils/haptics';

const TABS: Array<{ key: TabKey; label: string; icon: React.FC<{ className?: string }> }> = [
  { key: 'home', label: '首页', icon: Home },
  { key: 'schedule', label: '预约', icon: CalendarHeart },
  { key: 'post', label: '邮局', icon: Mail },
  { key: 'list', label: '清单', icon: ListChecks },
];

export const BottomTabBar: React.FC = () => {
  const { activeTab, setActiveTab, unreadLetterCount, pendingAppointmentCount } = useApp();

  const getBadge = (key: TabKey) => {
    if (key === 'post') return unreadLetterCount;
    if (key === 'schedule') return pendingAppointmentCount;
    return 0;
  };

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 flex justify-center px-5 pb-[max(env(safe-area-inset-bottom,0px),14px)]">
      <nav
        aria-label="主导航"
        className="pointer-events-auto w-full max-w-[360px] bg-white/88 backdrop-blur-xl border border-[#EFEAE2] shadow-[0_12px_34px_-8px_rgba(45,42,38,0.12),0_2px_8px_rgba(45,42,38,0.04)] rounded-[28px] p-1.5 grid grid-cols-4 gap-1"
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
              className="relative flex flex-col items-center justify-center py-2 rounded-[22px] transition-colors active:scale-95"
            >
              {active && (
                <motion.span
                  layoutId="bottom-tab-pill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-[22px] bg-[#FDF1ED] border border-[#F5D4C8]/80"
                />
              )}
              <span className="relative z-10 flex items-center justify-center">
                <Icon
                  className={`w-[19px] h-[19px] transition-colors ${
                    active ? 'text-[#E88D72]' : 'text-[#8A8279]'
                  }`}
                />
                {badge > 0 && (
                  <span className="absolute -top-1 -right-2 min-w-[15px] h-[15px] px-1 rounded-full bg-[#E88D72] text-white text-[9px] font-semibold flex items-center justify-center ring-2 ring-white">
                    {badge}
                  </span>
                )}
              </span>
              <span
                className={`relative z-10 text-[10px] mt-1 font-medium transition-colors ${
                  active ? 'text-[#C96B51]' : 'text-[#8A8279]'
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
