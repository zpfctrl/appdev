// 空间内固定双人席位：每台手机仅绑定其中一个席位
export type RoleId = 'a' | 'b';

// 第三版导航顺序：1.聊天(主页面) 2.信封 3.打卡(地图照片足迹) 4.清单 5.课表(课表与预约)
export type TabKey = 'chat' | 'envelope' | 'map' | 'list' | 'schedule';

export interface PartnerStatus {
  emoji: string;
  label: string;
  updatedAt: string;
}

export interface PartnerProfile {
  role: RoleId;
  nickname: string;
  avatar: string;
  themeColor: string; // '#5A9BD5' | '#FF758F' (兼容旧色 '#7CA5C8' | '#E5989B')
  status: PartnerStatus;
  bound?: boolean;
  deviceId?: string;
}

export interface LastPoke {
  from: RoleId;
  to: RoleId;
  actionText: string;
  timestamp: string;
}

export interface PeaceRule {
  id: string;
  content: string;
  updatedAt: string;
}

// 每日一问双盲回答：{ "2026-12-27": { a?: string, b?: string } }
export type DailyAnswerMap = Record<string, Partial<Record<RoleId, string>>>;

// 经期温柔关怀配置
export interface CareCycleConfig {
  enabled: boolean;
  ownerSlot: RoleId; // 记录生理期的这一方
  lastStartDate: string; // YYYY-MM-DD
  cycleDays: number; // 默认 28
  durationDays: number; // 默认 5
}

export interface PeriodTimeSlot {
  period: number; // 1 ~ 12
  startTime: string; // HH:mm
  endTime: string; // HH:mm
}

export interface SpaceConfig {
  id?: string;
  spaceName: string;
  secretCode: string;
  startDate: string;
  nextMeetDate?: string;
  nextMeetNote?: string;
  profiles: Record<RoleId, PartnerProfile>;
  lastPoke?: LastPoke;
  peaceRules: PeaceRule[];
  dailyAnswers?: DailyAnswerMap;
  careCycle?: CareCycleConfig;
  periodTimes?: PeriodTimeSlot[];
  semesterStartWeekDate?: string;
}

// 实时聊天消息
export type ChatMsgType =
  | 'text'
  | 'image'
  | 'video'
  | 'audio'
  | 'location'
  | 'call'
  | 'poke';

export interface ChatLocationMeta {
  lat: number;
  lng: number;
  address: string;
  detail?: string;
}

export interface ChatMessage {
  id: string;
  sender: RoleId;
  type: ChatMsgType;
  content: string;
  mediaUrl?: string;
  metadata?: {
    durationSec?: number;
    location?: ChatLocationMeta;
    callType?: 'audio' | 'video';
    callStatus?: 'ended' | 'missed' | 'rejected' | 'cancelled';
    mimeType?: string;
    isSticker?: boolean;
  };
  isRead: boolean;
  createdAt: string;
}

// WebRTC 实时语音/视频通话信令
export interface CallSignalPayload {
  callId: string;
  kind: 'offer' | 'answer' | 'ice' | 'hangup' | 'reject' | 'ringing';
  callType: 'audio' | 'video';
  fromSlot: RoleId;
  sdp?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
}

export type MoodType =
  | 'happy'
  | 'calm'
  | 'miss'
  | 'expect'
  | 'tired'
  | 'wronged'
  | 'angry'
  | 'sad';

export interface MoodMeta {
  type: MoodType;
  label: string;
  emoji: string;
  color: string;
  bg: string;
  isNegative?: boolean;
}

export interface MoodRecord {
  id: string;
  date: string;
  author: RoleId;
  mood: MoodType;
  note: string;
  createdAt: string;
}

export interface ScheduleItem {
  id: string;
  owner: RoleId;
  title: string;
  location?: string;
  type: 'recurring' | 'temporary';
  dayOfWeek?: number;
  specificDate?: string;
  startTime: string;
  endTime: string;
}

export interface FreeSlot {
  startTime: string;
  endTime: string;
  durationMinutes: number;
}

export interface Appointment {
  id: string;
  creator: RoleId;
  date: string;
  startTime: string;
  endTime: string;
  location: string;
  activity: string;
  note?: string;
  status: 'pending' | 'confirmed' | 'reschedule';
  rescheduleNote?: string;
  createdAt: string;
}

export type LetterType = 'reconcile' | 'whisper' | 'future';

export interface LetterReply {
  id: string;
  author: RoleId;
  content: string;
  createdAt: string;
}

export interface Letter {
  id: string;
  from: RoleId;
  to: RoleId;
  type: LetterType;
  moodTag?: MoodType;
  title: string;
  content: string;
  isRead: boolean;
  createdAt: string;
  replies: LetterReply[];
}

export type FoodCategory = 'food' | 'drink';

export interface FoodItem {
  id: string;
  name: string;
  category: FoodCategory; // 'food' 美食 | 'drink' 奶茶饮品
  place?: string;
  tags: string[];
  note?: string;
  addedBy: RoleId;
}

export interface Anniversary {
  id: string;
  title: string;
  date: string;
  calendarType: 'solar' | 'lunar';
  lunarNote?: string;
  countType: 'countdown' | 'countup';
  icon: string;
}

export interface TodoItem {
  id: string;
  category: 'dated' | 'longterm';
  title: string;
  targetDate?: string;
  completed: boolean;
  completedAt?: string;
  memoryPhoto?: string;
  memoryNote?: string;
  createdBy: RoleId;
}

export interface AuthSession {
  unlocked: boolean;
  spaceId: string;
  secretCode: string;
  mySlot: RoleId;
  deviceId: string;
}

export interface CloudConfig {
  url: string;
  anonKey: string;
}

export interface AppointmentPrefill {
  date?: string;
  startTime?: string;
  endTime?: string;
  location?: string;
  activity?: string;
  note?: string;
}

export interface LetterDraftPrefill {
  type?: LetterType;
  moodTag?: MoodType;
  title?: string;
}

// 聊天自定义图片表情包
export interface CustomSticker {
  id: string;
  url: string;
  createdBy: RoleId;
  createdAt: string;
}

// 地图打卡分类与记录（支持把多张照片存在打卡地点）
export type CheckinCategory = 'food' | 'travel' | 'campus' | 'date' | 'scenery';

export interface MapCheckin {
  id: string;
  creator: RoleId;
  title: string;
  address: string;
  lat: number; // WGS-84
  lng: number; // WGS-84
  category: CheckinCategory;
  note: string;
  photos: string[];
  date: string; // YYYY-MM-DD
  createdAt: string;
}
