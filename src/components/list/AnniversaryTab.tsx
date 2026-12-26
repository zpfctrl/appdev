import React, { useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { getAnniversaryInfo, getTodayISO } from '../../utils/date';
import { SheetModal } from '../common/SheetModal';

const ICON_OPTIONS = ['💞', '🎂', '🎁', '📖', '✈️', '🌹', '🏠', '🎓'];

export const AnniversaryTab: React.FC = () => {
  const { anniversaries, addAnniversary, deleteAnniversary, showToast } = useApp();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [calendarType, setCalendarType] = useState<'solar' | 'lunar'>('solar');
  const [lunarNote, setLunarNote] = useState('');
  const [countType, setCountType] = useState<'countdown' | 'countup'>('countdown');
  const [icon, setIcon] = useState('💞');

  const sorted = useMemo(
    () =>
      anniversaries
        .map((item) => ({ item, info: getAnniversaryInfo(item) }))
        .sort((a, b) => {
          if (a.item.countType !== b.item.countType) {
            return a.item.countType === 'countdown' ? -1 : 1;
          }
          return a.info.days - b.info.days;
        }),
    [anniversaries]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      showToast('给这个重要日子起个名字吧');
      return;
    }
    addAnniversary({
      title: title.trim(),
      date,
      calendarType,
      lunarNote: calendarType === 'lunar' ? lunarNote.trim() || undefined : undefined,
      countType,
      icon,
    });
    setTitle('');
    setLunarNote('');
    setOpen(false);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between px-1">
        <span className="text-[12px] text-[#8A8279]">
          共记录 {anniversaries.length} 个重要日子
        </span>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#E88D72] text-white text-[12px] font-medium shadow-[0_4px_12px_rgba(232,141,114,0.28)] active:scale-95 transition-transform"
        >
          <Plus className="w-3.5 h-3.5" />
          新增纪念日
        </button>
      </div>

      <div className="space-y-2.5">
        {sorted.map(({ item, info }) => {
          const isCountdown = item.countType === 'countdown';
          return (
            <div
              key={item.id}
              className="warm-card rounded-[22px] p-4 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-11 h-11 rounded-2xl border flex items-center justify-center text-[22px] shrink-0 ${
                    isCountdown
                      ? 'bg-[#FDF1ED] border-[#F5D4C8]'
                      : 'bg-[#EFF6F1] border-[#CEE3D2]'
                  }`}
                >
                  {item.icon}
                </div>
                <div className="min-w-0">
                  <div className="text-[14px] font-semibold text-[#2D2A26] truncate">
                    {item.title}
                  </div>
                  <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                    <span className="text-[11px] text-[#8A8279] tabular-nums">{item.date}</span>
                    <span className="text-[9.5px] px-1.5 py-0.5 rounded bg-[#FAF8F5] border border-[#EFEAE2] text-[#6B635B]">
                      {item.calendarType === 'lunar' ? '农历备注' : '公历'}
                    </span>
                  </div>
                  {item.lunarNote && (
                    <div className="text-[10.5px] text-[#8A8279] mt-0.5 truncate">
                      {item.lunarNote}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <div className="text-right">
                  {info.isToday && isCountdown ? (
                    <span className="text-[13px] font-semibold text-[#E88D72]">就是今天</span>
                  ) : (
                    <>
                      <span className="text-[10px] text-[#8A8279] block">{info.prefix}</span>
                      <span
                        className={`text-[22px] font-semibold leading-none tabular-nums ${
                          isCountdown ? 'text-[#E88D72]' : 'text-[#5C8964]'
                        }`}
                      >
                        {info.days}
                      </span>
                      <span className="text-[10px] text-[#8A8279] ml-0.5">天</span>
                    </>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => deleteAnniversary(item.id)}
                  aria-label="删除纪念日"
                  className="p-1 text-[#C5BCB2] hover:text-[#B86A60]"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <SheetModal
        open={open}
        onClose={() => setOpen(false)}
        title="新增重要日子"
        subtitle="支持倒计时与累计正数，可补充农历备注"
      >
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-[12px] text-[#8A8279] mb-1.5">选择图标</label>
            <div className="flex flex-wrap gap-2">
              {ICON_OPTIONS.map((ic) => (
                <button
                  key={ic}
                  type="button"
                  onClick={() => setIcon(ic)}
                  className={`w-10 h-10 rounded-full text-[18px] border ${
                    icon === ic
                      ? 'bg-[#FDF1ED] border-[#E88D72]'
                      : 'bg-white border-[#EFEAE2]'
                  }`}
                >
                  {ic}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-[12px] text-[#8A8279] mb-1">纪念日名称</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="例如：第一次旅行周年"
              className="w-full rounded-xl bg-white border border-[#EFEAE2] px-3.5 py-2.5 outline-none focus:border-[#E88D72]"
            />
          </div>

          <div>
            <label className="block text-[12px] text-[#8A8279] mb-1">公历日期</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-xl bg-white border border-[#EFEAE2] px-3.5 py-2.5 outline-none focus:border-[#E88D72]"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setCountType('countdown')}
              className={`py-2 rounded-xl border text-[12px] font-medium ${
                countType === 'countdown'
                  ? 'bg-[#FDF1ED] border-[#E88D72] text-[#C96B51]'
                  : 'bg-white border-[#EFEAE2] text-[#6B635B]'
              }`}
            >
              每年倒计时
            </button>
            <button
              type="button"
              onClick={() => setCountType('countup')}
              className={`py-2 rounded-xl border text-[12px] font-medium ${
                countType === 'countup'
                  ? 'bg-[#EFF6F1] border-[#8FB996] text-[#46724E]'
                  : 'bg-white border-[#EFEAE2] text-[#6B635B]'
              }`}
            >
              累计正数天数
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setCalendarType('solar')}
              className={`py-2 rounded-xl border text-[12px] ${
                calendarType === 'solar'
                  ? 'bg-[#FAF8F5] border-[#2D2A26] text-[#2D2A26] font-medium'
                  : 'bg-white border-[#EFEAE2] text-[#8A8279]'
              }`}
            >
              公历日期
            </button>
            <button
              type="button"
              onClick={() => setCalendarType('lunar')}
              className={`py-2 rounded-xl border text-[12px] ${
                calendarType === 'lunar'
                  ? 'bg-[#FAF8F5] border-[#2D2A26] text-[#2D2A26] font-medium'
                  : 'bg-white border-[#EFEAE2] text-[#8A8279]'
              }`}
            >
              添加农历备注
            </button>
          </div>

          {calendarType === 'lunar' && (
            <input
              type="text"
              value={lunarNote}
              onChange={(e) => setLunarNote(e.target.value)}
              placeholder="例如：农历五月初六"
              className="w-full rounded-xl bg-white border border-[#EFEAE2] px-3.5 py-2.5 outline-none focus:border-[#E88D72]"
            />
          )}

          <button
            type="submit"
            className="w-full py-3 rounded-2xl bg-[#E88D72] text-white font-medium text-[15px]"
          >
            记下这个日子
          </button>
        </form>
      </SheetModal>
    </div>
  );
};
