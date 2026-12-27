import React, { useState } from 'react';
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
      {/* Apple iOS 纯 CSS 丝滑分段控制器（杜绝快速连点动画竞争） */}
      <div className="bg-black/[0.06] rounded-[18px] p-1 grid grid-cols-3 gap-1">
        {SUB_TABS.map(({ key, label }) => {
          const active = subTab === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setSubTab(key)}
              className={`py-2 rounded-[14px] text-[13px] font-semibold transition-all duration-150 ${
                active
                  ? 'bg-white text-[#1C1C1E] shadow-[0_2px_8px_rgba(0,0,0,0.08)]'
                  : 'text-[#636366] bg-transparent'
              }`}
            >
              {label}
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
