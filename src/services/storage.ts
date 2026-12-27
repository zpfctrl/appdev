import type {
  Anniversary,
  Appointment,
  AuthSession,
  ChatMessage,
  CloudConfig,
  CustomSticker,
  FoodItem,
  Letter,
  MapCheckin,
  MoodRecord,
  ScheduleItem,
  SpaceConfig,
  TodoItem,
} from '../types';
import {
  createInitialAnniversaries,
  createInitialAppointments,
  createInitialChats,
  createInitialCheckins,
  createInitialConfig,
  createInitialFoods,
  createInitialLetters,
  createInitialMoods,
  createInitialSchedules,
  createInitialTodos,
} from '../data/mockData';

const PREFIX = 'couple_space_v2_';

export const STORAGE_KEYS = {
  auth: `${PREFIX}auth`,
  deviceId: `${PREFIX}device_id`,
  cloud: `${PREFIX}cloud_cfg`,
  config: `${PREFIX}config`,
  chats: `${PREFIX}chats`,
  moods: `${PREFIX}moods`,
  schedules: `${PREFIX}schedules`,
  appointments: `${PREFIX}appointments`,
  letters: `${PREFIX}letters`,
  foods: `${PREFIX}foods`,
  anniversaries: `${PREFIX}anniversaries`,
  todos: `${PREFIX}todos`,
  checkins: `${PREFIX}checkins`,
  stickers: `${PREFIX}stickers`,
};

function readJSON<T>(key: string, fallback: () => T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback();
    return JSON.parse(raw) as T;
  } catch {
    return fallback();
  }
}

function writeJSON<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // 忽略配额限制
  }
}

export function getOrCreateDeviceId(): string {
  try {
    const existing = localStorage.getItem(STORAGE_KEYS.deviceId);
    if (existing) return existing;
    const id =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `dev-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(STORAGE_KEYS.deviceId, id);
    return id;
  } catch {
    return `dev-${Date.now()}`;
  }
}

export interface StoreSnapshot {
  auth: AuthSession;
  config: SpaceConfig;
  chats: ChatMessage[];
  moods: MoodRecord[];
  schedules: ScheduleItem[];
  appointments: Appointment[];
  letters: Letter[];
  foods: FoodItem[];
  anniversaries: Anniversary[];
  todos: TodoItem[];
  checkins: MapCheckin[];
  stickers: CustomSticker[];
}

export const storageService = {
  loadCloudConfig(): CloudConfig | null {
    return readJSON<CloudConfig | null>(STORAGE_KEYS.cloud, () => null);
  },
  saveCloudConfig(cfg: CloudConfig | null) {
    if (!cfg) {
      try {
        localStorage.removeItem(STORAGE_KEYS.cloud);
      } catch {
        // ignore
      }
      return;
    }
    writeJSON(STORAGE_KEYS.cloud, cfg);
  },
  loadAll(): StoreSnapshot {
    const deviceId = getOrCreateDeviceId();
    const rawFoods = readJSON<FoodItem[]>(STORAGE_KEYS.foods, createInitialFoods);
    const normalizedFoods = rawFoods.map((f) => ({
      ...f,
      category:
        f.category || (f.tags?.some((t) => /奶茶|甜品|咖啡|果茶/.test(t)) ? 'drink' : 'food'),
    }));
    return {
      auth: readJSON<AuthSession>(STORAGE_KEYS.auth, () => ({
        unlocked: false,
        spaceId: 'local-space',
        secretCode: '5201314',
        mySlot: 'a',
        deviceId,
      })),
      config: readJSON<SpaceConfig>(STORAGE_KEYS.config, createInitialConfig),
      chats: readJSON<ChatMessage[]>(STORAGE_KEYS.chats, createInitialChats),
      moods: readJSON<MoodRecord[]>(STORAGE_KEYS.moods, createInitialMoods),
      schedules: readJSON<ScheduleItem[]>(STORAGE_KEYS.schedules, createInitialSchedules),
      appointments: readJSON<Appointment[]>(
        STORAGE_KEYS.appointments,
        createInitialAppointments
      ),
      letters: readJSON<Letter[]>(STORAGE_KEYS.letters, createInitialLetters),
      foods: normalizedFoods,
      anniversaries: readJSON<Anniversary[]>(
        STORAGE_KEYS.anniversaries,
        createInitialAnniversaries
      ),
      todos: readJSON<TodoItem[]>(STORAGE_KEYS.todos, createInitialTodos),
      checkins: readJSON<MapCheckin[]>(STORAGE_KEYS.checkins, createInitialCheckins),
      stickers: readJSON<CustomSticker[]>(STORAGE_KEYS.stickers, () => []),
    };
  },
  saveAuth: (v: AuthSession) => writeJSON(STORAGE_KEYS.auth, v),
  saveConfig: (v: SpaceConfig) => writeJSON(STORAGE_KEYS.config, v),
  saveChats: (v: ChatMessage[]) => writeJSON(STORAGE_KEYS.chats, v.slice(-150)),
  saveMoods: (v: MoodRecord[]) => writeJSON(STORAGE_KEYS.moods, v),
  saveSchedules: (v: ScheduleItem[]) => writeJSON(STORAGE_KEYS.schedules, v),
  saveAppointments: (v: Appointment[]) => writeJSON(STORAGE_KEYS.appointments, v),
  saveLetters: (v: Letter[]) => writeJSON(STORAGE_KEYS.letters, v),
  saveFoods: (v: FoodItem[]) => writeJSON(STORAGE_KEYS.foods, v),
  saveAnniversaries: (v: Anniversary[]) => writeJSON(STORAGE_KEYS.anniversaries, v),
  saveTodos: (v: TodoItem[]) => writeJSON(STORAGE_KEYS.todos, v),
  saveCheckins: (v: MapCheckin[]) => writeJSON(STORAGE_KEYS.checkins, v),
  saveStickers: (v: CustomSticker[]) => writeJSON(STORAGE_KEYS.stickers, v.slice(0, 80)),
};
