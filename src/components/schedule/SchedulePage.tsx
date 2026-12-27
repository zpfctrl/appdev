import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  CalendarHeart,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  Plus,
  RefreshCcw,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { CLASS_PRESETS } from '../../data/mockData';
import type { ScheduleItem } from '../../types';
import {
  addDays,
  computeFreeSlots,
  formatDateISO,
  formatDuration,
  formatFriendlyDate,
  formatShortDate,
  getDayOfWeek1to7,
  getItemsForDate,
  getTodayISO,
  getWeekdayLabel,
  getWeekDates,
  parseDateISO,
  timeToMinutes,
} from '../../utils/date';
import { SheetModal } from '../common/SheetModal';

const START_HOUR = 8;
const END_HOUR = 22;
const HOUR_HEIGHT = 44;

export const SchedulePage: React.FC = () => {
  const {
    config,
    currentRole,
    partnerRole,
    schedules,
    appointments,
    appointmentPrefill,
    clearAppointmentPrefill,
    addSchedule,
    deleteSchedule,
    addAppointment,
    respondAppointment,
    deleteAppointment,
    showToast,
  } = useApp();

  const today = getTodayISO();
  const [selectedDate, setSelectedDate] = useState(today);
  const [weekAnchor, setWeekAnchor] = useState<Date>(() => new Date());

  // 录入我自己的日程抽屉（单人专属视角，不跨角色录入）
  const [scheduleSheetOpen, setScheduleSheetOpen] = useState(false);
  const [schType, setSchType] = useState<'recurring' | 'temporary'>('recurring');
  const [schTitle, setSchTitle] = useState('');
  const [schLocation, setSchLocation] = useState('');
  const [schDayOfWeek, setSchDayOfWeek] = useState<number>(getDayOfWeek1to7(new Date()));
  const [schSpecificDate, setSchSpecificDate] = useState<string>(today);
  const [schStart, setSchStart] = useState('10:00');
  const [schEnd, setSchEnd] = useState('11:40');

  // 发起约会抽屉
  const [aptSheetOpen, setAptSheetOpen] = useState(false);
  const [aptDate, setAptDate] = useState(today);
  const [aptStart, setAptStart] = useState('17:30');
  const [aptEnd, setAptEnd] = useState('19:30');
  const [aptLocation, setAptLocation] = useState('');
  const [aptActivity, setAptActivity] = useState('');
  const [aptNote, setAptNote] = useState('');

  // 协商换个时间
  const [rescheduleId, setRescheduleId] = useState<string | null>(null);
  const [rescheduleText, setRescheduleText] = useState('');

  useEffect(() => {
    if (!appointmentPrefill) return;
    setAptDate(appointmentPrefill.date || selectedDate || today);
    setAptStart(appointmentPrefill.startTime || '17:30');
    setAptEnd(appointmentPrefill.endTime || '19:30');
    setAptLocation(appointmentPrefill.location || '');
    setAptActivity(appointmentPrefill.activity || '');
    setAptNote(appointmentPrefill.note || '');
    setAptSheetOpen(true);
    clearAppointmentPrefill();
  }, [appointmentPrefill, clearAppointmentPrefill, selectedDate, today]);

  const weekDates = useMemo(() => getWeekDates(weekAnchor), [weekAnchor]);

  const myItems = useMemo(
    () => getItemsForDate(schedules, selectedDate, currentRole),
    [schedules, selectedDate, currentRole]
  );
  const partnerItems = useMemo(
    () => getItemsForDate(schedules, selectedDate, partnerRole),
    [schedules, selectedDate, partnerRole]
  );
  const freeSlots = useMemo(
    () => computeFreeSlots(myItems, partnerItems, '08:00', '22:00', 45),
    [myItems, partnerItems]
  );

  const sortedAppointments = useMemo(() => {
    const order = { confirmed: 0, pending: 1, reschedule: 2 };
    return [...appointments].sort((a, b) => {
      if (order[a.status] !== order[b.status]) return order[a.status] - order[b.status];
      return a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime);
    });
  }, [appointments]);

  const totalHeight = (END_HOUR - START_HOUR) * HOUR_HEIGHT;
  const toTop = (t: string) =>
    Math.max(0, ((timeToMinutes(t) - START_HOUR * 60) / 60) * HOUR_HEIGHT);
  const toHeight = (s: string, e: string) =>
    Math.max(20, ((timeToMinutes(e) - timeToMinutes(s)) / 60) * HOUR_HEIGHT);

  const openNewAppointment = (start = '17:30', end = '19:30') => {
    setAptDate(selectedDate);
    setAptStart(start);
    setAptEnd(end);
    setAptLocation('');
    setAptActivity('');
    setAptNote('');
    setAptSheetOpen(true);
  };

  const openNewSchedule = () => {
    setSchDayOfWeek(getDayOfWeek1to7(parseDateISO(selectedDate)));
    setSchSpecificDate(selectedDate);
    setSchTitle('');
    setSchLocation('');
    setScheduleSheetOpen(true);
  };

  const handleSaveSchedule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!schTitle.trim()) {
      showToast('请输入课程或日程名称');
      return;
    }
    if (timeToMinutes(schEnd) <= timeToMinutes(schStart)) {
      showToast('结束时间需要晚于开始时间哦');
      return;
    }
    const payload: Omit<ScheduleItem, 'id' | 'owner'> = {
      title: schTitle.trim(),
      location: schLocation.trim() || undefined,
      type: schType,
      dayOfWeek: schType === 'recurring' ? schDayOfWeek : undefined,
      specificDate: schType === 'temporary' ? schSpecificDate : undefined,
      startTime: schStart,
      endTime: schEnd,
    };
    addSchedule(payload);
    setScheduleSheetOpen(false);
  };

  const handleSaveAppointment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!aptActivity.trim()) {
      showToast('写下想一起做的事吧');
      return;
    }
    if (timeToMinutes(aptEnd) <= timeToMinutes(aptStart)) {
      showToast('结束时间需要晚于开始时间哦');
      return;
    }
    addAppointment({
      date: aptDate,
      startTime: aptStart,
      endTime: aptEnd,
      location: aptLocation.trim() || '见面一起决定',
      activity: aptActivity.trim(),
      note: aptNote.trim() || undefined,
    });
    setAptSheetOpen(false);
  };

  const meProfile = config.profiles[currentRole];
  const ptProfile = config.profiles[partnerRole];
  const meBlue = meProfile.themeColor === '#5A9BD5' || meProfile.themeColor === '#7CA5C8';
  const ptBlue = ptProfile.themeColor === '#5A9BD5' || ptProfile.themeColor === '#7CA5C8';

  return (
    <div className="px-4 pt-3 pb-28 space-y-4">
      {/* 约会预约单 */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-1.5">
            <CalendarHeart className="w-4 h-4 text-[#E88D72]" />
            <h2 className="text-[14px] font-semibold text-[#2D2A26]">约会预约单</h2>
          </div>
          <button
            type="button"
            onClick={() => openNewAppointment()}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#E88D72] text-white text-[12px] font-medium shadow-[0_4px_12px_rgba(232,141,114,0.28)] active:scale-95 transition-transform"
          >
            <Plus className="w-3.5 h-3.5" />
            发起约会
          </button>
        </div>

        {sortedAppointments.length === 0 ? (
          <div className="warm-card rounded-2xl p-4 text-center text-[12px] text-[#8A8279]">
            还没有约会预约，点下方绿色共同空闲时段就能立刻约 TA～
          </div>
        ) : (
          <div className="space-y-2.5">
            {sortedAppointments.map((apt) => {
              const isIncoming = apt.creator !== currentRole;
              const creatorProfile = config.profiles[apt.creator];
              return (
                <div
                  key={apt.id}
                  className={`rounded-[22px] p-3.5 border shadow-[0_6px_20px_rgba(45,42,38,0.04)] ${
                    apt.status === 'confirmed'
                      ? 'bg-[#EFF6F1] border-[#CEE3D2]'
                      : apt.status === 'pending' && isIncoming
                      ? 'bg-[#FDF1ED] border-[#F5D4C8]'
                      : 'bg-white border-[#EFEAE2]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${
                            apt.status === 'confirmed'
                              ? 'bg-white/90 text-[#46724E]'
                              : apt.status === 'pending'
                              ? 'bg-white/90 text-[#C96B51]'
                              : 'bg-[#FAF8F5] text-[#8A8279]'
                          }`}
                        >
                          {apt.status === 'confirmed'
                            ? '已确认 · 置顶'
                            : apt.status === 'pending'
                            ? isIncoming
                              ? `${creatorProfile.nickname} 邀请你`
                              : `等待 ${ptProfile.nickname} 确认`
                            : '想换个时间'}
                        </span>
                        <span className="text-[11px] text-[#6B635B]">
                          {formatFriendlyDate(apt.date)} {apt.startTime}-{apt.endTime}
                        </span>
                      </div>
                      <h3 className="text-[14px] font-semibold text-[#2D2A26] mt-1.5">
                        {apt.activity}
                      </h3>
                      <div className="text-[11px] text-[#6B635B] mt-1 flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-[#8A8279]" />
                        <span>{apt.location}</span>
                      </div>
                      {apt.note && (
                        <p className="text-[11px] text-[#8A8279] mt-1 leading-relaxed">
                          备注：{apt.note}
                        </p>
                      )}
                      {apt.status === 'reschedule' && apt.rescheduleNote && (
                        <p className="text-[11px] text-[#B86A60] mt-1">
                          协商留言：{apt.rescheduleNote}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteAppointment(apt.id)}
                      aria-label="删除预约"
                      className="p-1.5 text-[#B3ABA1] hover:text-[#B86A60] shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {apt.status === 'pending' && isIncoming && (
                    <div className="grid grid-cols-2 gap-2 mt-3 pt-2.5 border-t border-[#F5D4C8]/70">
                      <button
                        type="button"
                        onClick={() => {
                          setRescheduleId(apt.id);
                          setRescheduleText('');
                        }}
                        className="py-2 rounded-xl bg-white border border-[#EFEAE2] text-[12px] font-medium text-[#6B635B] flex items-center justify-center gap-1 active:scale-95 transition-transform"
                      >
                        <RefreshCcw className="w-3.5 h-3.5" />
                        换个时间
                      </button>
                      <button
                        type="button"
                        onClick={() => respondAppointment(apt.id, 'confirmed')}
                        className="py-2 rounded-xl bg-[#E88D72] text-white text-[12px] font-medium flex items-center justify-center gap-1 shadow-[0_4px_12px_rgba(232,141,114,0.28)] active:scale-95 transition-transform"
                      >
                        <Check className="w-3.5 h-3.5" />
                        欣然赴约
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 双人课表周视图与时间轴 */}
      <section className="warm-card rounded-[26px] p-4 space-y-3.5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-[14px] font-semibold text-[#2D2A26]">双人课表与共同空闲</h2>
            <p className="text-[11px] text-[#8A8279] mt-0.5">
              {formatShortDate(selectedDate)} ·{' '}
              {getWeekdayLabel(getDayOfWeek1to7(parseDateISO(selectedDate)))}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setWeekAnchor((d) => addDays(d, -7))}
              aria-label="上一周"
              className="w-7 h-7 rounded-full bg-[#FAF8F5] border border-[#EFEAE2] flex items-center justify-center text-[#6B635B]"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setWeekAnchor((d) => addDays(d, 7))}
              aria-label="下一周"
              className="w-7 h-7 rounded-full bg-[#FAF8F5] border border-[#EFEAE2] flex items-center justify-center text-[#6B635B]"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={openNewSchedule}
              className="ml-1 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#FAF8F5] border border-[#EFEAE2] text-[11px] font-medium text-[#4E4740] active:scale-95 transition-transform"
            >
              <Plus className="w-3 h-3" />
              录我的课
            </button>
          </div>
        </div>

        {/* 星期选择条 */}
        <div className="grid grid-cols-7 gap-1">
          {weekDates.map((d) => {
            const iso = formatDateISO(d);
            const active = iso === selectedDate;
            const isToday = iso === today;
            return (
              <button
                key={iso}
                type="button"
                onClick={() => setSelectedDate(iso)}
                className={`py-2 rounded-2xl flex flex-col items-center gap-0.5 border transition-all active:scale-95 ${
                  active
                    ? 'bg-[#E88D72] border-[#E88D72] text-white shadow-[0_6px_14px_rgba(232,141,114,0.28)]'
                    : isToday
                    ? 'bg-[#FDF1ED] border-[#F5D4C8] text-[#C96B51]'
                    : 'bg-[#FAF8F5] border-transparent text-[#6B635B]'
                }`}
              >
                <span className="text-[10px] opacity-80">
                  {getWeekdayLabel(getDayOfWeek1to7(d)).replace('周', '')}
                </span>
                <span className="text-[13px] font-semibold tabular-nums">{d.getDate()}</span>
              </button>
            );
          })}
        </div>

        {/* 图例 */}
        <div className="flex items-center justify-between text-[11px] px-1">
          <div className="flex items-center gap-3">
            <span
              className="inline-flex items-center gap-1"
              style={{ color: meBlue ? '#4B7599' : '#A85F63' }}
            >
              <span
                className="w-2.5 h-2.5 rounded-sm border"
                style={{
                  backgroundColor: meBlue ? '#EFF5FA' : '#FCF1F2',
                  borderColor: meProfile.themeColor,
                }}
              />
              我 ({meProfile.nickname})
            </span>
            <span
              className="inline-flex items-center gap-1"
              style={{ color: ptBlue ? '#4B7599' : '#A85F63' }}
            >
              <span
                className="w-2.5 h-2.5 rounded-sm border"
                style={{
                  backgroundColor: ptBlue ? '#EFF5FA' : '#FCF1F2',
                  borderColor: ptProfile.themeColor,
                }}
              />
              {ptProfile.nickname}
            </span>
          </div>
          <span className="inline-flex items-center gap-1 text-[#46724E]">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#EFF6F1] border border-[#8FB996]" />
            共同空闲
          </span>
        </div>

        {/* 共同空闲汇总胶囊 */}
        {freeSlots.length > 0 && (
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {freeSlots.map((slot) => (
              <button
                key={`${slot.startTime}-${slot.endTime}`}
                type="button"
                onClick={() => openNewAppointment(slot.startTime, slot.endTime)}
                className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#EFF6F1] border border-[#CEE3D2] text-[11px] text-[#3F6B46] font-medium active:scale-95 transition-transform"
              >
                <Clock className="w-3 h-3" />
                {slot.startTime}-{slot.endTime}
                <span className="opacity-70">({formatDuration(slot.durationMinutes)})</span>
              </button>
            ))}
          </div>
        )}

        {/* 双列时间轴叠层 */}
        <div className="relative flex pt-1 border-t border-[#EFEAE2]/70">
          <div className="w-10 shrink-0 relative" style={{ height: totalHeight }}>
            {Array.from({ length: END_HOUR - START_HOUR + 1 }, (_, idx) => (
              <div
                key={idx}
                style={{ top: idx * HOUR_HEIGHT - 7 }}
                className="absolute right-1.5 text-[10px] text-[#B3ABA1] tabular-nums"
              >
                {String(START_HOUR + idx).padStart(2, '0')}
              </div>
            ))}
          </div>

          <div className="flex-1 relative" style={{ height: totalHeight }}>
            {Array.from({ length: END_HOUR - START_HOUR + 1 }, (_, idx) => (
              <div
                key={idx}
                style={{ top: idx * HOUR_HEIGHT }}
                className="absolute inset-x-0 border-t border-[#EFEAE2]/75"
              />
            ))}

            {/* 共同空闲绿色高亮层 */}
            {freeSlots.map((slot) => (
              <button
                key={`free-${slot.startTime}-${slot.endTime}`}
                type="button"
                onClick={() => openNewAppointment(slot.startTime, slot.endTime)}
                style={{
                  top: toTop(slot.startTime) + 1,
                  height: toHeight(slot.startTime, slot.endTime) - 2,
                }}
                className="absolute inset-x-0.5 rounded-xl bg-[#EFF6F1]/82 border border-dashed border-[#8FB996]/80 flex items-center justify-center hover:bg-[#E4F0E7] transition-colors"
              >
                <span className="text-[10px] font-medium text-[#46724E] bg-white/75 px-2 py-0.5 rounded-full">
                  共同空闲 {slot.startTime}-{slot.endTime} · 点此预约
                </span>
              </button>
            ))}

            {/* 我的日程（左列，允许删除） */}
            {myItems.map((item) => (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                style={{
                  top: toTop(item.startTime) + 1,
                  height: toHeight(item.startTime, item.endTime) - 2,
                  backgroundColor: meBlue ? '#EFF5FA' : '#FCF1F2',
                  borderColor: meBlue ? '#C6DCEC' : '#F0CBCE',
                }}
                className="absolute left-0.5 right-[51%] rounded-xl border px-2 py-1.5 overflow-hidden shadow-xs flex flex-col justify-between"
              >
                <div className="flex items-start justify-between gap-1">
                  <span
                    className="text-[11px] font-semibold leading-tight line-clamp-2"
                    style={{ color: meBlue ? '#3B6282' : '#8E4F53' }}
                  >
                    {item.title}
                  </span>
                  <button
                    type="button"
                    onClick={() => deleteSchedule(item.id)}
                    aria-label="删除我的日程"
                    className="text-[#8A8279]/70 hover:text-[#B86A60] shrink-0"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
                <div
                  className="text-[9px] flex items-center justify-between gap-1"
                  style={{ color: meBlue ? '#668BA9' : '#B57276' }}
                >
                  <span className="truncate">
                    {item.location || `${item.startTime}-${item.endTime}`}
                  </span>
                  {item.type === 'temporary' && (
                    <span className="px-1 rounded bg-white/80 text-[8px] shrink-0">临时</span>
                  )}
                </div>
              </motion.div>
            ))}

            {/* 对方的日程（右列，只读同步展示） */}
            {partnerItems.map((item) => (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                style={{
                  top: toTop(item.startTime) + 1,
                  height: toHeight(item.startTime, item.endTime) - 2,
                  backgroundColor: ptBlue ? '#EFF5FA' : '#FCF1F2',
                  borderColor: ptBlue ? '#C6DCEC' : '#F0CBCE',
                }}
                className="absolute left-[51%] right-0.5 rounded-xl border px-2 py-1.5 overflow-hidden shadow-xs flex flex-col justify-between"
              >
                <span
                  className="text-[11px] font-semibold leading-tight line-clamp-2"
                  style={{ color: ptBlue ? '#3B6282' : '#8E4F53' }}
                >
                  {item.title}
                </span>
                <div
                  className="text-[9px] flex items-center justify-between gap-1"
                  style={{ color: ptBlue ? '#668BA9' : '#B57276' }}
                >
                  <span className="truncate">
                    {item.location || `${item.startTime}-${item.endTime}`}
                  </span>
                  {item.type === 'temporary' && (
                    <span className="px-1 rounded bg-white/80 text-[8px] shrink-0">临时</span>
                  )}
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* 录入我自己的课表 / 忙碌时段抽屉 */}
      <SheetModal
        open={scheduleSheetOpen}
        onClose={() => setScheduleSheetOpen(false)}
        title={`录入 ${meProfile.nickname} 的课表 / 忙碌时段`}
        subtitle="同步给对方后，系统会自动计算双人共同空闲时间"
      >
        <form onSubmit={handleSaveSchedule} className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setSchType('recurring')}
              className={`py-2 rounded-xl border text-[12px] font-medium ${
                schType === 'recurring'
                  ? 'bg-[#FDF1ED] border-[#E88D72] text-[#C96B51]'
                  : 'bg-white border-[#EFEAE2] text-[#8A8279]'
              }`}
            >
              每周固定课表
            </button>
            <button
              type="button"
              onClick={() => setSchType('temporary')}
              className={`py-2 rounded-xl border text-[12px] font-medium ${
                schType === 'temporary'
                  ? 'bg-[#FDF1ED] border-[#E88D72] text-[#C96B51]'
                  : 'bg-white border-[#EFEAE2] text-[#8A8279]'
              }`}
            >
              某天临时有事
            </button>
          </div>

          <div>
            <label className="block text-[12px] text-[#8A8279] mb-1">课程 / 事情名称</label>
            <input
              type="text"
              value={schTitle}
              onChange={(e) => setSchTitle(e.target.value)}
              placeholder="例如：高等数学 / 社团开会"
              className="w-full rounded-xl bg-white border border-[#EFEAE2] px-3.5 py-2.5 text-[15px] outline-none focus:border-[#E88D72]"
            />
          </div>

          <div>
            <label className="block text-[12px] text-[#8A8279] mb-1">地点（选填）</label>
            <input
              type="text"
              value={schLocation}
              onChange={(e) => setSchLocation(e.target.value)}
              placeholder="例如：二教 305"
              className="w-full rounded-xl bg-white border border-[#EFEAE2] px-3.5 py-2.5 text-[15px] outline-none focus:border-[#E88D72]"
            />
          </div>

          {schType === 'recurring' ? (
            <div>
              <label className="block text-[12px] text-[#8A8279] mb-1.5">每周哪一天</label>
              <div className="grid grid-cols-7 gap-1">
                {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setSchDayOfWeek(d)}
                    className={`py-2 rounded-xl border text-[12px] font-medium ${
                      schDayOfWeek === d
                        ? 'bg-[#E88D72] border-[#E88D72] text-white'
                        : 'bg-white border-[#EFEAE2] text-[#6B635B]'
                    }`}
                  >
                    {getWeekdayLabel(d).replace('周', '')}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div>
              <label className="block text-[12px] text-[#8A8279] mb-1">具体日期</label>
              <input
                type="date"
                value={schSpecificDate}
                onChange={(e) => setSchSpecificDate(e.target.value)}
                className="w-full rounded-xl bg-white border border-[#EFEAE2] px-3.5 py-2.5 text-[15px] outline-none focus:border-[#E88D72]"
              />
            </div>
          )}

          <div>
            <label className="block text-[12px] text-[#8A8279] mb-1.5">快捷节次预设</label>
            <div className="flex flex-wrap gap-1.5">
              {CLASS_PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => {
                    setSchStart(p.startTime);
                    setSchEnd(p.endTime);
                  }}
                  className="px-2.5 py-1 rounded-full bg-white border border-[#EFEAE2] text-[11px] text-[#5D554D] hover:border-[#E88D72]"
                >
                  {p.label} ({p.startTime})
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[12px] text-[#8A8279] mb-1">开始时间</label>
              <input
                type="time"
                value={schStart}
                onChange={(e) => setSchStart(e.target.value)}
                className="w-full rounded-xl bg-white border border-[#EFEAE2] px-3 py-2.5 outline-none focus:border-[#E88D72]"
              />
            </div>
            <div>
              <label className="block text-[12px] text-[#8A8279] mb-1">结束时间</label>
              <input
                type="time"
                value={schEnd}
                onChange={(e) => setSchEnd(e.target.value)}
                className="w-full rounded-xl bg-white border border-[#EFEAE2] px-3 py-2.5 outline-none focus:border-[#E88D72]"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-3 rounded-2xl bg-[#E88D72] text-white font-medium text-[15px] shadow-[0_8px_20px_rgba(232,141,114,0.3)]"
          >
            保存我的日程
          </button>
        </form>
      </SheetModal>

      {/* 发起约会预约抽屉 */}
      <SheetModal
        open={aptSheetOpen}
        onClose={() => setAptSheetOpen(false)}
        title="发起约会预约单"
        subtitle={`发给 ${ptProfile.nickname}，确认后置顶同步到双方首页`}
      >
        <form onSubmit={handleSaveAppointment} className="space-y-3.5">
          <div>
            <label className="block text-[12px] text-[#8A8279] mb-1">想做的事</label>
            <input
              type="text"
              value={aptActivity}
              onChange={(e) => setAptActivity(e.target.value)}
              placeholder="例如：一起吃晚饭 + 散步吹风"
              className="w-full rounded-xl bg-white border border-[#EFEAE2] px-3.5 py-2.5 text-[15px] outline-none focus:border-[#E88D72]"
            />
          </div>
          <div>
            <label className="block text-[12px] text-[#8A8279] mb-1">地点</label>
            <input
              type="text"
              value={aptLocation}
              onChange={(e) => setAptLocation(e.target.value)}
              placeholder="例如：南门拉面店 / 湖边长椅"
              className="w-full rounded-xl bg-white border border-[#EFEAE2] px-3.5 py-2.5 text-[15px] outline-none focus:border-[#E88D72]"
            />
          </div>
          <div>
            <label className="block text-[12px] text-[#8A8279] mb-1">约会日期</label>
            <input
              type="date"
              value={aptDate}
              onChange={(e) => setAptDate(e.target.value)}
              className="w-full rounded-xl bg-white border border-[#EFEAE2] px-3.5 py-2.5 text-[15px] outline-none focus:border-[#E88D72]"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[12px] text-[#8A8279] mb-1">开始时间</label>
              <input
                type="time"
                value={aptStart}
                onChange={(e) => setAptStart(e.target.value)}
                className="w-full rounded-xl bg-white border border-[#EFEAE2] px-3 py-2.5 outline-none focus:border-[#E88D72]"
              />
            </div>
            <div>
              <label className="block text-[12px] text-[#8A8279] mb-1">结束时间</label>
              <input
                type="time"
                value={aptEnd}
                onChange={(e) => setAptEnd(e.target.value)}
                className="w-full rounded-xl bg-white border border-[#EFEAE2] px-3 py-2.5 outline-none focus:border-[#E88D72]"
              />
            </div>
          </div>
          <div>
            <label className="block text-[12px] text-[#8A8279] mb-1">小备注（选填）</label>
            <textarea
              rows={2}
              value={aptNote}
              onChange={(e) => setAptNote(e.target.value)}
              placeholder="比如：我提前十分钟在楼下等你～"
              className="w-full rounded-xl bg-white border border-[#EFEAE2] px-3.5 py-2.5 text-[14px] outline-none focus:border-[#E88D72] resize-none"
            />
          </div>
          <button
            type="submit"
            className="w-full py-3 rounded-2xl bg-[#E88D72] text-white font-medium text-[15px] shadow-[0_8px_20px_rgba(232,141,114,0.3)]"
          >
            递出预约单
          </button>
        </form>
      </SheetModal>

      {/* 协商换时间小抽屉 */}
      <SheetModal
        open={Boolean(rescheduleId)}
        onClose={() => setRescheduleId(null)}
        title="商量换个时间"
        subtitle="给对方留一句温柔的说明"
      >
        <div className="space-y-3">
          <textarea
            rows={3}
            value={rescheduleText}
            onChange={(e) => setRescheduleText(e.target.value)}
            placeholder="例如：那会儿刚好有个临时组会，改成 19:00 可以嘛？"
            className="w-full rounded-xl bg-white border border-[#EFEAE2] px-3.5 py-2.5 text-[14px] outline-none focus:border-[#E88D72] resize-none"
          />
          <button
            type="button"
            onClick={() => {
              if (rescheduleId) {
                respondAppointment(rescheduleId, 'reschedule', rescheduleText.trim());
              }
              setRescheduleId(null);
            }}
            className="w-full py-3 rounded-2xl bg-[#E88D72] text-white font-medium text-[15px]"
          >
            发送协商留言
          </button>
        </div>
      </SheetModal>
    </div>
  );
};
