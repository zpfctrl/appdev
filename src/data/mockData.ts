import type {
  Anniversary,
  Appointment,
  ChatMessage,
  FoodItem,
  Letter,
  MapCheckin,
  MoodMeta,
  MoodRecord,
  MoodType,
  PeaceRule,
  PeriodTimeSlot,
  RoleId,
  ScheduleItem,
  SpaceConfig,
  TodoItem,
} from '../types';
import { addDays, formatDateISO, getDayOfWeek1to7, getTodayISO } from '../utils/date';
import { buildPresetFoodItems, DRINK_SUB_TAGS, FOOD_SUB_TAGS } from './foodCatalog';

export const MOOD_LIST: MoodMeta[] = [
  { type: 'happy', label: '开心', emoji: '😊', color: '#FF6B6B', bg: '#FFF1F0' },
  { type: 'calm', label: '平静', emoji: '🍃', color: '#34C759', bg: '#EDFBF0' },
  { type: 'miss', label: '想你', emoji: '🥰', color: '#FF758F', bg: '#FFF0F4' },
  { type: 'expect', label: '期待', emoji: '✨', color: '#FF9500', bg: '#FFF7E8' },
  { type: 'tired', label: '疲惫', emoji: '😮‍💨', color: '#8E8E93', bg: '#F2F2F7' },
  {
    type: 'wronged',
    label: '委屈',
    emoji: '🥺',
    color: '#007AFF',
    bg: '#EEF6FF',
    isNegative: true,
  },
  {
    type: 'angry',
    label: '生气',
    emoji: '😤',
    color: '#FF3B30',
    bg: '#FFEFEE',
    isNegative: true,
  },
  {
    type: 'sad',
    label: '难过',
    emoji: '🌧️',
    color: '#5856D6',
    bg: '#F2F1FF',
    isNegative: true,
  },
];

export const MOOD_MAP: Record<MoodType, MoodMeta> = MOOD_LIST.reduce(
  (acc, item) => ({ ...acc, [item.type]: item }),
  {} as Record<MoodType, MoodMeta>
);

export const STATUS_PRESETS = [
  { emoji: '📚', label: '上课中' },
  { emoji: '🐟', label: '摸鱼中' },
  { emoji: '🍜', label: '饿了' },
  { emoji: '💭', label: '想你了' },
  { emoji: '😴', label: '睡觉了' },
  { emoji: '☕', label: '自习中' },
  { emoji: '🏃', label: '运动中' },
  { emoji: '🎧', label: '听歌中' },
];

export const AVATAR_PRESETS = ['🧸', '🌻', '🐱', '🐰', '🦊', '🐻', '🍑', '☁️', '🌙', '🍓'];

export const FOOD_TAGS = [...FOOD_SUB_TAGS, ...DRINK_SUB_TAGS];

export const DEFAULT_PERIOD_TIMES: PeriodTimeSlot[] = [
  { period: 1, startTime: '08:00', endTime: '08:45' },
  { period: 2, startTime: '08:55', endTime: '09:40' },
  { period: 3, startTime: '10:00', endTime: '10:45' },
  { period: 4, startTime: '10:55', endTime: '11:40' },
  { period: 5, startTime: '14:00', endTime: '14:45' },
  { period: 6, startTime: '14:55', endTime: '15:40' },
  { period: 7, startTime: '16:00', endTime: '16:45' },
  { period: 8, startTime: '16:55', endTime: '17:40' },
  { period: 9, startTime: '19:00', endTime: '19:45' },
  { period: 10, startTime: '19:55', endTime: '20:40' },
  { period: 11, startTime: '20:50', endTime: '21:35' },
  { period: 12, startTime: '21:40', endTime: '22:25' },
];

