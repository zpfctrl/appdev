import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bell,
  BellRing,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Feather,
  HeartHandshake,
  Mail,
  MailOpen,
  MessageCircleHeart,
  Plus,
  ScrollText,
  Sparkles,
  Trash2,
  Volume2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { MOOD_LIST, MOOD_MAP } from '../../data/mockData';
import type { Letter, LetterType, MoodType } from '../../types';
import { formatDateISO, formatShortDate, getTodayISO, pad2 } from '../../utils/date';
import {
  getSystemNotificationPermissionStatus,
  playEnvelopeSound,
  requestNotificationPermission,
  SOUND_TONE_OPTIONS,
} from '../../utils/notification';
import { SheetModal } from '../common/SheetModal';
import { LetterComposeModal, LetterReadModal } from './LetterModal';

const TYPE_LABEL: Record<LetterType, string> = {
  reconcile: '和解小纸条',
  whisper: '悄悄话',
  future: '给未来的信',
};

export const PostOfficePage: React.FC = () => {
  const {
    config,
    currentRole,
    partnerRole,
    moods,
    letters,
    letterDraftPrefill,
    clearLetterDraftPrefill,
    pendingOpenLetterId,
    setPendingOpenLetterId,
    envelopeAlertSettings,
    updateEnvelopeAlertSettings,
    triggerTestLetterAlert,
    saveTodayMood,
    updateSharedSpace,
    showToast,
  } = useApp();

  const today = getTodayISO();
  const existingToday = useMemo(
    () => moods.find((m) => m.date === today && m.author === currentRole),
    [moods, today, currentRole]
  );

  const [selectedMood, setSelectedMood] = useState<MoodType>(existingToday?.mood || 'happy');
  const [moodNote, setMoodNote] = useState(existingToday?.note || '');
  const [showCalendar, setShowCalendar] = useState(false);
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const [pickedCalDate, setPickedCalDate] = useState(today);

  // 我们的和解公约
  const [rulesExpanded, setRulesExpanded] = useState(false);
  const [ruleModalOpen, setRuleModalOpen] = useState(false);
  const [newRuleText, setNewRuleText] = useState('');

  // 写信 / 拆信弹窗状态
  const [composeOpen, setComposeOpen] = useState(false);
  const [composeInitType, setComposeInitType] = useState<LetterType>('whisper');
  const [composeInitMood, setComposeInitMood] = useState<MoodType | undefined>(undefined);
  const [readingLetterId, setReadingLetterId] = useState<string | null>(null);

  // 信封手机弹窗提醒与提示音设置
  const [alertModalOpen, setAlertModalOpen] = useState(false);
  const [permStatus, setPermStatus] = useState<'granted' | 'denied' | 'prompt' | 'unsupported'>(
    'prompt'
  );

  useEffect(() => {
    getSystemNotificationPermissionStatus().then(setPermStatus);
  }, [alertModalOpen]);

  // 点击手机弹窗提醒的「立即拆封」时自动打开对应信封
  useEffect(() => {
    if (!pendingOpenLetterId) return;
    if (letters.some((l) => l.id === pendingOpenLetterId)) {
      setReadingLetterId(pendingOpenLetterId);
    }
    setPendingOpenLetterId(null);
  }, [pendingOpenLetterId, letters, setPendingOpenLetterId]);

  useEffect(() => {
    if (existingToday) {
      setSelectedMood(existingToday.mood);
      setMoodNote(existingToday.note);
    }
  }, [existingToday?.id, currentRole]);

  useEffect(() => {
    if (!letterDraftPrefill) return;
    setComposeInitType(letterDraftPrefill.type || 'whisper');
    setComposeInitMood(letterDraftPrefill.moodTag);
    setComposeOpen(true);
    clearLetterDraftPrefill();
  }, [letterDraftPrefill, clearLetterDraftPrefill]);

  const currentMoodMeta = MOOD_MAP[selectedMood];
  const isNegativeMood = Boolean(currentMoodMeta?.isNegative);

  const unreadLetters = useMemo(
    () => letters.filter((l) => l.to === currentRole && !l.isRead),
    [letters, currentRole]
  );

  const archiveLetters = useMemo(
    () => [...letters].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [letters]
  );

  const readingLetter: Letter | null = useMemo(
    () => letters.find((l) => l.id === readingLetterId) || null,
    [letters, readingLetterId]
  );

  const calendarDays = useMemo(() => {
    const { year, month } = calendarMonth;
    const first = new Date(year, month, 1);
    const startOffset = (first.getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: Array<{ iso: string | null; day: number | null }> = [];
    for (let i = 0; i < startOffset; i++) cells.push({ iso: null, day: null });
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ iso: `${year}-${pad2(month + 1)}-${pad2(d)}`, day: d });
    }
    return cells;
  }, [calendarMonth]);

  const pickedDateMoods = useMemo(
    () => ({
      me: moods.find((m) => m.date === pickedCalDate && m.author === currentRole),
      partner: moods.find((m) => m.date === pickedCalDate && m.author === partnerRole),
    }),
    [moods, pickedCalDate, currentRole, partnerRole]
  );

  const handleOpenCompose = (type: LetterType, mood?: MoodType) => {
    setComposeInitType(type);
    setComposeInitMood(mood);
    setComposeOpen(true);
  };

  const handleAddPeaceRule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRuleText.trim()) {
      showToast('先写下一条和解约定哦');
      return;
    }
    const nextRules = [
      ...(config.peaceRules || []),
      {
        id: `rule-${Date.now()}`,
        content: newRuleText.trim(),
        updatedAt: new Date().toISOString(),
      },
    ];
    updateSharedSpace({ peaceRules: nextRules });
    setNewRuleText('');
    setRuleModalOpen(false);
    setRulesExpanded(true);
  };

  const handleDeleteRule = (id: string) => {
    const nextRules = (config.peaceRules || []).filter((r) => r.id !== id);
    updateSharedSpace({ peaceRules: nextRules });
  };

  const meProfile = config.profiles[currentRole];
  const ptProfile = config.profiles[partnerRole];
  const peaceRules = config.peaceRules || [];
  const activeToneMeta =
    SOUND_TONE_OPTIONS.find((t) => t.key === envelopeAlertSettings.tone) || SOUND_TONE_OPTIONS[0];

  const handleRequestSystemPermission = async () => {
    const res = await requestNotificationPermission();
    setPermStatus(res);
    if (res === 'granted') {
      updateEnvelopeAlertSettings({ systemNotifyEnabled: true });
      showToast('已开启手机系统弹窗通知权限 🔔');
    } else if (res === 'denied') {
      showToast('系统通知权限被拒绝，可在手机系统设置里手动打开通知');
    } else {
      showToast('当前浏览器环境不支持系统通知，App 内火漆弹窗和提示音仍会正常工作');
    }
  };

  return (
    <div className="px-4 pt-3 pb-28 space-y-4">
      {/* 手机弹窗提醒与提示音状态条 */}
      <section className="apple-card rounded-[22px] px-3.5 py-2.5 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setAlertModalOpen(true)}
          className="flex items-center gap-2.5 min-w-0 text-left flex-1"
        >
          <div className="w-9 h-9 rounded-2xl bg-[#FFF1F0] text-[#FF5E62] flex items-center justify-center shrink-0">
            <BellRing className="w-4.5 h-4.5" />
          </div>
          <div className="min-w-0">
            <div className="text-[12.5px] font-semibold text-[#1C1C1E] truncate">
              来信手机弹窗与提示音
            </div>
            <div className="text-[10.5px] text-[#8E8E93] truncate">
              {envelopeAlertSettings.popupEnabled ? '弹窗已开' : '弹窗已关'} ·{' '}
              {envelopeAlertSettings.soundEnabled ? activeToneMeta.label : '静音'}
            </div>
          </div>
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => triggerTestLetterAlert()}
            className="px-2.5 py-1.5 rounded-full bg-[#FFF1F0] text-[#FF5E62] text-[11px] font-semibold inline-flex items-center gap-1 active:scale-95 transition-transform"
          >
            <Volume2 className="w-3 h-3" />
            测试弹窗
          </button>
          <button
            type="button"
            onClick={() => setAlertModalOpen(true)}
            className="px-2.5 py-1.5 rounded-full bg-[#F2F2F7] text-[#3A3A3C] text-[11px] font-medium active:scale-95 transition-transform"
          >
            设置
          </button>
        </div>
      </section>

      {/* 未读火漆信封顶部提醒 */}
      {unreadLetters.length > 0 && (
        <section className="space-y-2">
          {unreadLetters.map((ltr) => (
            <motion.button
              key={ltr.id}
              type="button"
              whileTap={{ scale: 0.98 }}
              onClick={() => setReadingLetterId(ltr.id)}
              className="w-full rounded-[24px] bg-[#FDF1ED] border border-[#F5D4C8] p-4 flex items-center justify-between gap-3 text-left shadow-[0_10px_24px_rgba(232,141,114,0.16)]"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-12 h-12 rounded-full wax-seal flex items-center justify-center text-white shrink-0">
                  <Mail className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] font-medium text-[#C96B51]">
                    新信封 · {config.profiles[ltr.from].nickname} 寄来的{TYPE_LABEL[ltr.type]}
                  </div>
                  <div className="text-[14px] font-semibold text-[#2D2A26] truncate mt-0.5">
                    {ltr.title}
                  </div>
                </div>
              </div>
              <span className="shrink-0 px-3 py-1.5 rounded-full bg-white text-[#C96B51] border border-[#F5D4C8] text-[11px] font-medium">
                拆封
              </span>
            </motion.button>
          ))}
        </section>
      )}

      {/* 每日心情打卡卡片 */}
      <section className="warm-card rounded-[26px] p-4 space-y-3.5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-[15px] font-semibold text-[#2D2A26]">今日心情打卡</h2>
            <p className="text-[11px] text-[#8A8279] mt-0.5">记下此刻的情绪与一句话碎碎念</p>
          </div>
          <button
            type="button"
            onClick={() => setShowCalendar((v) => !v)}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full border text-[11px] font-medium transition-colors ${
              showCalendar
                ? 'bg-[#FDF1ED] border-[#E88D72] text-[#C96B51]'
                : 'bg-[#FAF8F5] border-[#EFEAE2] text-[#6B635B]'
            }`}
          >
            <CalendarDays className="w-3.5 h-3.5" />
            月历
          </button>
        </div>

        {/* 8 种心情图标选择 */}
        <div className="grid grid-cols-4 gap-2">
          {MOOD_LIST.map((m) => {
            const active = selectedMood === m.type;
            return (
              <button
                key={m.type}
                type="button"
                onClick={() => setSelectedMood(m.type)}
                style={active ? { backgroundColor: m.bg, borderColor: m.color } : undefined}
                className={`py-2.5 rounded-2xl border flex flex-col items-center gap-1 transition-all active:scale-95 ${
                  active ? 'shadow-sm scale-[1.02]' : 'bg-[#FAF8F5] border-[#EFEAE2]'
                }`}
              >
                <span className="text-[20px] leading-none">{m.emoji}</span>
                <span
                  className="text-[11px] font-medium"
                  style={{ color: active ? m.color : '#6B635B' }}
                >
                  {m.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* 负面情绪温柔引导写信 + 翻看和解公约 */}
        <AnimatePresence>
          {isNegativeMood && (
            <motion.div
              initial={{ opacity: 0, height: 0, y: -6 }}
              animate={{ opacity: 1, height: 'auto', y: 0 }}
              exit={{ opacity: 0, height: 0, y: -6 }}
              className="overflow-hidden"
            >
              <div className="rounded-2xl bg-[#EFF5FA] border border-[#C6DCEC] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[12px] font-semibold text-[#3B6282] flex items-center gap-1.5">
                      <HeartHandshake className="w-4 h-4 text-[#7CA5C8]" />
                      心里不舒服吗？写封信给 TA 吧
                    </div>
                    <p className="text-[11px] text-[#5F809B] mt-0.5 leading-relaxed">
                      一键带入「{currentMoodMeta.emoji} {currentMoodMeta.label}」慢慢说给{' '}
                      {ptProfile.nickname} 听，写信前也可以先看看我们的和解公约
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setRulesExpanded(true)}
                    className="flex-1 py-2 rounded-xl bg-white border border-[#C6DCEC] text-[#3B6282] text-[11.5px] font-medium"
                  >
                    先看和解公约
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenCompose('reconcile', selectedMood)}
                    className="flex-1 py-2 rounded-xl bg-[#007AFF] text-white text-[11.5px] font-semibold shadow-sm active:scale-95 transition-transform"
                  >
                    发送和解信封
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* 碎碎念输入 */}
        <div className="space-y-2.5">
          <textarea
            rows={2}
            value={moodNote}
            onChange={(e) => setMoodNote(e.target.value)}
            placeholder="写一句今天的碎碎念…"
            className="w-full rounded-2xl bg-[#FAF8F5] border border-[#EFEAE2] px-3.5 py-2.5 text-[14px] outline-none focus:border-[#E88D72] resize-none"
          />
          <button
            type="button"
            onClick={() => saveTodayMood(selectedMood, moodNote)}
            className="w-full py-2.5 rounded-2xl bg-[#2D2A26] text-[#FAF8F5] text-[13px] font-medium active:scale-[0.98] transition-transform"
          >
            {existingToday ? '更新今日心情' : '记下今日心情'}
          </button>
        </div>

        {/* 双人心情月历视图 */}
        <AnimatePresence>
          {showCalendar && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden pt-2 border-t border-[#EFEAE2]"
            >
              <div className="flex items-center justify-between mb-2.5">
                <button
                  type="button"
                  onClick={() =>
                    setCalendarMonth((m) =>
                      m.month === 0
                        ? { year: m.year - 1, month: 11 }
                        : { year: m.year, month: m.month - 1 }
                    )
                  }
                  className="w-7 h-7 rounded-full bg-[#FAF8F5] border border-[#EFEAE2] flex items-center justify-center"
                >
                  <ChevronLeft className="w-4 h-4 text-[#6B635B]" />
                </button>
                <span className="text-[13px] font-semibold text-[#2D2A26]">
                  {calendarMonth.year}年{calendarMonth.month + 1}月 心情分布
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setCalendarMonth((m) =>
                      m.month === 11
                        ? { year: m.year + 1, month: 0 }
                        : { year: m.year, month: m.month + 1 }
                    )
                  }
                  className="w-7 h-7 rounded-full bg-[#FAF8F5] border border-[#EFEAE2] flex items-center justify-center"
                >
                  <ChevronRight className="w-4 h-4 text-[#6B635B]" />
                </button>
              </div>

              <div className="grid grid-cols-7 text-center text-[10px] text-[#B3ABA1] mb-1">
                {['一', '二', '三', '四', '五', '六', '日'].map((w) => (
                  <span key={w}>{w}</span>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1">
                {calendarDays.map((cell, idx) => {
                  if (!cell.iso) return <div key={`empty-${idx}`} />;
                  const meMood = moods.find(
                    (m) => m.date === cell.iso && m.author === currentRole
                  );
                  const ptMood = moods.find(
                    (m) => m.date === cell.iso && m.author === partnerRole
                  );
                  const active = pickedCalDate === cell.iso;
                  return (
                    <button
                      key={cell.iso}
                      type="button"
                      onClick={() => setPickedCalDate(cell.iso!)}
                      className={`py-1.5 rounded-xl flex flex-col items-center gap-1 border transition-colors ${
                        active
                          ? 'bg-[#FDF1ED] border-[#E88D72]'
                          : 'bg-[#FAF8F5]/70 border-transparent'
                      }`}
                    >
                      <span className="text-[11px] text-[#4E4740] tabular-nums">{cell.day}</span>
                      <div className="flex items-center gap-0.5 h-2">
                        {meMood && (
                          <span
                            className="w-1.5 h-1.5 rounded-full"
                            style={{ backgroundColor: MOOD_MAP[meMood.mood].color }}
                          />
                        )}
                        {ptMood && (
                          <span
                            className="w-1.5 h-1.5 rounded-full"
                            style={{ backgroundColor: MOOD_MAP[ptMood.mood].color }}
                          />
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="mt-3 rounded-2xl bg-[#FAF8F5] border border-[#EFEAE2] p-3 space-y-1.5 text-[12px]">
                <div className="text-[11px] text-[#8A8279] font-medium">
                  {formatShortDate(pickedCalDate)} 的心情记录
                </div>
                {pickedDateMoods.me || pickedDateMoods.partner ? (
                  <>
                    {pickedDateMoods.me && (
                      <div className="text-[#4E4740]">
                        <span
                          className="font-medium"
                          style={{ color: meProfile.themeColor }}
                        >
                          {meProfile.nickname}
                        </span>
                        ：{MOOD_MAP[pickedDateMoods.me.mood].emoji}{' '}
                        {pickedDateMoods.me.note || MOOD_MAP[pickedDateMoods.me.mood].label}
                      </div>
                    )}
                    {pickedDateMoods.partner && (
                      <div className="text-[#4E4740]">
                        <span
                          className="font-medium"
                          style={{ color: ptProfile.themeColor }}
                        >
                          {ptProfile.nickname}
                        </span>
                        ：{MOOD_MAP[pickedDateMoods.partner.mood].emoji}{' '}
                        {pickedDateMoods.partner.note ||
                          MOOD_MAP[pickedDateMoods.partner.mood].label}
                      </div>
                    )}
                  </>
                ) : (
                  <div className="text-[#B3ABA1]">这天还没有留下心情记录</div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      {/* 新增：我们的和解公约手账卡片 */}
      <section className="warm-card rounded-[24px] p-4 space-y-3">
        <button
          type="button"
          onClick={() => setRulesExpanded((v) => !v)}
          className="w-full flex items-center justify-between text-left"
        >
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#FDF1ED] border border-[#F5D4C8] flex items-center justify-center">
              <ScrollText className="w-4 h-4 text-[#E88D72]" />
            </div>
            <div>
              <h3 className="text-[14px] font-semibold text-[#2D2A26]">
                我们的和解公约 ({peaceRules.length})
              </h3>
              <p className="text-[10.5px] text-[#8A8279]">
                闹小脾气时不冷战，先翻翻我们一起定下的温柔守则
              </p>
            </div>
          </div>
          {rulesExpanded ? (
            <ChevronUp className="w-4 h-4 text-[#8A8279]" />
          ) : (
            <ChevronDown className="w-4 h-4 text-[#8A8279]" />
          )}
        </button>

        <AnimatePresence>
          {rulesExpanded && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden space-y-2 pt-1 border-t border-[#EFEAE2]/80"
            >
              {peaceRules.map((rule, idx) => (
                <div
                  key={rule.id}
                  className="rounded-2xl bg-[#FAF8F5] border border-[#EFEAE2] px-3 py-2.5 flex items-start justify-between gap-2"
                >
                  <div className="flex items-start gap-2 min-w-0">
                    <span className="w-5 h-5 rounded-full bg-[#FDF1ED] border border-[#F5D4C8] text-[#C96B51] text-[10px] font-semibold flex items-center justify-center shrink-0 mt-0.5">
                      {idx + 1}
                    </span>
                    <p className="text-[12.5px] text-[#4E4740] leading-relaxed">{rule.content}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteRule(rule.id)}
                    aria-label="删除条款"
                    className="p-1 text-[#C5BCB2] hover:text-[#B86A60] shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() => setRuleModalOpen(true)}
                className="w-full py-2 rounded-xl bg-white border border-dashed border-[#DFD5C8] text-[12px] text-[#E88D72] font-medium flex items-center justify-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                添一条新的和解约定
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      {/* 常驻发送信封入口 */}
      <button
        type="button"
        onClick={() => handleOpenCompose('whisper')}
        className="w-full py-3.5 rounded-[22px] bg-[#FF5E62] text-white font-semibold text-[15px] shadow-[0_10px_24px_rgba(255,94,98,0.28)] flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
      >
        <Feather className="w-4 h-4" />
        给 {ptProfile.nickname} 发送信封
      </button>

      {/* 双人信封档案 */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-1.5">
            <MessageCircleHeart className="w-4 h-4 text-[#FF5E62]" />
            <h2 className="text-[14px] font-semibold text-[#1C1C1E]">
              双人信封档案 ({archiveLetters.length})
            </h2>
          </div>
          <span className="text-[11px] text-[#8E8E93]">每封信都能回信留档</span>
        </div>

        {archiveLetters.length === 0 ? (
          <div className="apple-card rounded-2xl p-5 text-center text-[12px] text-[#8E8E93]">
            还没有信封记录，给 TA 发送你们的第一枚火漆信封吧 💌
          </div>
        ) : (
          <div className="space-y-2.5">
            {archiveLetters.map((ltr) => {
              const isUnreadForMe = ltr.to === currentRole && !ltr.isRead;
              const fromProfile = config.profiles[ltr.from];
              const toProfile = config.profiles[ltr.to];
              return (
                <button
                  key={ltr.id}
                  type="button"
                  onClick={() => setReadingLetterId(ltr.id)}
                  className="w-full warm-card rounded-[22px] p-4 text-left flex items-start gap-3 active:scale-[0.99] transition-transform"
                >
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                      isUnreadForMe
                        ? 'wax-seal text-white'
                        : 'bg-[#FAF8F5] border border-[#EFEAE2] text-[#8A8279]'
                    }`}
                  >
                    {isUnreadForMe ? (
                      <Mail className="w-4 h-4" />
                    ) : (
                      <MailOpen className="w-4 h-4" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-[#FAF8F5] border border-[#EFEAE2] text-[#6B635B]">
                        {TYPE_LABEL[ltr.type]}
                      </span>
                      <span className="text-[10px] text-[#B3ABA1]">
                        {formatDateISO(new Date(ltr.createdAt))}
                      </span>
                    </div>
                    <div className="text-[14px] font-semibold text-[#2D2A26] mt-1.5 truncate">
                      {ltr.title}
                    </div>
                    <div className="text-[11px] text-[#8A8279] mt-1 flex items-center justify-between">
                      <span>
                        {fromProfile.nickname} → {toProfile.nickname}
                      </span>
                      <span>
                        {isUnreadForMe
                          ? '待拆封'
                          : ltr.replies.length > 0
                          ? `${ltr.replies.length} 封回信`
                          : '已阅'}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      <LetterComposeModal
        open={composeOpen}
        onClose={() => setComposeOpen(false)}
        initialType={composeInitType}
        initialMood={composeInitMood}
      />

      <AnimatePresence>
        {readingLetter && (
          <LetterReadModal
            letter={readingLetter}
            onClose={() => setReadingLetterId(null)}
          />
        )}
      </AnimatePresence>

      {/* 新增和解公约条款抽屉 */}
      <SheetModal
        open={ruleModalOpen}
        onClose={() => setRuleModalOpen(false)}
        title="添一条我们的和解公约"
        subtitle="双方共同遵守的小守则，同步展示在两台手机的信封页里"
      >
        <form onSubmit={handleAddPeaceRule} className="space-y-3.5">
          <textarea
            rows={3}
            value={newRuleText}
            onChange={(e) => setNewRuleText(e.target.value)}
            placeholder="例如：吵架后谁先买奶茶递给对方，就立刻宣布和好～"
            className="w-full rounded-2xl bg-white border border-[#EFEAE2] px-3.5 py-2.5 text-[14px] outline-none focus:border-[#E88D72] resize-none"
          />
          <button
            type="submit"
            className="w-full py-3 rounded-2xl bg-[#E88D72] text-white font-medium text-[15px]"
          >
            写进和解公约
          </button>
        </form>
      </SheetModal>

      {/* 信封手机弹窗提醒与提示音设置抽屉 */}
      <SheetModal
        open={alertModalOpen}
        onClose={() => setAlertModalOpen(false)}
        title="信封手机弹窗提醒与提示音"
        subtitle="收到 TA 寄来的新信封或回信时，第一时间弹出提醒并响起提示音"
      >
        <div className="space-y-3.5">
          {/* 手机系统通知权限卡 */}
          <div className="apple-card rounded-2xl p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[13px] font-semibold text-[#1C1C1E] flex items-center gap-1.5">
                  <Bell className="w-4 h-4 text-[#007AFF]" />
                  手机系统顶部弹窗通知
                </div>
                <div className="text-[11px] text-[#8E8E93] mt-0.5">
                  {permStatus === 'granted'
                    ? '已授权系统通知栏横幅提醒'
                    : permStatus === 'denied'
                    ? '未授权（可在手机应用通知设置中打开）'
                    : '授权后可在手机系统顶部弹出横幅提醒'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (permStatus !== 'granted' && !envelopeAlertSettings.systemNotifyEnabled) {
                    handleRequestSystemPermission();
                  } else {
                    updateEnvelopeAlertSettings({
                      systemNotifyEnabled: !envelopeAlertSettings.systemNotifyEnabled,
                    });
                  }
                }}
                className={`w-11 h-6 rounded-full transition-colors p-0.5 shrink-0 ${
                  envelopeAlertSettings.systemNotifyEnabled ? 'bg-[#34C759]' : 'bg-[#D1D1D6]'
                }`}
              >
                <div
                  className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
                    envelopeAlertSettings.systemNotifyEnabled ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {permStatus !== 'granted' && (
              <button
                type="button"
                onClick={handleRequestSystemPermission}
                className="w-full py-2 rounded-xl bg-[#EEF6FF] text-[#007AFF] text-[12px] font-semibold active:scale-[0.98] transition-transform"
              >
                一键请求开启手机通知权限
              </button>
            )}
          </div>

          {/* App 内火漆来信弹窗开关 */}
          <div className="apple-card rounded-2xl p-3.5 flex items-center justify-between gap-2">
            <div>
              <div className="text-[13px] font-semibold text-[#1C1C1E]">App 内火漆信封弹窗</div>
              <div className="text-[11px] text-[#8E8E93] mt-0.5">
                无论在哪个页面收到信封，顶部立即滑出火漆拆信卡片
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                updateEnvelopeAlertSettings({
                  popupEnabled: !envelopeAlertSettings.popupEnabled,
                })
              }
              className={`w-11 h-6 rounded-full transition-colors p-0.5 shrink-0 ${
                envelopeAlertSettings.popupEnabled ? 'bg-[#34C759]' : 'bg-[#D1D1D6]'
              }`}
            >
              <div
                className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
                  envelopeAlertSettings.popupEnabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* 来信提示音开关与 3 款音色试听 */}
          <div className="apple-card rounded-2xl p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Volume2 className="w-4 h-4 text-[#FF5E62]" />
                <div>
                  <div className="text-[13px] font-semibold text-[#1C1C1E]">来信专属提示音</div>
                  <div className="text-[11px] text-[#8E8E93]">点击下方音色即可立即试听</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  updateEnvelopeAlertSettings({
                    soundEnabled: !envelopeAlertSettings.soundEnabled,
                  })
                }
                className={`w-11 h-6 rounded-full transition-colors p-0.5 shrink-0 ${
                  envelopeAlertSettings.soundEnabled ? 'bg-[#34C759]' : 'bg-[#D1D1D6]'
                }`}
              >
                <div
                  className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
                    envelopeAlertSettings.soundEnabled ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2">
              {SOUND_TONE_OPTIONS.map((opt) => {
                const active = envelopeAlertSettings.tone === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => {
                      updateEnvelopeAlertSettings({ tone: opt.key, soundEnabled: true });
                      playEnvelopeSound(opt.key);
                    }}
                    className={`rounded-xl px-3 py-2.5 border text-left flex items-center justify-between transition-all active:scale-[0.98] ${
                      active
                        ? 'bg-[#FFF1F0] border-[#FF5E62]'
                        : 'bg-[#F2F2F7]/65 border-transparent'
                    }`}
                  >
                    <div>
                      <div
                        className={`text-[12.5px] font-semibold ${
                          active ? 'text-[#FF5E62]' : 'text-[#1C1C1E]'
                        }`}
                      >
                        {opt.label}
                      </div>
                      <div className="text-[10.5px] text-[#8E8E93]">{opt.desc}</div>
                    </div>
                    <span className="text-[11px] font-medium text-[#FF5E62] inline-flex items-center gap-1">
                      <Volume2 className="w-3.5 h-3.5" />
                      试听
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 立即模拟测试来信弹窗与提示音 */}
          <button
            type="button"
            onClick={() => {
              setAlertModalOpen(false);
              triggerTestLetterAlert();
            }}
            className="w-full py-3.5 rounded-2xl bg-[#FF5E62] text-white font-semibold text-[14.5px] shadow-[0_8px_22px_rgba(255,94,98,0.3)] flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
          >
            <Sparkles className="w-4 h-4" />
            立即测试手机弹窗与提示音
          </button>
        </div>
      </SheetModal>
    </div>
  );
};
