import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { AnniversaryTab } from './AnniversaryTab';
import { FoodDecider } from './FoodDecider';
import { TodoMemoryTab } from './TodoMemoryTab';

type SubTab = 'food' | 'anniversary' | 'todo';

const SUB_TABS: Array<{ key: SubTab; label: string }> = [
  { key: 'food', label: '吃喝清单' },
  { key: 'anniversary', label: '纪念日' },
  { key: 'todo', label: '共同待办' },
];

export const ListPage: React.FC = () => {
  const [subTab, setSubTab] = useState<SubTab>('food');

  return (
    <div className="px-4 pt-3 pb-28 space-y-4">
      {/* Apple iOS 分段控制器 */}
      <div className="bg-black/[0.06] rounded-[18px] p-1 grid grid-cols-3">
        {SUB_TABS.map(({ key, label }) => {
          const active = subTab === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setSubTab(key)}
              className="relative py-2 rounded-[14px] text-[13px] font-semibold transition-colors"
            >
              {active && (
                <motion.span
                  layoutId="list-subtab-pill"
                  transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                  className="absolute inset-0 rounded-[14px] bg-white shadow-[0_2px_8px_rgba(0,0,0,0.08)]"
                />
              )}
              <span className={`relative z-10 ${active ? 'text-[#1C1C1E]' : 'text-[#636366]'}`}>
                {label}
              </span>
            </button>
          );
        })}
      </div>

      {subTab === 'food' && <FoodDecider />}
      {subTab === 'anniversary' && <AnniversaryTab />}
      {subTab === 'todo' && <TodoMemoryTab />}
    </div>
  );
};