export const PERIOD_TIME_PRESETS: Array<{
  id: string;
  label: string;
  desc: string;
  slots: PeriodTimeSlot[];
}> = [
  {
    id: 'std-800',
    label: '08:00 标准作息',
    desc: '早八 08:00 · 下午 14:00 · 晚课 19:00',
    slots: DEFAULT_PERIOD_TIMES,
  },
  {
    id: 'std-830',
    label: '08:30 推迟早八',
    desc: '早八 08:30 · 下午 14:00 · 晚课 19:00',
    slots: [
      { period: 1, startTime: '08:30', endTime: '09:15' },
      { period: 2, startTime: '09:20', endTime: '10:05' },
      { period: 3, startTime: '10:25', endTime: '11:10' },
      { period: 4, startTime: '11:15', endTime: '12:00' },
      { period: 5, startTime: '14:00', endTime: '14:45' },
      { period: 6, startTime: '14:50', endTime: '15:35' },
      { period: 7, startTime: '15:55', endTime: '16:40' },
      { period: 8, startTime: '16:45', endTime: '17:30' },
      { period: 9, startTime: '19:00', endTime: '19:45' },
      { period: 10, startTime: '19:50', endTime: '20:35' },
      { period: 11, startTime: '20:45', endTime: '21:30' },
      { period: 12, startTime: '21:35', endTime: '22:20' },
    ],
  },
  {
    id: 'summer-1430',
    label: '14:30 夏季作息',
    desc: '早八 08:00 · 下午 14:30 · 晚课 19:30',
    slots: [
      { period: 1, startTime: '08:00', endTime: '08:45' },
      { period: 2, startTime: '08:55', endTime: '09:40' },
      { period: 3, startTime: '10:00', endTime: '10:45' },
      { period: 4, startTime: '10:55', endTime: '11:40' },
      { period: 5, startTime: '14:30', endTime: '15:15' },
      { period: 6, startTime: '15:25', endTime: '16:10' },
      { period: 7, startTime: '16:30', endTime: '17:15' },
      { period: 8, startTime: '17:25', endTime: '18:10' },
      { period: 9, startTime: '19:30', endTime: '20:15' },
      { period: 10, startTime: '20:25', endTime: '21:10' },
      { period: 11, startTime: '21:20', endTime: '22:05' },
      { period: 12, startTime: '22:10', endTime: '22:55' },
    ],
  },
];

export const CLASS_PRESETS = [
  { label: '第1-2节', startTime: '08:00', endTime: '09:40' },
  { label: '第3-4节', startTime: '10:00', endTime: '11:40' },
  { label: '第5-6节', startTime: '14:00', endTime: '15:40' },
  { label: '第7-8节', startTime: '16:00', endTime: '17:40' },
  { label: '第9-10节', startTime: '19:00', endTime: '20:40' },
  { label: '第11-12节', startTime: '20:50', endTime: '22:25' },
];

export const DEFAULT_PEACE_RULES: PeaceRule[] = [
  {
    id: 'rule-1',
    content: '再生气也不隔夜冷战，当面说不出口就发一封和解小信封。',
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'rule-2',
    content: '吵架不翻旧账、不说伤人的气话，先抱一下或者发个表情再慢慢讲。',
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'rule-3',
    content: '只要有一方主动递出小台阶，另一方一定要顺着台阶下来。',
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'rule-4',
    content: '忙得顾不上回消息前先报备一声，不让对方一个人胡思乱想。',
    updatedAt: new Date().toISOString(),
  },
];

function makeIllustrationDataUrl(
  bg1: string,
  bg2: string,
  title: string,
  emoji: string
): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="360" viewBox="0 0 600 360">
    <defs>
      <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${bg1}" />
        <stop offset="100%" stop-color="${bg2}" />
      </linearGradient>
    </defs>
    <rect width="600" height="360" fill="url(#g)" />
    <circle cx="490" cy="70" r="85" fill="#ffffff" fill-opacity="0.32" />
    <circle cx="110" cy="300" r="110" fill="#ffffff" fill-opacity="0.24" />
    <text x="300" y="168" font-size="76" text-anchor="middle" dominant-baseline="middle">${emoji}</text>
    <text x="300" y="250" font-family="-apple-system, PingFang SC, sans-serif" font-size="24" fill="#3A3A3C" text-anchor="middle" opacity="0.88">${title}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function createCleanStarterFoods(slot: RoleId): FoodItem[] {
  return buildPresetFoodItems(slot);
}

export function createInitialConfig(): SpaceConfig {
  const start = addDays(new Date(), -328);
  const nextMeet = addDays(new Date(), 4);
  return {
    spaceName: '拾光小窝',
    secretCode: '5201314',
    startDate: formatDateISO(start),
    nextMeetDate: formatDateISO(nextMeet),
    nextMeetNote: '周五晚校门口见，一起去吃热汤拉面',
    profiles: {
      a: {
        role: 'a',
        nickname: '阿泽',
        avatar: '🧸',
        themeColor: '#5A9BD5',
        bound: true,
        status: {
          emoji: '☕',
          label: '自习中',
          updatedAt: new Date(Date.now() - 18 * 60000).toISOString(),
        },
      },
      b: {
        role: 'b',
        nickname: '小葵',
        avatar: '🌻',
        themeColor: '#FF758F',
        bound: true,
        status: {
          emoji: '💭',
          label: '想你了',
          updatedAt: new Date(Date.now() - 7 * 60000).toISOString(),
        },
      },
    },
    lastPoke: {
      from: 'b',
      to: 'a',
      actionText: '隔空摸了摸你的头',
      timestamp: new Date(Date.now() - 25 * 60000).toISOString(),
    },
    peaceRules: DEFAULT_PEACE_RULES,
    dailyAnswers: {},
  };
}

