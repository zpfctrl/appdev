// 空间内固定双人席位：每台手机仅绑定其中一个席位，App 内无任何切角色按钮
export type RoleId = 'a' | 'b';

export type TabKey = 'home' | 'schedule' | 'post' | 'list';

export interface PartnerStatus {
  emoji: string;
  label: string;
  updatedAt: string;
}

export interface PartnerProfile {
  role: RoleId;
  nickname: string;
  avatar: string;
  themeColor: string; // '#7CA5C8' | '#E5989B'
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

export interface SpaceConfig {
  id?: string; // 云端 couple_spaces.id
  spaceName: string;
  secretCode: string;
  startDate: string; // YYYY-MM-DD
  nextMeetDate?: string; // YYYY-MM-DD
  nextMeetNote?: string;
  profiles: Record<RoleId, PartnerProfile>;
  lastPoke?: LastPoke;
  peaceRules: PeaceRule[];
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
  date: string; // YYYY-MM-DD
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
  dayOfWeek?: number; // 1=周一 ... 7=周日
  specificDate?: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
}

export interface FreeSlot {
  startTime: string;
  endTime: string;
  durationMinutes: number;
}

export interface Appointment {
  id: string;
  creator: RoleId;
  date: string; // YYYY-MM-DD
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

export interface FoodItem {
  id: string;
  name: string;
  place?: string;
  tags: string[];
  note?: string;
  addedBy: RoleId;
}

export interface Anniversary {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  calendarType: 'solar' | 'lunar';
  lunarNote?: string;
  countType: 'countdown' | 'countup';
  icon: string;
}

export interface TodoItem {
  id: string;
  category: 'dated' | 'longterm';
  title: string;
  targetDate?: string; // YYYY-MM-DD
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
