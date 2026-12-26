import type {
  Anniversary,
  Appointment,
  FoodItem,
  Letter,
  MoodMeta,
  MoodRecord,
  MoodType,
  PeaceRule,
  RoleId,
  ScheduleItem,
  SpaceConfig,
  TodoItem,
} from '../types';
import { addDays, formatDateISO, getDayOfWeek1to7, getTodayISO } from '../utils/date';

export const MOOD_LIST: MoodMeta[] = [
  { type: 'happy', label: '开心', emoji: '😊', color: '#E88D72', bg: '#FDF1ED' },
  { type: 'calm', label: '平静', emoji: '🍃', color: '#8FB996', bg: '#EFF6F1' },
  { type: 'miss', label: '想你', emoji: '🥰', color: '#E5989B', bg: '#FCF1F2' },
  { type: 'expect', label: '期待', emoji: '✨', color: '#D4A55F', bg: '#FBF5E8' },
  { type: 'tired', label: '疲惫', emoji: '😮‍💨', color: '#9BA0A8', bg: '#F2F3F5' },
  {
    type: 'wronged',
    label: '委屈',
    emoji: '🥺',
    color: '#7CA5C8',
    bg: '#EFF5FA',
    isNegative: true,
  },
  {
    type: 'angry',
    label: '生气',
    emoji: '😤',
    color: '#D67B71',
    bg: '#FDEEEB',
    isNegative: true,
  },
  {
    type: 'sad',
    label: '难过',
    emoji: '🌧️',
    color: '#889BB0',
    bg: '#EEF2F6',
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

export const FOOD_TAGS = [
  '校内食堂',
  '外卖',
  '聚餐',
  '夜宵',
  '清淡',
  '重口',
  '面食粉类',
  '甜品奶茶',
];

export const CLASS_PRESETS = [
  { label: '第1-2节', startTime: '08:00', endTime: '09:40' },
  { label: '第3-4节', startTime: '10:00', endTime: '11:40' },
  { label: '第5-6节', startTime: '14:00', endTime: '15:40' },
  { label: '第7-8节', startTime: '16:00', endTime: '17:40' },
  { label: '晚课', startTime: '19:00', endTime: '20:40' },
];

export const DEFAULT_PEACE_RULES: PeaceRule[] = [
  {
    id: 'rule-1',
    content: '再生气也不隔夜冷战，当面说不出口就去邮局写一张和解小纸条。',
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'rule-2',
    content: '吵架不翻旧账、不说伤人的气话，先抱一下或者发个小表情再讲道理。',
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
    <circle cx="490" cy="70" r="85" fill="#ffffff" fill-opacity="0.28" />
    <circle cx="110" cy="300" r="110" fill="#ffffff" fill-opacity="0.22" />
    <text x="300" y="168" font-size="76" text-anchor="middle" dominant-baseline="middle">${emoji}</text>
    <text x="300" y="250" font-family="PingFang SC, Microsoft YaHei, sans-serif" font-size="24" fill="#5A4F46" text-anchor="middle" opacity="0.88">${title}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function createCleanStarterFoods(slot: RoleId): FoodItem[] {
  const base = [
    { name: '暖灯柚子盐拉面', place: '街角小店', tags: ['聚餐', '面食粉类', '清淡'], note: '热乎乎的汤底超治愈' },
    { name: '麻辣香锅', place: '食堂 / 外卖', tags: ['校内食堂', '重口'], note: '加一份年糕和藕片' },
    { name: '日式番茄寿喜烧', place: '商业街', tags: ['聚餐', '清淡'], note: '晚上一起吃很暖胃' },
    { name: '鲜虾砂锅粥', place: '老字号夜宵', tags: ['夜宵', '清淡'], note: '两人一锅刚刚好' },
    { name: '烤冷面加肠加蛋', place: '夜市摊', tags: ['夜宵', '重口'], note: '刷多一点番茄甜辣酱' },
    { name: '滑蛋牛肉饭', place: '校内食堂', tags: ['校内食堂', '清淡'], note: '出餐快赶课首选' },
    { name: '贵州酸汤肥牛粉', place: '外卖优选', tags: ['外卖', '面食粉类', '重口'], note: '酸辣开胃' },
    { name: '烤栗子奶茶 + 舒芙蕾', place: '茶饮甜品铺', tags: ['甜品奶茶', '外卖'], note: '半糖去冰加麻薯' },
  ];
  return base.map((item, idx) => ({
    id: `food-init-${Date.now()}-${idx}`,
    ...item,
    addedBy: slot,
  }));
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
        themeColor: '#7CA5C8',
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
        themeColor: '#E5989B',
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
  };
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
      note: '下午没课啦，有点想喝校门口那杯热栗子奶茶，顺便一起逛操场吗？',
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
      note: '一起吃了新开的寿喜烧，汤底很暖胃。',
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
    {
      id: 'm-3',
      date: d(-4),
      author: 'b',
      mood: 'wronged',
      note: '昨晚有点小情绪，还好写纸条聊完就抱好了。',
      createdAt: new Date(Date.now() - 4 * 86400000).toISOString(),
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
      title: '偷偷藏在邮局里的一张小纸条',
      content:
        '今天路过奶茶店门口，闻到烤栗子的味道，突然就特别想你。\n\n前几天赶作业有点忙，我们好像好久没有慢悠悠地手牵手散步了。今晚风不大的话，要不要去操场走五圈，顺便听我跟你讲一个超好玩的小八卦？\n\n谢谢你每次都会认真听我碎碎念，有你在身边觉得很安心。',
      isRead: false,
      createdAt: new Date(Date.now() - 55 * 60000).toISOString(),
      replies: [],
    },
    {
      id: 'l-archive',
      from: 'b',
      to: 'a',
      type: 'reconcile',
      moodTag: 'wronged',
      title: '关于昨晚那个小小误会',
      content:
        '昨晚其实不是真的生气啦，就是发消息等了挺久有点小委屈，怕打扰你忙又不敢一直催。\n\n现在睡一觉想明白啦，下次你如果忙得顾不上看手机，提前跟我说一声，我就完全不会胡思乱想啦。',
      isRead: true,
      createdAt: new Date(Date.now() - 4 * 86400000).toISOString(),
      replies: [
        {
          id: 'r-1',
          author: 'a',
          content:
            '对不起让你等久了，以后开始专注之前一定先发个小表情报备！今天请你吃双倍份的杨枝甘露赔罪～',
          createdAt: new Date(Date.now() - 4 * 86400000 + 25 * 60000).toISOString(),
        },
      ],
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
      memoryPhoto: makeIllustrationDataUrl('#DCE8F2', '#F7E7DF', '雨天热可可', '☔'),
      memoryNote: '半边肩膀都湿了，但捧着热杯子笑得特别傻，超级难忘。',
      createdBy: 'b',
    },
  ];
}
