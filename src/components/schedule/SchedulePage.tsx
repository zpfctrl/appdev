import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  CalendarHeart,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Columns2,
  LayoutGrid,
  MapPin,
  Plus,
  RefreshCcw,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { DEFAULT_PERIOD_TIMES, PERIOD_TIME_PRESETS } from '../../data/mockData';
import type { PeriodTimeSlot, ScheduleItem } from '../../types';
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
  pad2,
  parseDateISO,
  timeToMinutes,
} from '../../utils/date';
import { hapticLight } from '../../utils/haptics';
import { SheetModal } from '../common/SheetModal';

const START_HOUR = 8;
const END_HOUR = 22;
const HOUR_HEIGHT = 46;
const PERIOD_ROW_HEIGHT = 54;
const BREAK_ROW_HEIGHT = 22;

const COURSE_PALETTE_BLUE = [
  { bg: '#EAF4FF', border: '#BDDDFD', text: '#1D4E89', sub: '#4E7BB0' },
  { bg: '#EEF2FF', border: '#C7D2FE', text: '#3730A3', sub: '#6366F1' },
  { bg: '#E6F9F5', border: '#A7E9DC', text: '#0F6B5B', sub: '#2A9D8F' },
];

const COURSE_PALETTE_PINK = [
  { bg: '#FFF0F4', border: '#FFD0DD', text: '#9F1239', sub: '#E11D48' },
  { bg: '#FFF4EC', border: '#FFD7BA', text: '#9A3412', sub: '#EA580C' },
  { bg: '#F5F0FF', border: '#DDD6FE', text: '#5B21B6', sub: '#7C3AED' },
];

function hashIndex(text: string, mod: number): number {
  let h = 0;
  for (let i = 0; i < text.length; i++) {
    h = (h * 31 + text.charCodeAt(i)) >>> 0;
  }
  return h % mod;
}

/**
 * 将任意 HH:mm 起止时间映射到超级课程表的节次区间 (1~12)
 */
function mapTimeToPeriodRange(
  startTime: string,
  endTime: string,
  slots: PeriodTimeSlot[]
): { startPeriod: number; endPeriod: number } {
  const sMin = timeToMinutes(startTime);
  const eMin = timeToMinutes(endTime);

  let startPeriod = 1;
  let bestStartDiff = Infinity;
  let endPeriod = 1;
  let bestEndDiff = Infinity;

  for (const slot of slots) {
    const ss = timeToMinutes(slot.startTime);
    const se = timeToMinutes(slot.endTime);
    const diffS = Math.abs(sMin - ss);
    if (diffS < bestStartDiff) {
      bestStartDiff = diffS;
      startPeriod = slot.period;
    }
    const diffE = Math.abs(eMin - se);
    if (diffE < bestEndDiff) {
      bestEndDiff = diffE;
      endPeriod = slot.period;
    }
  }

  // 如果开始时间刚好落在某节中间，优先包含该节
  for (const slot of slots) {
    const ss = timeToMinutes(slot.startTime);
    const se = timeToMinutes(slot.endTime);
    if (sMin >= ss && sMin < se) {
      startPeriod = slot.period;
      break;
    }
  }
  for (let i = slots.length - 1; i >= 0; i--) {
    const slot = slots[i];
    const ss = timeToMinutes(slot.startTime);
    const se = timeToMinutes(slot.endTime);
    if (eMin > ss && eMin <= se + 10) {
      endPeriod = slot.period;
      break;
    }
  }

  if (endPeriod < startPeriod) endPeriod = startPeriod;
  return { startPeriod, endPeriod };
}

/**
 * 计算第 p 节（1~12）在整周超级课程表网格中的 Y 像素偏移（包含午休与傍晚分隔条）
 */
function getPeriodTopPx(period: number): number {
  const idx = Math.max(0, period - 1);
  let top = idx * PERIOD_ROW_HEIGHT;
  if (period >= 5) top += BREAK_ROW_HEIGHT;
  if (period >= 9) top += BREAK_ROW_HEIGHT;
  return top;
}

