import type { Anniversary, FreeSlot, RoleId, ScheduleItem } from '../types';

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatDateISO(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function parseDateISO(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDays(date: Date, delta: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + delta);
  return next;
}

export function getTodayISO(): string {
  return formatDateISO(new Date());
}

/** 返回 1(周一) ~ 7(周日) */
export function getDayOfWeek1to7(date: Date): number {
  const d = date.getDay();
  return d === 0 ? 7 : d;
}

export function getWeekdayLabel(dayOfWeek: number): string {
  return ['', '周一', '周二', '周三', '周四', '周五', '周六', '周日'][dayOfWeek] || '';
}

export function formatShortDate(dateStr: string): string {
  const d = parseDateISO(dateStr);
  return `${d.getMonth() + 1}月${d.getDate()}日`;
}

export function formatFriendlyDate(dateStr: string): string {
  const today = getTodayISO();
  const tomorrow = formatDateISO(addDays(new Date(), 1));
  const yesterday = formatDateISO(addDays(new Date(), -1));
  if (dateStr === today) return '今天';
  if (dateStr === tomorrow) return '明天';
  if (dateStr === yesterday) return '昨天';
  const d = parseDateISO(dateStr);
  return `${d.getMonth() + 1}/${d.getDate()} ${getWeekdayLabel(getDayOfWeek1to7(d))}`;
}

export function getWeekDates(anchor: Date = new Date()): Date[] {
  const dow = getDayOfWeek1to7(anchor);
  const monday = addDays(anchor, 1 - dow);
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

export function timeToMinutes(t: string): number {
  const [h, m] = t.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function minutesToTime(m: number): string {
  const clamped = Math.max(0, Math.min(24 * 60, m));
  return `${pad2(Math.floor(clamped / 60))}:${pad2(clamped % 60)}`;
}

export function formatDuration(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h > 0 && m > 0) return `${h}小时${m}分`;
  if (h > 0) return `${h}小时`;
  return `${m}分钟`;
}

export function formatTimeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return '刚刚';
  if (mins < 60) return `${mins}分钟前`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}小时前`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}天前`;
  return formatShortDate(formatDateISO(new Date(iso)));
}

export function formatDateTimeLabel(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}.${pad2(d.getMonth() + 1)}.${pad2(d.getDate())} ${pad2(
    d.getHours()
  )}:${pad2(d.getMinutes())}`;
}

/**
 * 恋爱累计天数（起始日算第 1 天）
 */
export function getDaysTogether(startDate: string): number {
  const start = parseDateISO(startDate);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffMs = today.getTime() - start.getTime();
  const diffDays = Math.floor(diffMs / 86400000);
  return Math.max(1, diffDays + 1);
}

/**
 * 纪念日正数/倒计时计算
 */
export function getAnniversaryInfo(item: Anniversary): {
  days: number;
  label: string;
  isToday: boolean;
  prefix: string;
} {
  const target = parseDateISO(item.date);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  if (item.countType === 'countup') {
    const diff = Math.floor((today.getTime() - target.getTime()) / 86400000);
    if (diff >= 0) {
      return { days: diff + 1, label: `已 ${diff + 1} 天`, prefix: '已经', isToday: diff === 0 };
    }
    return {
      days: Math.abs(diff),
      label: `还有 ${Math.abs(diff)} 天`,
      prefix: '还有',
      isToday: false,
    };
  }

  // 倒计时模式：按月日找最近一次未来公历日期
  let next = new Date(today.getFullYear(), target.getMonth(), target.getDate());
  if (next.getTime() < today.getTime()) {
    next = new Date(today.getFullYear() + 1, target.getMonth(), target.getDate());
  }
  const diff = Math.round((next.getTime() - today.getTime()) / 86400000);
  return {
    days: diff,
    label: diff === 0 ? '就是今天' : `还有 ${diff} 天`,
    prefix: diff === 0 ? '' : '还有',
    isToday: diff === 0,
  };
}

/**
 * 获取某一天某位用户的有效日程列表（合并固定课表 + 当日临时日程）
 */
export function getItemsForDate(
  items: ScheduleItem[],
  dateStr: string,
  owner?: RoleId
): ScheduleItem[] {
  const dow = getDayOfWeek1to7(parseDateISO(dateStr));
  return items
    .filter((item) => {
      if (owner && item.owner !== owner) return false;
      if (item.type === 'recurring') return item.dayOfWeek === dow;
      return item.specificDate === dateStr;
    })
    .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
}

/**
 * 核心算法：合并双方忙碌区间并取补集，返回共同空闲时段
 */
export function computeFreeSlots(
  myItems: ScheduleItem[],
  partnerItems: ScheduleItem[],
  dayStart = '08:00',
  dayEnd = '22:00',
  minDurationMinutes = 45
): FreeSlot[] {
  const startBound = timeToMinutes(dayStart);
  const endBound = timeToMinutes(dayEnd);

  const busy = [...myItems, ...partnerItems]
    .map((item) => ({
      start: Math.max(startBound, timeToMinutes(item.startTime)),
      end: Math.min(endBound, timeToMinutes(item.endTime)),
    }))
    .filter((seg) => seg.end > seg.start)
    .sort((a, b) => a.start - b.start);

  const merged: Array<{ start: number; end: number }> = [];
  for (const seg of busy) {
    if (merged.length === 0 || seg.start > merged[merged.length - 1].end) {
      merged.push({ ...seg });
    } else {
      merged[merged.length - 1].end = Math.max(merged[merged.length - 1].end, seg.end);
    }
  }

  const free: FreeSlot[] = [];
  let cursor = startBound;
  for (const seg of merged) {
    if (seg.start - cursor >= minDurationMinutes) {
      free.push({
        startTime: minutesToTime(cursor),
        endTime: minutesToTime(seg.start),
        durationMinutes: seg.start - cursor,
      });
    }
    cursor = Math.max(cursor, seg.end);
  }
  if (endBound - cursor >= minDurationMinutes) {
    free.push({
      startTime: minutesToTime(cursor),
      endTime: minutesToTime(endBound),
      durationMinutes: endBound - cursor,
    });
  }
  return free;
}
