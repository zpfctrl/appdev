import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { AnniversaryTab } from './AnniversaryTab';
import { FoodDecider } from './FoodDecider';
import { TodoMemoryTab } from './TodoMemoryTab';

type SubTab = 'food' | 'anniversary' | 'todo';

const SUB_TABS: Array<{ key: SubTab; label: string }> = [
  { key: 'food', label: '今天吃什么' },
  { key: 'anniversary', label: '纪念日' },
  { key: 'todo', label: '共同待办' },
];

export const ListPage: React.FC = () => {
  const [subTab, setSubTab] = useState<SubTab>('food');

  return (
    <div className="px-4 pt-3 pb-28 space-y-4">
      {/* 顶部三段式导航 */}
      <div className="bg-white border border-[#EFEAE2] rounded-full p-1 grid grid-cols-3 shadow-[0_4px_14px_rgba(45,42,38,0.04)]">
        {SUB_TABS.map(({ key, label }) => {
          const active = subTab === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setSubTab(key)}
              className="relative py-2 rounded-full text-[12.5px] font-medium transition-colors"
            >
              {active && (
                <motion.span
                  layoutId="list-subtab-pill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-full bg-[#FDF1ED] border border-[#F5D4C8]/80"
                />
              )}
              <span
                className={`relative z-10 ${
                  active ? 'text-[#C96B51]' : 'text-[#8A8279]'
                }`}
              >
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