function getPeriodSpanHeightPx(startPeriod: number, endPeriod: number): number {
  const top = getPeriodTopPx(startPeriod);
  const bottom = getPeriodTopPx(endPeriod) + PERIOD_ROW_HEIGHT;
  return Math.max(PERIOD_ROW_HEIGHT - 4, bottom - top - 4);
}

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
    updatePeriodTimes,
    addAppointment,
    respondAppointment,
    deleteAppointment,
    showToast,
  } = useApp();

  const today = getTodayISO();
  const [selectedDate, setSelectedDate] = useState(today);
  const [weekAnchor, setWeekAnchor] = useState<Date>(() => new Date());
  const [viewMode, setViewMode] = useState<'timetable' | 'daily'>('timetable');
  const [ownerFilter, setOwnerFilter] = useState<'both' | 'me' | 'partner'>('both');

  // 实时数字时钟（每 15 秒更新一次，高亮当前上课节次与时间红线）
  const [nowClock, setNowClock] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNowClock(new Date()), 15000);
    return () => window.clearInterval(timer);
  }, []);

  const periodSlots = useMemo<PeriodTimeSlot[]>(
    () =>
      config.periodTimes && config.periodTimes.length === 12
        ? config.periodTimes
        : DEFAULT_PERIOD_TIMES,
    [config.periodTimes]
  );

  const nowTimeStr = `${pad2(nowClock.getHours())}:${pad2(nowClock.getMinutes())}`;
  const nowMinutes = nowClock.getHours() * 60 + nowClock.getMinutes();

  const currentPeriodInfo = useMemo(() => {
    for (const slot of periodSlots) {
      const s = timeToMinutes(slot.startTime);
      const e = timeToMinutes(slot.endTime);
      if (nowMinutes >= s && nowMinutes <= e) {
        return { activePeriod: slot.period, label: `当前第 ${slot.period} 节 (${slot.startTime}-${slot.endTime})` };
      }
      if (nowMinutes < s) {
        return { activePeriod: null, label: `下节第 ${slot.period} 节 ${slot.startTime} 开始` };
      }
    }
    return { activePeriod: null, label: '今日课程时段已结束' };
  }, [periodSlots, nowMinutes]);

  // 录入我自己的课程抽屉
  const [scheduleSheetOpen, setScheduleSheetOpen] = useState(false);
  const [schType, setSchType] = useState<'recurring' | 'temporary'>('recurring');
  const [schTitle, setSchTitle] = useState('');
  const [schLocation, setSchLocation] = useState('');
  const [schDayOfWeek, setSchDayOfWeek] = useState<number>(getDayOfWeek1to7(new Date()));
  const [schSpecificDate, setSchSpecificDate] = useState<string>(today);
  const [schStart, setSchStart] = useState(periodSlots[0]?.startTime || '08:00');
  const [schEnd, setSchEnd] = useState(periodSlots[1]?.endTime || '09:40');

  // 查看单门课程详情抽屉
  const [inspectItem, setInspectItem] = useState<ScheduleItem | null>(null);

  // 自定义作息数字时间抽屉
  const [periodModalOpen, setPeriodModalOpen] = useState(false);
  const [editingPeriods, setEditingPeriods] = useState<PeriodTimeSlot[]>(periodSlots);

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
  const weekMonthLabel = `${weekDates[0].getMonth() + 1}月`;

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

  // 整周每天的课程列表（按当前视角过滤）
  const weekDayCourses = useMemo(() => {
    return weekDates.map((d) => {
      const iso = formatDateISO(d);
      const mine =
        ownerFilter === 'partner' ? [] : getItemsForDate(schedules, iso, currentRole);
      const theirs =
        ownerFilter === 'me' ? [] : getItemsForDate(schedules, iso, partnerRole);
      return {
        iso,
        date: d,
        mine,
        theirs,
        all: [...mine, ...theirs],
      };
    });
  }, [weekDates, schedules, currentRole, partnerRole, ownerFilter]);

  // 基于当前作息动态生成的快捷双节预设
  const dynamicClassPresets = useMemo(() => {
    const pairs = [
      { label: '第1-2节', s: 0, e: 1 },
      { label: '第3-4节', s: 2, e: 3 },
      { label: '第5-6节', s: 4, e: 5 },
      { label: '第7-8节', s: 6, e: 7 },
      { label: '第9-10节', s: 8, e: 9 },
      { label: '第11-12节', s: 10, e: 11 },
    ];
    return pairs.map((p) => ({
      label: p.label,
      startTime: periodSlots[p.s]?.startTime || '08:00',
      endTime: periodSlots[p.e]?.endTime || '09:40',
    }));
  }, [periodSlots]);

  const sortedAppointments = useMemo(() => {
    const order = { confirmed: 0, pending: 1, reschedule: 2 };
    return [...appointments].sort((a, b) => {
      if (order[a.status] !== order[b.status]) return order[a.status] - order[b.status];
      return a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime);
    });
  }, [appointments]);

  const totalDailyHeight = (END_HOUR - START_HOUR) * HOUR_HEIGHT;
  const totalTimetableHeight = 12 * PERIOD_ROW_HEIGHT + 2 * BREAK_ROW_HEIGHT;

  const toTop = (t: string) =>
    Math.max(0, ((timeToMinutes(t) - START_HOUR * 60) / 60) * HOUR_HEIGHT);
  const toHeight = (s: string, e: string) =>
    Math.max(22, ((timeToMinutes(e) - timeToMinutes(s)) / 60) * HOUR_HEIGHT);

  const openNewAppointment = (start = '17:30', end = '19:30') => {
    setAptDate(selectedDate);
    setAptStart(start);
    setAptEnd(end);
    setAptLocation('');
    setAptActivity('');
    setAptNote('');
    setAptSheetOpen(true);
  };

  const openNewSchedule = (dayDate?: Date, startPeriodIdx?: number) => {
    const targetDate = dayDate || parseDateISO(selectedDate);
    setSchDayOfWeek(getDayOfWeek1to7(targetDate));
    setSchSpecificDate(formatDateISO(targetDate));
    if (typeof startPeriodIdx === 'number') {
      const sSlot = periodSlots[startPeriodIdx] || periodSlots[0];
      const eSlot = periodSlots[Math.min(11, startPeriodIdx + 1)] || sSlot;
      setSchStart(sSlot.startTime);
      setSchEnd(eSlot.endTime);
    }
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

  const handleSavePeriods = async (e: React.FormEvent) => {
    e.preventDefault();
    await updatePeriodTimes(editingPeriods);
    setPeriodModalOpen(false);
  };

  const meProfile = config.profiles[currentRole];
  const ptProfile = config.profiles[partnerRole];
  const meBlue = meProfile.themeColor === '#5A9BD5' || meProfile.themeColor === '#7CA5C8';
  const ptBlue = ptProfile.themeColor === '#5A9BD5' || ptProfile.themeColor === '#7CA5C8';

  const getCourseTheme = (item: ScheduleItem) => {
    const isBlue = item.owner === currentRole ? meBlue : ptBlue;
    const palette = isBlue ? COURSE_PALETTE_BLUE : COURSE_PALETTE_PINK;
    return palette[hashIndex(item.title, palette.length)];
  };

  const nowLineTopPx =
    nowMinutes >= START_HOUR * 60 && nowMinutes <= END_HOUR * 60
      ? ((nowMinutes - START_HOUR * 60) / 60) * HOUR_HEIGHT
      : null;

  return (
    <div className="px-3.5 pt-3 pb-28 space-y-4">
      {/* 1. 超级课程表风格：带精确数字时间的整周课程表 + 单日双人空闲对比 */}
      <section className="apple-card rounded-[26px] p-3.5 space-y-3">
        {/* 顶部实时数字时钟 + 视图切换 */}
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-[20px] font-bold tracking-tight text-[#1C1C1E] tabular-nums leading-none">
                {nowTimeStr}
              </span>
              <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-full bg-[#FFF1F0] text-[#FF5E62] truncate">
                {currentPeriodInfo.activePeriod
                  ? `第${currentPeriodInfo.activePeriod}节上课中`
                  : '超级课程表'}
              </span>
            </div>
            <p className="text-[11px] text-[#8E8E93] mt-1 truncate tabular-nums">
              {currentPeriodInfo.label}
            </p>
          </div>

          <div className="inline-flex bg-[#F2F2F7] rounded-full p-0.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                hapticLight();
                setViewMode('timetable');
              }}
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 transition-colors ${
                viewMode === 'timetable' ? 'bg-white text-[#1C1C1E] shadow-xs' : 'text-[#8E8E93]'
              }`}
            >
              <LayoutGrid className="w-3 h-3" />
              周课表
            </button>
            <button
              type="button"
              onClick={() => {
                hapticLight();
                setViewMode('daily');
              }}
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 transition-colors ${
                viewMode === 'daily' ? 'bg-white text-[#1C1C1E] shadow-xs' : 'text-[#8E8E93]'
              }`}
            >
              <Columns2 className="w-3 h-3" />
              日空闲
            </button>
          </div>
        </div>

        {/* 工具栏：周切换、视角切换、作息时间设置、录课 */}
        <div className="flex items-center justify-between gap-1.5 flex-wrap">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setWeekAnchor((d) => addDays(d, -7))}
              aria-label="上一周"
              className="w-7 h-7 rounded-full bg-[#F2F2F7] flex items-center justify-center text-[#3A3A3C] active:scale-90 transition-transform"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setWeekAnchor(new Date());
                setSelectedDate(today);
              }}
              className="px-2.5 py-1 rounded-full bg-[#F2F2F7] text-[11px] font-semibold text-[#1C1C1E] active:scale-95 transition-transform"
            >
              回本周
            </button>
            <button
              type="button"
              onClick={() => setWeekAnchor((d) => addDays(d, 7))}
              aria-label="下一周"
              className="w-7 h-7 rounded-full bg-[#F2F2F7] flex items-center justify-center text-[#3A3A3C] active:scale-90 transition-transform"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setEditingPeriods(periodSlots.map((s) => ({ ...s })));
                setPeriodModalOpen(true);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#EEF6FF] text-[#007AFF] text-[11px] font-semibold active:scale-95 transition-transform"
            >
              <SlidersHorizontal className="w-3 h-3" />
              作息时间
            </button>
            <button
              type="button"
              onClick={() => openNewSchedule()}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#1C1C1E] text-white text-[11px] font-semibold active:scale-95 transition-transform"
            >
              <Plus className="w-3 h-3" />
              录课
            </button>
          </div>
        </div>

        {/* 双人 / 单人课表筛选胶囊（周课表模式） */}
        {viewMode === 'timetable' && (
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <div className="inline-flex bg-[#F2F2F7] rounded-xl p-0.5">
              {[
                { key: 'both', label: '双人同屏' },
                { key: 'me', label: `只看我` },
                { key: 'partner', label: `只看${ptProfile.nickname.slice(0, 3)}` },
              ].map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setOwnerFilter(opt.key as typeof ownerFilter)}
                  className={`px-2.5 py-1 rounded-lg font-medium transition-colors ${
                    ownerFilter === opt.key
                      ? 'bg-white text-[#1C1C1E] shadow-2xs'
                      : 'text-[#8E8E93]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2 text-[10.5px] text-[#636366]">
              <span className="inline-flex items-center gap-1">
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: meProfile.themeColor }}
                />
                我
              </span>
              <span className="inline-flex items-center gap-1">
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: ptProfile.themeColor }}
                />
                {ptProfile.nickname.slice(0, 3)}
              </span>
            </div>
          </div>
        )}

        {/* 共同空闲汇总胶囊（针对当前选中日期） */}
        {freeSlots.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            <span className="text-[10.5px] font-semibold text-[#1D7A34] shrink-0">
              {formatShortDate(selectedDate)}共闲：
            </span>
            {freeSlots.map((slot) => (
              <button
                key={`${slot.startTime}-${slot.endTime}`}
                type="button"
                onClick={() => openNewAppointment(slot.startTime, slot.endTime)}
                className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#EDFBF0] border border-[#C5F0CF] text-[10.5px] text-[#1D7A34] font-semibold tabular-nums active:scale-95 transition-transform"
              >
                <Clock className="w-3 h-3" />
                {slot.startTime}-{slot.endTime}
                <span className="opacity-70">({formatDuration(slot.durationMinutes)})</span>
              </button>
            ))}
          </div>
        )}

        {/* ==================== 模式 A：超级课程表经典整周数字时间网格 ==================== */}
        {viewMode === 'timetable' ? (
          <div className="rounded-2xl border border-black/[0.06] bg-[#FAFBFD] overflow-hidden">
            {/* 超级课程表表头：左上月份 + 周一~周日数字日期 */}
            <div className="grid grid-cols-[48px_repeat(7,minmax(0,1fr))] bg-white border-b border-black/[0.06]">
              <div className="py-2 flex flex-col items-center justify-center border-r border-black/[0.05]">
                <span className="text-[12px] font-bold text-[#1C1C1E] tabular-nums">
                  {weekMonthLabel}
                </span>
                <span className="text-[8.5px] text-[#8E8E93]">节/时间</span>
              </div>

              {weekDates.map((d) => {
                const iso = formatDateISO(d);
                const isToday = iso === today;
                const isSelected = iso === selectedDate;
                return (
                  <button
                    key={iso}
                    type="button"
                    onClick={() => setSelectedDate(iso)}
                    className={`py-1.5 flex flex-col items-center justify-center transition-colors ${
                      isToday
                        ? 'bg-[#FF5E62] text-white'
                        : isSelected
                        ? 'bg-[#FFF1F0] text-[#FF5E62]'
                        : 'text-[#3A3A3C]'
                    }`}
                  >
                    <span className="text-[10px] font-medium leading-tight">
                      {getWeekdayLabel(getDayOfWeek1to7(d)).replace('周', '')}
                    </span>
                    <span
                      className={`text-[10.5px] font-bold tabular-nums leading-tight mt-0.5 ${
                        isToday ? 'text-white' : 'text-[#8E8E93]'
                      }`}
                    >
                      {d.getMonth() + 1}/{d.getDate()}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* 网格主体：左侧 1~12 节数字时间栏 + 右侧 7 列课程区域 */}
            <div
              className="grid grid-cols-[48px_repeat(7,minmax(0,1fr))] relative"
              style={{ height: totalTimetableHeight }}
            >
              {/* 左侧节次与数字时间列（核心：参考超级课程表三行等宽数字） */}
              <div className="relative bg-white/90 border-r border-black/[0.06]">
                {periodSlots.map((slot) => {
                  const top = getPeriodTopPx(slot.period);
                  const isNowSlot = currentPeriodInfo.activePeriod === slot.period;
                  return (
                    <div
                      key={slot.period}
                      style={{ top, height: PERIOD_ROW_HEIGHT }}
                      className={`absolute inset-x-0 px-0.5 flex flex-col items-center justify-center border-b border-black/[0.04] tabular-nums transition-colors ${
                        isNowSlot ? 'bg-[#FFF1F0]' : ''
                      }`}
                    >
                      <span
                        className={`text-[12px] font-bold leading-none ${
                          isNowSlot ? 'text-[#FF5E62]' : 'text-[#1C1C1E]'
                        }`}
                      >
                        {slot.period}
                      </span>
                      <span
                        className={`text-[9px] font-semibold leading-tight mt-1 ${
                          isNowSlot ? 'text-[#FF5E62]' : 'text-[#636366]'
                        }`}
                      >
                        {slot.startTime}
                      </span>
                      <span className="text-[8.5px] leading-tight text-[#AEAEB2]">
                        {slot.endTime}
                      </span>
                    </div>
                  );
                })}

                {/* 午休与傍晚分隔标签 */}
                <div
                  style={{ top: 4 * PERIOD_ROW_HEIGHT, height: BREAK_ROW_HEIGHT }}
                  className="absolute inset-x-0 bg-[#F2F2F7]/90 flex items-center justify-center text-[8.5px] font-semibold text-[#8E8E93] border-b border-black/[0.05]"
                >
                  午休
                </div>
                <div
                  style={{
                    top: 8 * PERIOD_ROW_HEIGHT + BREAK_ROW_HEIGHT,
                    height: BREAK_ROW_HEIGHT,
                  }}
                  className="absolute inset-x-0 bg-[#F2F2F7]/90 flex items-center justify-center text-[8.5px] font-semibold text-[#8E8E93] border-b border-black/[0.05]"
                >
                  晚间
                </div>
              </div>

              {/* 7 天课程列 */}
              {weekDayCourses.map((dayCol) => {
                const isTodayCol = dayCol.iso === today;
                return (
                  <div
                    key={dayCol.iso}
                    className={`relative border-r border-black/[0.04] last:border-r-0 ${
                      isTodayCol ? 'bg-[#FFF9F8]/70' : ''
                    }`}
                  >
                    {/* 12 节可点击空白背景格子（点空白节次格快捷录课） */}
                    {periodSlots.map((slot, idx) => (
                      <button
                        key={slot.period}
                        type="button"
                        onClick={() => openNewSchedule(dayCol.date, idx)}
                        aria-label={`添加 ${dayCol.iso} 第${slot.period}节课程`}
                        style={{ top: getPeriodTopPx(slot.period), height: PERIOD_ROW_HEIGHT }}
                        className="absolute inset-x-0 border-b border-dashed border-black/[0.045] hover:bg-[#007AFF]/[0.05] transition-colors"
                      />
                    ))}

                    {/* 午休 & 晚间横条 */}
                    <div
                      style={{ top: 4 * PERIOD_ROW_HEIGHT, height: BREAK_ROW_HEIGHT }}
                      className="pointer-events-none absolute inset-x-0 bg-[#F2F2F7]/65 border-b border-black/[0.04]"
                    />
                    <div
                      style={{
                        top: 8 * PERIOD_ROW_HEIGHT + BREAK_ROW_HEIGHT,
                        height: BREAK_ROW_HEIGHT,
                      }}
                      className="pointer-events-none absolute inset-x-0 bg-[#F2F2F7]/65 border-b border-black/[0.04]"
                    />

                    {/* 课程卡片 */}
                    {dayCol.all.map((item) => {
                      const range = mapTimeToPeriodRange(
                        item.startTime,
                        item.endTime,
                        periodSlots
                      );
                      const top = getPeriodTopPx(range.startPeriod) + 2;
                      const height = getPeriodSpanHeightPx(range.startPeriod, range.endPeriod);
                      const theme = getCourseTheme(item);

                      // 检查双人同屏时是否与另一方的课在同一时间段重叠
                      const hasOverlap =
                        ownerFilter === 'both' &&
                        dayCol.all.some(
                          (other) =>
                            other.id !== item.id &&
                            other.owner !== item.owner &&
                            timeToMinutes(other.startTime) < timeToMinutes(item.endTime) &&
                            timeToMinutes(other.endTime) > timeToMinutes(item.startTime)
                        );
                      const isMine = item.owner === currentRole;
                      const horizontalClass = hasOverlap
                        ? isMine
                          ? 'left-[1px] right-[50%]'
                          : 'left-[50%] right-[1px]'
                        : 'left-[2px] right-[2px]';

                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            hapticLight();
                            setInspectItem(item);
                          }}
                          style={{
                            top,
                            height,
                            backgroundColor: theme.bg,
                            borderColor: theme.border,
                          }}
                          className={`absolute ${horizontalClass} z-10 rounded-[10px] border px-1 py-1 text-left overflow-hidden flex flex-col justify-between shadow-[0_2px_6px_rgba(0,0,0,0.04)] active:scale-[0.97] transition-transform`}
                        >
                          <div className="min-w-0">
                            <div
                              style={{ color: theme.text }}
                              className="text-[10px] font-bold leading-[1.2] line-clamp-3 break-all"
                            >
                              {item.title}
                            </div>
                            {item.location && !hasOverlap && (
                              <div
                                style={{ color: theme.sub }}
                                className="text-[8.5px] leading-tight mt-0.5 line-clamp-2 break-all"
                              >
                                @{item.location}
                              </div>
                            )}
                          </div>

                          <div className="space-y-0.5">
                            <div
                              style={{ color: theme.sub }}
                              className="text-[8px] font-semibold tabular-nums leading-none truncate"
                            >
                              {item.startTime}
                            </div>
                            {ownerFilter === 'both' && (
                              <span
                                style={{
                                  backgroundColor: isMine
                                    ? meProfile.themeColor
                                    : ptProfile.themeColor,
                                }}
                                className="inline-block px-1 py-[1px] rounded text-[7.5px] font-semibold text-white leading-none"
                              >
                                {isMine ? '我' : ptProfile.nickname.slice(0, 2)}
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                );
              })}

              {/* 午休与傍晚跨越 7 列的提示数字文字 */}
              <div
                style={{ top: 4 * PERIOD_ROW_HEIGHT, height: BREAK_ROW_HEIGHT }}
                className="pointer-events-none absolute left-[48px] right-0 flex items-center justify-center text-[9.5px] text-[#8E8E93] tabular-nums"
              >
                午休时间 {periodSlots[3]?.endTime || '11:40'} - {periodSlots[4]?.startTime || '14:00'}
              </div>
              <div
                style={{
                  top: 8 * PERIOD_ROW_HEIGHT + BREAK_ROW_HEIGHT,
                  height: BREAK_ROW_HEIGHT,
                }}
                className="pointer-events-none absolute left-[48px] right-0 flex items-center justify-center text-[9.5px] text-[#8E8E93] tabular-nums"
              >
                晚餐与傍晚 {periodSlots[7]?.endTime || '17:40'} - {periodSlots[8]?.startTime || '19:00'}
              </div>
            </div>
          </div>
        ) : (
          /* ==================== 模式 B：单日双人空闲数字时间轴 ==================== */
          <div className="space-y-3">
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
                        ? 'bg-[#FF5E62] border-[#FF5E62] text-white shadow-[0_6px_14px_rgba(255,94,98,0.28)]'
                        : isToday
                        ? 'bg-[#FFF1F0] border-[#FFD6D3] text-[#FF5E62]'
                        : 'bg-[#F2F2F7]/70 border-transparent text-[#636366]'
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

            {/* 双列时间轴叠层（升级完整数字时间 HH:00 与当前实时时间红线） */}
            <div className="relative flex pt-1 border-t border-black/[0.06]">
              <div className="w-12 shrink-0 relative" style={{ height: totalDailyHeight }}>
                {Array.from({ length: END_HOUR - START_HOUR + 1 }, (_, idx) => (
                  <div
                    key={idx}
                    style={{ top: idx * HOUR_HEIGHT - 7 }}
                    className="absolute right-1.5 text-[10px] font-medium text-[#8E8E93] tabular-nums"
                  >
                    {pad2(START_HOUR + idx)}:00
                  </div>
                ))}
              </div>

              <div className="flex-1 relative" style={{ height: totalDailyHeight }}>
                {Array.from({ length: END_HOUR - START_HOUR + 1 }, (_, idx) => (
                  <div
                    key={idx}
                    style={{ top: idx * HOUR_HEIGHT }}
                    className="absolute inset-x-0 border-t border-black/[0.06]"
                  />
                ))}

                {/* 当天实时数字时间红线 */}
                {selectedDate === today && nowLineTopPx !== null && (
                  <div
                    style={{ top: nowLineTopPx }}
                    className="pointer-events-none absolute inset-x-0 z-20 flex items-center"
                  >
                    <span className="px-1.5 py-0.5 -ml-1 rounded-full bg-[#FF3B30] text-white text-[9px] font-bold tabular-nums leading-none shadow-xs">
                      {nowTimeStr}
                    </span>
                    <div className="flex-1 h-[1.5px] bg-[#FF3B30]/80" />
                  </div>
                )}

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
                    className="absolute inset-x-0.5 rounded-xl bg-[#EDFBF0]/88 border border-dashed border-[#34C759]/60 flex items-center justify-center hover:bg-[#E1F7E6] transition-colors"
                  >
                    <span className="text-[10px] font-semibold text-[#1D7A34] bg-white/85 px-2.5 py-0.5 rounded-full tabular-nums">
                      共同空闲 {slot.startTime}-{slot.endTime} · 点此预约
                    </span>
                  </button>
                ))}

                {/* 我的日程（左列） */}
                {myItems.map((item) => (
                  <motion.button
                    key={item.id}
                    type="button"
                    onClick={() => setInspectItem(item)}
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    style={{
                      top: toTop(item.startTime) + 1,
                      height: toHeight(item.startTime, item.endTime) - 2,
                      backgroundColor: meBlue ? '#EEF6FF' : '#FFF0F4',
                      borderColor: meBlue ? '#CFE4FA' : '#FFD1DC',
                    }}
                    className="absolute left-0.5 right-[51%] rounded-xl border px-2 py-1.5 overflow-hidden text-left shadow-xs flex flex-col justify-between"
                  >
                    <span
                      className="text-[11px] font-semibold leading-tight line-clamp-2"
                      style={{ color: meBlue ? '#1D4E89' : '#9F1239' }}
                    >
                      {item.title}
                    </span>
                    <div
                      className="text-[9.5px] font-medium tabular-nums truncate"
                      style={{ color: meBlue ? '#4E7BB0' : '#E11D48' }}
                    >
                      {item.startTime}-{item.endTime}
                      {item.location ? ` · ${item.location}` : ''}
                    </div>
                  </motion.button>
                ))}

                {/* 对方的日程（右列） */}
                {partnerItems.map((item) => (
                  <motion.button
                    key={item.id}
                    type="button"
                    onClick={() => setInspectItem(item)}
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    style={{
                      top: toTop(item.startTime) + 1,
                      height: toHeight(item.startTime, item.endTime) - 2,
                      backgroundColor: ptBlue ? '#EEF6FF' : '#FFF0F4',
                      borderColor: ptBlue ? '#CFE4FA' : '#FFD1DC',
                    }}
                    className="absolute left-[51%] right-0.5 rounded-xl border px-2 py-1.5 overflow-hidden text-left shadow-xs flex flex-col justify-between"
                  >
                    <span
                      className="text-[11px] font-semibold leading-tight line-clamp-2"
                      style={{ color: ptBlue ? '#1D4E89' : '#9F1239' }}
                    >
                      {item.title}
                    </span>
                    <div
                      className="text-[9.5px] font-medium tabular-nums truncate"
                      style={{ color: ptBlue ? '#4E7BB0' : '#E11D48' }}
                    >
                      {item.startTime}-{item.endTime}
                      {item.location ? ` · ${item.location}` : ''}
                    </div>
                  </motion.button>
                ))}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* 2. 约会预约单 */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-1.5">
            <CalendarHeart className="w-4 h-4 text-[#FF5E62]" />
            <h2 className="text-[14px] font-semibold text-[#1C1C1E]">约会预约单</h2>
          </div>
          <button
            type="button"
            onClick={() => openNewAppointment()}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#FF5E62] text-white text-[12px] font-semibold shadow-[0_4px_12px_rgba(255,94,98,0.28)] active:scale-95 transition-transform"
          >
            <Plus className="w-3.5 h-3.5" />
            发起约会
          </button>
        </div>

        {sortedAppointments.length === 0 ? (
          <div className="apple-card rounded-2xl p-4 text-center text-[12px] text-[#8E8E93]">
            还没有约会预约，点上方绿色共同空闲时段就能立刻约 TA～
          </div>
        ) : (
          <div className="space-y-2.5">
            {sortedAppointments.map((apt) => {
              const isIncoming = apt.creator !== currentRole;
              const creatorProfile = config.profiles[apt.creator];
              return (
                <div
                  key={apt.id}
                  className={`rounded-[22px] p-3.5 border shadow-[0_6px_20px_rgba(0,0,0,0.03)] ${
                    apt.status === 'confirmed'
                      ? 'bg-[#EDFBF0] border-[#C5F0CF]'
                      : apt.status === 'pending' && isIncoming
                      ? 'bg-[#FFF1F0] border-[#FFD6D3]'
                      : 'bg-white border-black/[0.06]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                            apt.status === 'confirmed'
                              ? 'bg-white/90 text-[#1D7A34]'
                              : apt.status === 'pending'
                              ? 'bg-white/90 text-[#FF5E62]'
                              : 'bg-[#F2F2F7] text-[#8E8E93]'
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
                        <span className="text-[11px] font-medium text-[#636366] tabular-nums">
                          {formatFriendlyDate(apt.date)} {apt.startTime}-{apt.endTime}
                        </span>
                      </div>
                      <h3 className="text-[14px] font-semibold text-[#1C1C1E] mt-1.5">
                        {apt.activity}
                      </h3>
                      <div className="text-[11px] text-[#636366] mt-1 flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-[#8E8E93]" />
                        <span>{apt.location}</span>
                      </div>
                      {apt.note && (
                        <p className="text-[11px] text-[#8E8E93] mt-1 leading-relaxed">
                          备注：{apt.note}
                        </p>
                      )}
                      {apt.status === 'reschedule' && apt.rescheduleNote && (
                        <p className="text-[11px] text-[#FF3B30] mt-1">
                          协商留言：{apt.rescheduleNote}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteAppointment(apt.id)}
                      aria-label="删除预约"
                      className="p-1.5 text-[#AEAEB2] hover:text-[#FF3B30] shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {apt.status === 'pending' && isIncoming && (
                    <div className="grid grid-cols-2 gap-2 mt-3 pt-2.5 border-t border-[#FFD6D3]/70">
                      <button
                        type="button"
                        onClick={() => {
                          setRescheduleId(apt.id);
                          setRescheduleText('');
                        }}
                        className="py-2 rounded-xl bg-white border border-black/[0.06] text-[12px] font-medium text-[#636366] flex items-center justify-center gap-1 active:scale-95 transition-transform"
                      >
                        <RefreshCcw className="w-3.5 h-3.5" />
                        换个时间
                      </button>
                      <button
                        type="button"
                        onClick={() => respondAppointment(apt.id, 'confirmed')}
                        className="py-2 rounded-xl bg-[#FF5E62] text-white text-[12px] font-semibold flex items-center justify-center gap-1 shadow-[0_4px_12px_rgba(255,94,98,0.28)] active:scale-95 transition-transform"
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

      {/* 课程详情查看弹窗 */}
      <SheetModal
        open={Boolean(inspectItem)}
        onClose={() => setInspectItem(null)}
        title={inspectItem?.title || '课程详情'}
        subtitle={
          inspectItem
            ? `${config.profiles[inspectItem.owner]?.nickname || '成员'}的${
                inspectItem.type === 'recurring' ? '每周固定课程' : '临时日程'
              }`
            : undefined
        }
      >
        {inspectItem && (() => {
          const range = mapTimeToPeriodRange(
            inspectItem.startTime,
            inspectItem.endTime,
            periodSlots
          );
          const isMine = inspectItem.owner === currentRole;
          return (
            <div className="space-y-4">
              <div className="apple-card rounded-2xl p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] text-[#8E8E93]">数字上课时间</span>
                  <span className="text-[18px] font-bold text-[#FF5E62] tabular-nums">
                    {inspectItem.startTime} - {inspectItem.endTime}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[13px]">
                  <span className="text-[#8E8E93]">对应节次</span>
                  <span className="font-semibold text-[#1C1C1E]">
                    第 {range.startPeriod}
                    {range.endPeriod > range.startPeriod ? ` - ${range.endPeriod}` : ''} 节
                  </span>
                </div>
                <div className="flex items-center justify-between text-[13px]">
                  <span className="text-[#8E8E93]">上课周期</span>
                  <span className="font-medium text-[#1C1C1E]">
                    {inspectItem.type === 'recurring'
                      ? `每${getWeekdayLabel(inspectItem.dayOfWeek || 1)}`
                      : inspectItem.specificDate || selectedDate}
                  </span>
                </div>
                {inspectItem.location && (
                  <div className="flex items-center justify-between text-[13px]">
                    <span className="text-[#8E8E93]">教室 / 地点</span>
                    <span className="font-medium text-[#1C1C1E]">{inspectItem.location}</span>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    const end = inspectItem.endTime;
                    const endMin = Math.min(22 * 60, timeToMinutes(end) + 90);
                    const aptEndStr = `${pad2(Math.floor(endMin / 60))}:${pad2(endMin % 60)}`;
                    setInspectItem(null);
                    openNewAppointment(end, aptEndStr);
                  }}
                  className="py-3 rounded-2xl bg-[#007AFF] text-white text-[13.5px] font-semibold active:scale-95 transition-transform"
                >
                  下课后约 TA 见面
                </button>

                {isMine ? (
                  <button
                    type="button"
                    onClick={() => {
                      deleteSchedule(inspectItem.id);
                      setInspectItem(null);
                    }}
                    className="py-3 rounded-2xl bg-[#FFF1F0] text-[#FF3B30] text-[13.5px] font-semibold flex items-center justify-center gap-1.5 active:scale-95 transition-transform"
                  >
                    <Trash2 className="w-4 h-4" />
                    删除课程
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setInspectItem(null)}
                    className="py-3 rounded-2xl bg-[#F2F2F7] text-[#3A3A3C] text-[13.5px] font-semibold"
                  >
                    知道了
                  </button>
                )}
              </div>
            </div>
          );
        })()}
      </SheetModal>

      {/* 自定义每节课数字作息时间抽屉 */}
      <SheetModal
        open={periodModalOpen}
        onClose={() => setPeriodModalOpen(false)}
        title="自定义课表作息数字时间"
        subtitle="参考超级课程表，一键套用学校模板或逐节修改起止时间"
      >
        <form onSubmit={handleSavePeriods} className="space-y-4">
          <div className="space-y-2">
            <div className="text-[12px] font-semibold text-[#636366]">常用高校作息一键预设</div>
            <div className="grid grid-cols-1 gap-2">
              {PERIOD_TIME_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setEditingPeriods(preset.slots.map((s) => ({ ...s })))}
                  className="rounded-2xl bg-white border border-black/[0.06] px-3.5 py-2.5 text-left active:scale-[0.98] transition-transform"
                >
                  <div className="text-[13px] font-semibold text-[#1C1C1E]">{preset.label}</div>
                  <div className="text-[11px] text-[#8E8E93] mt-0.5 tabular-nums">
                    {preset.desc}
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-[12px] font-semibold text-[#636366]">逐节数字时间微调（1~12节）</div>
            <div className="space-y-1.5">
              {editingPeriods.map((slot, idx) => (
                <div
                  key={slot.period}
                  className="rounded-xl bg-white border border-black/[0.06] px-3 py-2 flex items-center justify-between gap-2"
                >
                  <span className="text-[12.5px] font-bold text-[#1C1C1E] w-14 shrink-0">
                    第 {slot.period} 节
                  </span>
                  <div className="flex items-center gap-1.5 flex-1">
                    <input
                      type="time"
                      value={slot.startTime}
                      onChange={(e) => {
                        const val = e.target.value;
                        setEditingPeriods((prev) =>
                          prev.map((p, i) => (i === idx ? { ...p, startTime: val } : p))
                        );
                      }}
                      className="flex-1 rounded-lg bg-[#F2F2F7] px-2 py-1 text-[13px] tabular-nums outline-none"
                    />
                    <span className="text-[#8E8E93] text-[12px]">至</span>
                    <input
                      type="time"
                      value={slot.endTime}
                      onChange={(e) => {
                        const val = e.target.value;
                        setEditingPeriods((prev) =>
                          prev.map((p, i) => (i === idx ? { ...p, endTime: val } : p))
                        );
                      }}
                      className="flex-1 rounded-lg bg-[#F2F2F7] px-2 py-1 text-[13px] tabular-nums outline-none"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-3.5 rounded-2xl bg-[#1C1C1E] text-white font-semibold text-[15px]"
          >
            保存并应用数字作息时间
          </button>
        </form>
      </SheetModal>

      {/* 录入我自己的课表 / 忙碌时段抽屉 */}
      <SheetModal
        open={scheduleSheetOpen}
        onClose={() => setScheduleSheetOpen(false)}
        title={`录入 ${meProfile.nickname} 的课表 / 忙碌时段`}
        subtitle="同步给对方后，整周课表与共同空闲时段自动更新"
      >
        <form onSubmit={handleSaveSchedule} className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setSchType('recurring')}
              className={`py-2 rounded-xl border text-[12px] font-semibold ${
                schType === 'recurring'
                  ? 'bg-[#FFF1F0] border-[#FF5E62] text-[#FF5E62]'
                  : 'bg-white border-black/[0.06] text-[#8E8E93]'
              }`}
            >
              每周固定课表
            </button>
            <button
              type="button"
              onClick={() => setSchType('temporary')}
              className={`py-2 rounded-xl border text-[12px] font-semibold ${
                schType === 'temporary'
                  ? 'bg-[#FFF1F0] border-[#FF5E62] text-[#FF5E62]'
                  : 'bg-white border-black/[0.06] text-[#8E8E93]'
              }`}
            >
              某天临时有事
            </button>
          </div>

          <div>
            <label className="block text-[12px] text-[#8E8E93] mb-1">课程 / 事情名称</label>
            <input
              type="text"
              value={schTitle}
              onChange={(e) => setSchTitle(e.target.value)}
              placeholder="例如：高等数学 / 社团开会"
              className="w-full rounded-xl bg-white border border-black/[0.08] px-3.5 py-2.5 text-[15px] outline-none focus:border-[#FF5E62]"
            />
          </div>

          <div>
            <label className="block text-[12px] text-[#8E8E93] mb-1">教室 / 地点（选填）</label>
            <input
              type="text"
              value={schLocation}
              onChange={(e) => setSchLocation(e.target.value)}
              placeholder="例如：二教 305"
              className="w-full rounded-xl bg-white border border-black/[0.08] px-3.5 py-2.5 text-[15px] outline-none focus:border-[#FF5E62]"
            />
          </div>

          {schType === 'recurring' ? (
            <div>
              <label className="block text-[12px] text-[#8E8E93] mb-1.5">每周哪一天</label>
              <div className="grid grid-cols-7 gap-1">
                {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setSchDayOfWeek(d)}
                    className={`py-2 rounded-xl border text-[12px] font-semibold ${
                      schDayOfWeek === d
                        ? 'bg-[#FF5E62] border-[#FF5E62] text-white'
                        : 'bg-white border-black/[0.06] text-[#636366]'
                    }`}
                  >
                    {getWeekdayLabel(d).replace('周', '')}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div>
              <label className="block text-[12px] text-[#8E8E93] mb-1">具体日期</label>
              <input
                type="date"
                value={schSpecificDate}
                onChange={(e) => setSchSpecificDate(e.target.value)}
                className="w-full rounded-xl bg-white border border-black/[0.08] px-3.5 py-2.5 text-[15px] outline-none"
              />
            </div>
          )}

          <div>
            <label className="block text-[12px] text-[#8E8E93] mb-1.5">
              快捷节次预设（附当前数字作息时间）
            </label>
            <div className="flex flex-wrap gap-1.5">
              {dynamicClassPresets.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => {
                    setSchStart(p.startTime);
                    setSchEnd(p.endTime);
                  }}
                  className="px-2.5 py-1.5 rounded-full bg-white border border-black/[0.08] text-[11px] font-medium text-[#3A3A3C] tabular-nums hover:border-[#FF5E62]"
                >
                  {p.label} ({p.startTime}-{p.endTime})
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[12px] text-[#8E8E93] mb-1">开始数字时间</label>
              <input
                type="time"
                value={schStart}
                onChange={(e) => setSchStart(e.target.value)}
                className="w-full rounded-xl bg-white border border-black/[0.08] px-3 py-2.5 tabular-nums outline-none"
              />
            </div>
            <div>
              <label className="block text-[12px] text-[#8E8E93] mb-1">结束数字时间</label>
              <input
                type="time"
                value={schEnd}
                onChange={(e) => setSchEnd(e.target.value)}
                className="w-full rounded-xl bg-white border border-black/[0.08] px-3 py-2.5 tabular-nums outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-3.5 rounded-2xl bg-[#FF5E62] text-white font-semibold text-[15px] shadow-[0_8px_20px_rgba(255,94,98,0.3)]"
          >
            保存我的课程
          </button>
        </form>
      </SheetModal>

      {/* 发起约会预约抽屉 */}
      <SheetModal
        open={aptSheetOpen}
        onClose={() => setAptSheetOpen(false)}
        title="发起约会预约单"
        subtitle={`发给 ${ptProfile.nickname}，确认后置顶同步`}
      >
        <form onSubmit={handleSaveAppointment} className="space-y-3.5">
          <div>
            <label className="block text-[12px] text-[#8E8E93] mb-1">想做的事</label>
            <input
              type="text"
              value={aptActivity}
              onChange={(e) => setAptActivity(e.target.value)}
              placeholder="例如：一起吃晚饭 + 散步吹风"
              className="w-full rounded-xl bg-white border border-black/[0.08] px-3.5 py-2.5 text-[15px] outline-none"
            />
          </div>
          <div>
            <label className="block text-[12px] text-[#8E8E93] mb-1">地点</label>
            <input
              type="text"
              value={aptLocation}
              onChange={(e) => setAptLocation(e.target.value)}
              placeholder="例如：南门拉面店 / 湖边长椅"
              className="w-full rounded-xl bg-white border border-black/[0.08] px-3.5 py-2.5 text-[15px] outline-none"
            />
          </div>
          <div>
            <label className="block text-[12px] text-[#8E8E93] mb-1">约会日期</label>
            <input
              type="date"
              value={aptDate}
              onChange={(e) => setAptDate(e.target.value)}
              className="w-full rounded-xl bg-white border border-black/[0.08] px-3.5 py-2.5 text-[15px] outline-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[12px] text-[#8E8E93] mb-1">开始时间</label>
              <input
                type="time"
                value={aptStart}
                onChange={(e) => setAptStart(e.target.value)}
                className="w-full rounded-xl bg-white border border-black/[0.08] px-3 py-2.5 outline-none"
              />
            </div>
            <div>
              <label className="block text-[12px] text-[#8E8E93] mb-1">结束时间</label>
              <input
                type="time"
                value={aptEnd}
                onChange={(e) => setAptEnd(e.target.value)}
                className="w-full rounded-xl bg-white border border-black/[0.08] px-3 py-2.5 outline-none"
              />
            </div>
          </div>
          <div>
            <label className="block text-[12px] text-[#8E8E93] mb-1">小备注（选填）</label>
            <textarea
              rows={2}
              value={aptNote}
              onChange={(e) => setAptNote(e.target.value)}
              placeholder="比如：我提前十分钟在楼下等你～"
              className="w-full rounded-xl bg-white border border-black/[0.08] px-3.5 py-2.5 text-[14px] outline-none resize-none"
            />
          </div>
          <button
            type="submit"
            className="w-full py-3.5 rounded-2xl bg-[#FF5E62] text-white font-semibold text-[15px] shadow-[0_8px_20px_rgba(255,94,98,0.3)]"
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
            className="w-full rounded-xl bg-white border border-black/[0.08] px-3.5 py-2.5 text-[14px] outline-none resize-none"
          />
          <button
            type="button"
            onClick={() => {
              if (rescheduleId) {
                respondAppointment(rescheduleId, 'reschedule', rescheduleText.trim());
              }
              setRescheduleId(null);
            }}
            className="w-full py-3 rounded-2xl bg-[#FF5E62] text-white font-semibold text-[15px]"
          >
            发送协商留言
          </button>
        </div>
      </SheetModal>
    </div>
  );
};