export function createInitialChats(): ChatMessage[] {
  return [
    {
      id: 'chat-welcome-1',
      sender: 'b',
      type: 'text',
      content: '欢迎来到只属于我们两个人的私密聊天室 ✨ 可以发消息、照片、视频、语音、定位，还能直接语音/视频通话哦！',
      isRead: true,
      createdAt: new Date(Date.now() - 12 * 60000).toISOString(),
    },
  ];
}

export function createInitialMoods(): MoodRecord[] {
  const now = new Date();
  const today = getTodayISO();
  const d = (offset: number) => formatDateISO(addDays(now, offset));
  return [
    {
      id: 'm-today-b',
      date: today,
      author: 'b',
      mood: 'miss',
      note: '下午没课啦，有点想喝伯牙绝弦，顺便一起逛操场吗？',
      createdAt: new Date(Date.now() - 2 * 3600000).toISOString(),
    },
    {
      id: 'm-today-a',
      date: today,
      author: 'a',
      mood: 'calm',
      note: '在图书馆把小组报告收了个尾，傍晚就来找你。',
      createdAt: new Date(Date.now() - 90 * 60000).toISOString(),
    },
    {
      id: 'm-1',
      date: d(-1),
      author: 'a',
      mood: 'happy',
      note: '一起吃了寿喜烧，汤底很暖胃。',
      createdAt: new Date(Date.now() - 86400000).toISOString(),
    },
    {
      id: 'm-2',
      date: d(-1),
      author: 'b',
      mood: 'happy',
      note: '今天被你夸新围巾好看，开心了一整天。',
      createdAt: new Date(Date.now() - 86000000).toISOString(),
    },
  ];
}

export function createInitialSchedules(): ScheduleItem[] {
  const today = getTodayISO();
  const todayDow = getDayOfWeek1to7(new Date());
  const nextDow = (offset: number) => ((todayDow - 1 + offset) % 7) + 1;

  return [
    {
      id: 's-today-a-1',
      owner: 'a',
      title: '数据结构与算法',
      location: '二教 304',
      type: 'recurring',
      dayOfWeek: todayDow,
      startTime: '08:00',
      endTime: '09:40',
    },
    {
      id: 's-today-a-2',
      owner: 'a',
      title: '小组项目讨论',
      location: '图书馆研讨间',
      type: 'temporary',
      specificDate: today,
      startTime: '14:00',
      endTime: '15:30',
    },
    {
      id: 's-today-b-1',
      owner: 'b',
      title: '传播学导论',
      location: '文科楼 208',
      type: 'recurring',
      dayOfWeek: todayDow,
      startTime: '10:00',
      endTime: '11:40',
    },
    {
      id: 's-today-b-2',
      owner: 'b',
      title: '日语选修课',
      location: '外语楼 105',
      type: 'recurring',
      dayOfWeek: todayDow,
      startTime: '14:00',
      endTime: '15:40',
    },
    {
      id: 's-2',
      owner: 'a',
      title: '操作系统',
      location: '信院 412',
      type: 'recurring',
      dayOfWeek: nextDow(1),
      startTime: '10:00',
      endTime: '11:40',
    },
    {
      id: 's-3',
      owner: 'b',
      title: '视觉设计工作坊',
      location: '艺术楼 B201',
      type: 'recurring',
      dayOfWeek: nextDow(1),
      startTime: '14:00',
      endTime: '16:30',
    },
  ];
}

export function createInitialAppointments(): Appointment[] {
  const today = getTodayISO();
  const tomorrow = formatDateISO(addDays(new Date(), 1));
  return [
    {
      id: 'a-1',
      creator: 'b',
      date: today,
      startTime: '17:30',
      endTime: '19:30',
      location: '南门拐角那家暖灯拉面',
      activity: '下课后一起去吃热汤拉面 + 操场散步',
      note: '听说他们家新出了限定柚子盐拉面！',
      status: 'pending',
      createdAt: new Date(Date.now() - 40 * 60000).toISOString(),
    },
    {
      id: 'a-2',
      creator: 'a',
      date: tomorrow,
      startTime: '19:00',
      endTime: '21:15',
      location: '万象城星幕影院',
      activity: '二刷喜欢的动画电影',
      note: '爆米花我要焦糖味的～',
      status: 'confirmed',
      createdAt: new Date(Date.now() - 5 * 3600000).toISOString(),
    },
  ];
}

