import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CalendarHeart,
  ChevronRight,
  Clock,
  Copy,
  Dices,
  Heart,
  MapPin,
  RefreshCw,
  Sparkles,
  TrainFront,
  UtensilsCrossed,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { MOOD_MAP, STATUS_PRESETS } from '../../data/mockData';
import type { FoodItem } from '../../types';
import {
  computeFreeSlots,
  formatDuration,
  formatFriendlyDate,
  formatTimeAgo,
  getAnniversaryInfo,
  getDaysTogether,
  getItemsForDate,
  getTodayISO,
  parseDateISO,
} from '../../utils/date';
import { hapticLight, hapticMedium } from '../../utils/haptics';
import { Avatar } from '../common/Avatar';
import { SheetModal } from '../common/SheetModal';

const POKE_ACTIONS = [
  '轻轻拍了拍你的肩膀',
  '隔空摸了摸你的头',
  '偷偷塞给你一颗草莓糖',
  '给你送了一个暖暖的抱抱',
  '戳了戳你的脸颊',
];

export const HomePage: React.FC = () => {
  const {
    config,
    currentRole,
    partnerRole,
    isCloudActive,
    partnerOnline,
    moods,
    schedules,
    appointments,
    anniversaries,
    foods,
    unreadLetterCount,
    updateMyStatus,
    updateSharedSpace,
    pokePartner,
    setActiveTab,
    openAppointmentModal,
    showToast,
  } = useApp();

  const me = config.profiles[currentRole];
  const partner = config.profiles[partnerRole];
  const today = getTodayISO();

  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [customStatus, setCustomStatus] = useState('');
  const [customEmoji, setCustomEmoji] = useState('✨');

  // 下次见面倒计时编辑抽屉
  const [meetModalOpen, setMeetModalOpen] = useState(false);
  const [meetDateInput, setMeetDateInput] = useState(config.nextMeetDate || '');
  const [meetNoteInput, setMeetNoteInput] = useState(config.nextMeetNote || '');

  // 拍一拍 / 摸摸头动效状态
  const [pokeAnimKey, setPokeAnimKey] = useState(0);
  const [pokeBubble, setPokeBubble] = useState<string | null>(null);

  // 今天吃啥快捷抽签
  const [pickedFood, setPickedFood] = useState<FoodItem | null>(foods[0] || null);
  const [rolling, setRolling] = useState(false);

  const daysTogether = useMemo(() => getDaysTogether(config.startDate), [config.startDate]);

  const nextMeetInfo = useMemo(() => {
    if (!config.nextMeetDate) return null;
    const target = parseDateISO(config.nextMeetDate);
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const diff = Math.round((target.getTime() - todayStart.getTime()) / 86400000);
    return { diff, date: config.nextMeetDate, note: config.nextMeetNote };
  }, [config.nextMeetDate, config.nextMeetNote]);

  const nearestCountdown = useMemo(() => {
    const countdowns = anniversaries
      .filter((a) => a.countType === 'countdown')
      .map((a) => ({ item: a, info: getAnniversaryInfo(a) }))
      .sort((a, b) => a.info.days - b.info.days);
    return countdowns[0] || null;
  }, [anniversaries]);

  const myTodayMood = useMemo(
    () => moods.find((m) => m.date === today && m.author === currentRole),
    [moods, today, currentRole]
  );
  const partnerTodayMood = useMemo(
    () => moods.find((m) => m.date === today && m.author === partnerRole),
    [moods, today, partnerRole]
  );

  const todayFreeSlots = useMemo(() => {
    const myItems = getItemsForDate(schedules, today, currentRole);
    const ptItems = getItemsForDate(schedules, today, partnerRole);
    return computeFreeSlots(myItems, ptItems, '08:00', '22:00', 45);
  }, [schedules, today, currentRole, partnerRole]);

  const confirmedUpcoming = useMemo(
    () =>
      appointments
        .filter((a) => a.status === 'confirmed' && a.date >= today)
        .sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime))[0],
    [appointments, today]
  );

  const pendingForMe = useMemo(
    () => appointments.filter((a) => a.status === 'pending' && a.creator !== currentRole),
    [appointments, currentRole]
  );

  const handlePoke = () => {
    const action = POKE_ACTIONS[Math.floor(Math.random() * POKE_ACTIONS.length)];
    pokePartner(action);
    setPokeAnimKey((k) => k + 1);
    setPokeBubble(`你${action.replace('你', partner.nickname)}`);
    window.setTimeout(() => setPokeBubble(null), 1900);
  };

  const handleQuickRoll = () => {
    if (foods.length === 0 || rolling) return;
    hapticMedium();
    setRolling(true);
    let ticks = 0;
    const timer = window.setInterval(() => {
      const candidate = foods[Math.floor(Math.random() * foods.length)];
      setPickedFood(candidate);
      ticks += 1;
      if (ticks >= 7) {
        window.clearInterval(timer);
        setRolling(false);
        hapticLight();
      }
    }, 85);
  };

  const handleSaveNextMeet = (e: React.FormEvent) => {
    e.preventDefault();
    updateSharedSpace({
      nextMeetDate: meetDateInput || undefined,
      nextMeetNote: meetNoteInput.trim() || undefined,
    });
    setMeetModalOpen(false);
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(config.secretCode);
      showToast('已复制恋爱暗号，快发给 TA 在手机上输入吧');
    } catch {
      showToast(`你们的暗号是：${config.secretCode}`);
    }
  };

  const meIsBlue = me.themeColor === '#7CA5C8';
  const partnerIsBlue = partner.themeColor === '#7CA5C8';

  return (
    <div className="px-4 pt-3 pb-28 space-y-4">
      {/* 若云端模式且对象尚未输入暗号配对，显示温馨邀请条 */}
      {isCloudActive && !partner.bound && (
        <div className="rounded-[22px] bg-[#EFF5FA] border border-[#D7E6F4] p-3.5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[12.5px] font-semibold text-[#3B6282]">
              等待另一半牵手加入小窝
            </div>
            <p className="text-[11px] text-[#5F809B] mt-0.5 leading-relaxed">
              让 TA 在 iPhone 打开应用并输入暗号「
              <span className="font-mono font-semibold">{config.secretCode}</span>
              」即可实时同步
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopyCode}
            className="shrink-0 px-3 py-1.5 rounded-full bg-white border border-[#C6DCEC] text-[#3B6282] text-[11px] font-medium inline-flex items-center gap-1"
          >
            <Copy className="w-3 h-3" />
            复制暗号
          </button>
        </div>
      )}

      {/* 顶部纪念日与双人互动主卡 */}
      <section className="warm-card rounded-[28px] p-5 relative overflow-hidden">
        <div className="pointer-events-none absolute -top-10 -right-10 w-36 h-36 rounded-full bg-[#E88D72]/10 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-10 -left-10 w-36 h-36 rounded-full bg-[#7CA5C8]/10 blur-2xl" />

        {/* 纪念日数字区 */}
        <div className="text-center mb-4 relative z-10">
          <div className="inline-flex items-center gap-1.5 text-[11px] text-[#8A8279] bg-[#FAF8F5] border border-[#EFEAE2] px-3 py-1 rounded-full">
            <Heart className="w-3 h-3 text-[#E88D72] fill-[#E88D72]" />
            <span>我们在一起</span>
          </div>
          <div className="mt-2 flex items-baseline justify-center gap-1.5">
            <span className="text-[13px] text-[#8A8279]">第</span>
            <span className="text-[44px] font-semibold tracking-tight leading-none text-[#2D2A26] tabular-nums">
              {daysTogether}
            </span>
            <span className="text-[14px] text-[#8A8279]">天</span>
          </div>

          {/* 下次见面倒计时胶囊 + 最近纪念日胶囊 */}
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => {
                setMeetDateInput(config.nextMeetDate || today);
                setMeetNoteInput(config.nextMeetNote || '');
                setMeetModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 text-[11.5px] text-[#3F6B46] bg-[#EFF6F1] border border-[#CEE3D2] px-3 py-1 rounded-full active:scale-95 transition-transform"
            >
              <TrainFront className="w-3.5 h-3.5 text-[#5C8964]" />
              {nextMeetInfo ? (
                <span>
                  {nextMeetInfo.diff > 0
                    ? `下次见面还有 ${nextMeetInfo.diff} 天`
                    : nextMeetInfo.diff === 0
                    ? '今天就能见面啦 🎉'
                    : '定下新的见面日期'}
                  {nextMeetInfo.note && nextMeetInfo.diff >= 0
                    ? ` · ${nextMeetInfo.note.slice(0, 10)}${nextMeetInfo.note.length > 10 ? '…' : ''}`
                    : ''}
                </span>
              ) : (
                <span>定下我们下次见面的日子</span>
              )}
            </button>

            {nearestCountdown && (
              <button
                type="button"
                onClick={() => setActiveTab('list')}
                className="inline-flex items-center gap-1 text-[11.5px] text-[#C96B51] bg-[#FDF1ED] border border-[#F5D4C8] px-3 py-1 rounded-full active:scale-95 transition-transform"
              >
                <span>{nearestCountdown.item.icon}</span>
                <span>
                  {nearestCountdown.item.title}
                  {nearestCountdown.info.isToday
                    ? ' 就是今天'
                    : ` · ${nearestCountdown.info.days}天`}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* 双人头像相对 + 心动连线 + 状态切换 + 摸摸头 & 在线小绿点 */}
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 relative z-10 pt-1">
          {/* 我 */}
          <div className="flex flex-col items-center">
            <Avatar
              value={me.avatar}
              size={62}
              ringColor={me.themeColor}
              bgColor={meIsBlue ? '#EFF5FA' : '#FCF1F2'}
            />
            <span className="text-[13px] font-medium text-[#2D2A26] mt-2">
              {me.nickname}
              <span className="text-[10px] text-[#B3ABA1] ml-1">我</span>
            </span>
            <button
              type="button"
              onClick={() => setStatusModalOpen(true)}
              className="mt-1.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FAF8F5] border border-[#EFEAE2] text-[11px] text-[#5D554D] hover:border-[#E88D72] active:scale-95 transition-all"
            >
              <span>{me.status.emoji}</span>
              <span>{me.status.label}</span>
            </button>
          </div>

          {/* 中间心跳连线 */}
          <div className="flex flex-col items-center px-1">
            <motion.div
              animate={{ scale: [1, 1.15, 1] }}
              transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
              className="w-8 h-8 rounded-full bg-[#FDF1ED] border border-[#F5D4C8] flex items-center justify-center"
            >
              <Heart className="w-4 h-4 text-[#E88D72] fill-[#E88D72]" />
            </motion.div>
            <div className="w-12 h-[1px] border-t border-dashed border-[#DFD5C8] mt-1.5" />
          </div>

          {/* 伴侣（点击触发拍一拍/摸摸头 + 实时在线绿点） */}
          <div className="flex flex-col items-center relative">
            <AnimatePresence>
              {pokeBubble && (
                <motion.div
                  key={pokeAnimKey}
                  initial={{ opacity: 0, y: 10, scale: 0.85 }}
                  animate={{ opacity: 1, y: -12, scale: 1 }}
                  exit={{ opacity: 0, y: -26, scale: 0.9 }}
                  transition={{ duration: 0.45 }}
                  className="pointer-events-none absolute -top-9 z-20 whitespace-nowrap bg-[#2D2A26] text-white text-[11px] px-2.5 py-1 rounded-full shadow-md"
                >
                  {pokeBubble}
                </motion.div>
              )}
            </AnimatePresence>

            <motion.button
              type="button"
              onClick={handlePoke}
              key={pokeAnimKey}
              initial={false}
              animate={
                pokeAnimKey > 0
                  ? { scale: [1, 0.88, 1.12, 0.97, 1], rotate: [0, -6, 6, -3, 0] }
                  : {}
              }
              transition={{ duration: 0.45 }}
              whileTap={{ scale: 0.92 }}
              className="relative group focus:outline-none"
              title={`点一下${partner.nickname}，隔空拍一拍`}
            >
              <Avatar
                value={partner.avatar}
                size={62}
                ringColor={partner.themeColor}
                bgColor={partnerIsBlue ? '#EFF5FA' : '#FCF1F2'}
              />
              {partnerOnline ? (
                <span
                  title="对方正打开小窝在线中"
                  className="absolute right-0 bottom-0 w-4 h-4 rounded-full bg-[#5C9A67] ring-2 ring-white flex items-center justify-center"
                >
                  <span className="w-4 h-4 rounded-full bg-[#68A873] animate-ping opacity-60" />
                </span>
              ) : (
                <span className="absolute -right-1 -bottom-0.5 w-5 h-5 rounded-full bg-white border border-[#EFEAE2] flex items-center justify-center text-[10px] shadow-sm">
                  👋
                </span>
              )}
            </motion.button>

            <span className="text-[13px] font-medium text-[#2D2A26] mt-2">
              {partner.nickname}
            </span>
            <div className="mt-1.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FAF8F5] border border-[#EFEAE2] text-[11px] text-[#5D554D]">
              <span>{partner.status.emoji}</span>
              <span>{partner.status.label}</span>
            </div>
          </div>
        </div>

        {/* 互动记录小提示 */}
        <div className="mt-4 pt-3 border-t border-[#EFEAE2]/80 flex items-center justify-between text-[11px] text-[#8A8279]">
          <span className="truncate">
            {config.lastPoke
              ? `${config.profiles[config.lastPoke.from].nickname}${config.lastPoke.actionText} · ${formatTimeAgo(
                  config.lastPoke.timestamp
                )}`
              : '轻点对方头像，隔空触发对方手机拍一拍震动'}
          </span>
          <span className="text-[#E88D72] shrink-0 ml-2">
            {partnerOnline ? '🟢 TA 在线' : '轻点头像互动'}
          </span>
        </div>
      </section>

      {/* 未读信件温柔提醒条 */}
      {unreadLetterCount > 0 && (
        <motion.button
          type="button"
          whileTap={{ scale: 0.98 }}
          onClick={() => setActiveTab('envelope')}
          className="w-full rounded-[22px] bg-[#FDF1ED] border border-[#F5D4C8] px-4 py-3 flex items-center justify-between text-left shadow-[0_6px_18px_rgba(232,141,114,0.12)]"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-full wax-seal flex items-center justify-center text-white text-[14px] shrink-0">
              💌
            </div>
            <div className="min-w-0">
              <div className="text-[13px] font-semibold text-[#7A3F32]">
                邮局收到 {unreadLetterCount} 封未拆封的信
              </div>
              <div className="text-[11px] text-[#A97568] truncate">
                点击前往邮局，轻触火漆印展开阅读
              </div>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-[#C96B51] shrink-0" />
        </motion.button>
      )}

      {/* 今日心情气泡双栏 */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-[14px] font-semibold text-[#2D2A26]">今日心情气泡</h2>
          <button
            type="button"
            onClick={() => setActiveTab('envelope')}
            className="text-[12px] text-[#8A8279] flex items-center gap-0.5 hover:text-[#E88D72]"
          >
            去邮局打卡
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {[
            { profile: me, record: myTodayMood, label: '我' },
            { profile: partner, record: partnerTodayMood, label: partner.nickname },
          ].map(({ profile, record, label }) => {
            const isBlue = profile.themeColor === '#7CA5C8';
            const meta = record ? MOOD_MAP[record.mood] : null;
            return (
              <button
                key={profile.role}
                type="button"
                onClick={() => setActiveTab('envelope')}
                className="warm-card rounded-[22px] p-3.5 text-left flex flex-col gap-2 active:scale-[0.98] transition-transform"
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${
                      isBlue
                        ? 'bg-[#EFF5FA] text-[#567FA2]'
                        : 'bg-[#FCF1F2] text-[#BD6D71]'
                    }`}
                  >
                    {label}
                  </span>
                  <span className="text-[18px] leading-none">{meta ? meta.emoji : '🫧'}</span>
                </div>
                <p className="text-[12px] text-[#4E4740] leading-relaxed line-clamp-2 min-h-[38px]">
                  {record
                    ? record.note || `今天感觉「${meta?.label}」`
                    : '今天还没写碎碎念，点此打卡～'}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* 今日共同空闲 & 约会预约速览 */}
      <section className="warm-card rounded-[24px] p-4 space-y-3.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-xl bg-[#EFF6F1] border border-[#CEE3D2] flex items-center justify-center">
              <CalendarHeart className="w-4 h-4 text-[#5C8964]" />
            </div>
            <h2 className="text-[14px] font-semibold text-[#2D2A26]">今日空闲与约会</h2>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('schedule')}
            className="text-[12px] text-[#8A8279] flex items-center gap-0.5"
          >
            完整课表
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="rounded-2xl bg-[#EFF6F1] border border-[#CEE3D2] p-3">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[12px] font-medium text-[#46724E] flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              今天双方共同空闲
            </span>
            <span className="text-[10px] text-[#6B9172]">点击即可发起约会</span>
          </div>
          {todayFreeSlots.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {todayFreeSlots.slice(0, 3).map((slot) => (
                <button
                  key={`${slot.startTime}-${slot.endTime}`}
                  type="button"
                  onClick={() =>
                    openAppointmentModal({
                      date: today,
                      startTime: slot.startTime,
                      endTime:
                        slot.durationMinutes > 120
                          ? `${String(Math.min(22, Number(slot.startTime.slice(0, 2)) + 2)).padStart(2, '0')}:${slot.startTime.slice(3)}`
                          : slot.endTime,
                    })
                  }
                  className="px-2.5 py-1.5 rounded-xl bg-white/90 border border-[#CEE3D2] text-[12px] text-[#3F6B46] font-medium shadow-[0_2px_6px_rgba(70,114,78,0.06)] active:scale-95 transition-transform"
                >
                  {slot.startTime}-{slot.endTime}
                  <span className="text-[10px] text-[#7A9E80] ml-1">
                    {formatDuration(slot.durationMinutes)}
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <p className="text-[12px] text-[#6B9172]">今天排得满满的，记得抽空互发消息报备呀</p>
          )}
        </div>

        {pendingForMe.length > 0 ? (
          <button
            type="button"
            onClick={() => setActiveTab('schedule')}
            className="w-full rounded-2xl bg-[#FDF1ED] border border-[#F5D4C8] p-3 text-left flex items-center justify-between gap-2 active:scale-[0.98] transition-transform"
          >
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-[#C96B51]">
                {config.profiles[pendingForMe[0].creator].nickname} 发来一份新约会邀请
              </div>
              <div className="text-[13px] font-semibold text-[#2D2A26] truncate mt-0.5">
                {pendingForMe[0].activity}
              </div>
              <div className="text-[11px] text-[#8A8279] mt-0.5 flex items-center gap-1.5">
                <span>
                  {formatFriendlyDate(pendingForMe[0].date)} {pendingForMe[0].startTime}
                </span>
                <span>·</span>
                <span className="truncate">{pendingForMe[0].location}</span>
              </div>
            </div>
            <span className="shrink-0 px-2.5 py-1 rounded-full bg-[#E88D72] text-white text-[11px] font-medium">
              去赴约
            </span>
          </button>
        ) : confirmedUpcoming ? (
          <div className="rounded-2xl bg-[#FAF8F5] border border-[#EFEAE2] p-3 flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1 text-[10px] font-medium text-[#46724E] bg-[#EFF6F1] px-2 py-0.5 rounded-full">
                <Sparkles className="w-3 h-3" />
                已确认约会
              </div>
              <div className="text-[13px] font-semibold text-[#2D2A26] mt-1.5">
                {confirmedUpcoming.activity}
              </div>
              <div className="text-[11px] text-[#8A8279] mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span>
                  {formatFriendlyDate(confirmedUpcoming.date)} {confirmedUpcoming.startTime}-
                  {confirmedUpcoming.endTime}
                </span>
                <span className="inline-flex items-center gap-0.5">
                  <MapPin className="w-3 h-3" />
                  {confirmedUpcoming.location}
                </span>
              </div>
            </div>
          </div>
        ) : null}
      </section>

      {/* 今天吃啥快捷摇签卡片 */}
      <section className="warm-card rounded-[24px] p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-xl bg-[#FDF1ED] border border-[#F5D4C8] flex items-center justify-center">
              <UtensilsCrossed className="w-4 h-4 text-[#E88D72]" />
            </div>
            <div>
              <h2 className="text-[14px] font-semibold text-[#2D2A26] leading-tight">
                今天吃啥 · 随机摇签
              </h2>
              <p className="text-[10px] text-[#8A8279]">治愈选择困难症</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('list')}
            className="text-[12px] text-[#8A8279] flex items-center gap-0.5"
          >
            摇签筒/转盘
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="rounded-2xl bg-[#FAF8F5] border border-[#EFEAE2] p-3.5 flex items-center justify-between gap-3">
          <motion.div
            key={pickedFood?.id || 'empty'}
            initial={{ opacity: 0.5, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            className="min-w-0"
          >
            <div className="text-[15px] font-semibold text-[#2D2A26] truncate">
              {pickedFood ? pickedFood.name : '快去美食库添加想吃的吧'}
            </div>
            {pickedFood && (
              <div className="text-[11px] text-[#8A8279] mt-1 flex items-center gap-1.5 truncate">
                {pickedFood.place && <span>{pickedFood.place}</span>}
                {pickedFood.tags[0] && (
                  <span className="px-1.5 py-0.5 rounded bg-white border border-[#EFEAE2] text-[10px]">
                    {pickedFood.tags[0]}
                  </span>
                )}
              </div>
            )}
          </motion.div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleQuickRoll}
              className="px-3 py-2 rounded-xl bg-white border border-[#EFEAE2] text-[12px] font-medium text-[#5D554D] flex items-center gap-1 active:scale-95 transition-transform"
            >
              {rolling ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#E88D72]" />
              ) : (
                <Dices className="w-3.5 h-3.5 text-[#E88D72]" />
              )}
              <span>摇一签</span>
            </button>
            {pickedFood && (
              <button
                type="button"
                onClick={() =>
                  openAppointmentModal({
                    date: today,
                    startTime: todayFreeSlots[0]?.startTime || '18:00',
                    endTime: todayFreeSlots[0]?.endTime || '19:30',
                    location: pickedFood.place || '一起决定吧',
                    activity: `一起去吃「${pickedFood.name}」`,
                    note: pickedFood.note,
                  })
                }
                className="px-3 py-2 rounded-xl bg-[#E88D72] text-white text-[12px] font-medium shadow-[0_4px_12px_rgba(232,141,114,0.28)] active:scale-95 transition-transform"
              >
                去约饭
              </button>
            )}
          </div>
        </div>
      </section>

      {/* 切换我的实时状态抽屉 */}
      <SheetModal
        open={statusModalOpen}
        onClose={() => setStatusModalOpen(false)}
        title="切换我的实时状态"
        subtitle="改完立刻同步到对方手机首页"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-4 gap-2.5">
            {STATUS_PRESETS.map((item) => {
              const active = me.status.label === item.label;
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => {
                    updateMyStatus(item.emoji, item.label);
                    setStatusModalOpen(false);
                  }}
                  className={`rounded-2xl py-3 px-2 border flex flex-col items-center gap-1 transition-all active:scale-95 ${
                    active ? 'bg-[#FDF1ED] border-[#E88D72]' : 'bg-white border-[#EFEAE2]'
                  }`}
                >
                  <span className="text-[22px]">{item.emoji}</span>
                  <span className="text-[11px] text-[#4E4740] font-medium">{item.label}</span>
                </button>
              );
            })}
          </div>

          <div className="warm-card rounded-2xl p-3.5 space-y-2.5">
            <div className="text-[12px] text-[#8A8279]">或者写一个专属状态</div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={customEmoji}
                onChange={(e) => setCustomEmoji(e.target.value.slice(0, 2))}
                className="w-12 text-center rounded-xl bg-[#FAF8F5] border border-[#EFEAE2] py-2 outline-none"
                aria-label="状态表情"
              />
              <input
                type="text"
                value={customStatus}
                onChange={(e) => setCustomStatus(e.target.value.slice(0, 10))}
                placeholder="例如：正在路上找你"
                className="flex-1 rounded-xl bg-[#FAF8F5] border border-[#EFEAE2] px-3 py-2 text-[14px] outline-none focus:border-[#E88D72]"
              />
              <button
                type="button"
                onClick={() => {
                  if (!customStatus.trim()) {
                    showToast('先输入状态文字哦');
                    return;
                  }
                  updateMyStatus(customEmoji || '✨', customStatus.trim());
                  setCustomStatus('');
                  setStatusModalOpen(false);
                }}
                className="px-4 py-2 rounded-xl bg-[#E88D72] text-white text-[13px] font-medium shrink-0"
              >
                更新
              </button>
            </div>
          </div>
        </div>
      </SheetModal>

      {/* 设置下次见面倒计时抽屉 */}
      <SheetModal
        open={meetModalOpen}
        onClose={() => setMeetModalOpen(false)}
        title="下次见面倒计时"
        subtitle="定一个期待的日子，双方首页同步倒数"
      >
        <form onSubmit={handleSaveNextMeet} className="space-y-3.5">
          <div>
            <label className="block text-[12px] text-[#8A8279] mb-1">下次见面日期</label>
            <input
              type="date"
              value={meetDateInput}
              onChange={(e) => setMeetDateInput(e.target.value)}
              className="w-full rounded-xl bg-white border border-[#EFEAE2] px-3.5 py-2.5 outline-none focus:border-[#E88D72]"
            />
          </div>
          <div>
            <label className="block text-[12px] text-[#8A8279] mb-1">见面小期待（选填）</label>
            <input
              type="text"
              value={meetNoteInput}
              onChange={(e) => setMeetNoteInput(e.target.value)}
              placeholder="例如：周五晚校门口见 / 一起去吃火锅"
              className="w-full rounded-xl bg-white border border-[#EFEAE2] px-3.5 py-2.5 outline-none focus:border-[#E88D72]"
            />
          </div>
          <div className="flex gap-2">
            {config.nextMeetDate && (
              <button
                type="button"
                onClick={() => {
                  updateSharedSpace({ nextMeetDate: '', nextMeetNote: '' });
                  setMeetModalOpen(false);
                }}
                className="px-4 py-3 rounded-2xl bg-white border border-[#EFEAE2] text-[#8A8279] text-[13px]"
              >
                清除
              </button>
            )}
            <button
              type="submit"
              className="flex-1 py-3 rounded-2xl bg-[#8FB996] text-white font-medium text-[15px] shadow-[0_8px_20px_rgba(143,185,150,0.34)]"
            >
              保存见面约定
            </button>
          </div>
        </form>
      </SheetModal>
    </div>
  );
};