export function createInitialLetters(): Letter[] {
  return [
    {
      id: 'l-unread',
      from: 'b',
      to: 'a',
      type: 'whisper',
      moodTag: 'miss',
      title: '偷偷藏在信封里的一张小纸条',
      content:
        '今天路过奶茶店门口，闻到烤栗子的味道，突然就特别想你。\n\n今晚风不大的话，要不要一起去操场散步，听我跟你讲一个超好玩的小八卦？\n\n谢谢你每次都会认真听我碎碎念，有你在身边觉得很安心。',
      isRead: false,
      createdAt: new Date(Date.now() - 55 * 60000).toISOString(),
      replies: [],
    },
  ];
}

export function createInitialFoods(): FoodItem[] {
  return createCleanStarterFoods('a');
}

export function createInitialAnniversaries(): Anniversary[] {
  const now = new Date();
  const start = addDays(now, -328);
  const firstYear = new Date(start.getFullYear() + 1, start.getMonth(), start.getDate());
  const firstMeet = addDays(start, -42);

  return [
    {
      id: 'ann-1',
      title: '我们在一起一周年',
      date: formatDateISO(firstYear),
      calendarType: 'solar',
      countType: 'countdown',
      icon: '💞',
    },
    {
      id: 'ann-2',
      title: 'TA 的生日',
      date: formatDateISO(addDays(now, 19)),
      calendarType: 'lunar',
      lunarNote: '农历八月十五（可随时修改）',
      countType: 'countdown',
      icon: '🎂',
    },
    {
      id: 'ann-3',
      title: '第一次相遇',
      date: formatDateISO(firstMeet),
      calendarType: 'solar',
      countType: 'countup',
      icon: '📖',
    },
  ];
}

export function createInitialTodos(): TodoItem[] {
  const now = new Date();
  return [
    {
      id: 't-1',
      category: 'dated',
      title: '周末一起去海边看一次完整的日落',
      targetDate: formatDateISO(addDays(now, 5)),
      completed: false,
      createdBy: 'a',
    },
    {
      id: 't-2',
      category: 'longterm',
      title: '一起做一顿丰盛的晚餐（一人负责两道菜）',
      completed: false,
      createdBy: 'b',
    },
    {
      id: 't-3',
      category: 'longterm',
      title: '挑一个晴朗的深夜去山顶看星空',
      completed: false,
      createdBy: 'a',
    },
    {
      id: 't-4',
      category: 'longterm',
      title: '雨天撑同一把伞踩水洼去喝热可可',
      completed: true,
      completedAt: formatDateISO(addDays(now, -9)),
      memoryPhoto: makeIllustrationDataUrl('#DCE8F2', '#FFE8EA', '雨天热可可', '☔'),
      memoryNote: '半边肩膀都湿了，但捧着热杯子笑得特别傻，超级难忘。',
      createdBy: 'b',
    },
  ];
}

export function createInitialCheckins(): MapCheckin[] {
  const now = new Date();
  return [
    {
      id: 'chk-demo-1',
      creator: 'b',
      title: '湖畔日落长椅',
      address: '杭州市 西湖风景区苏堤南口',
      lat: 30.2318,
      lng: 120.1408,
      category: 'scenery',
      note: '那天傍晚的橘子海晚霞特别温柔，我们坐着吹了好久的风，把照片留在这座城市的坐标里啦。',
      photos: [makeIllustrationDataUrl('#FDE4CF', '#FBCFE8', '湖畔橘子海日落', '🌅')],
      date: formatDateISO(addDays(now, -14)),
      createdAt: new Date(Date.now() - 14 * 86400000).toISOString(),
    },
    {
      id: 'chk-demo-2',
      creator: 'a',
      title: '巷口暖灯拉面馆',
      address: '北京市 朝阳区三里屯太古里南区',
      lat: 39.9355,
      lng: 116.4551,
      category: 'food',
      note: '两个人抢着喝完最后一口柚子盐拉面汤，约定下次路过还要再打卡一次！',
      photos: [makeIllustrationDataUrl('#DBEAFE', '#E0E7FF', '热腾腾柚子盐拉面', '🍜')],
      date: formatDateISO(addDays(now, -5)),
      createdAt: new Date(Date.now() - 5 * 86400000).toISOString(),
    },
  ];
}
