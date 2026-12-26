import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type {
  Anniversary,
  Appointment,
  AppointmentPrefill,
  AuthSession,
  FoodItem,
  Letter,
  LetterDraftPrefill,
  LetterType,
  MoodRecord,
  MoodType,
  PeaceRule,
  RoleId,
  ScheduleItem,
  SpaceConfig,
  TabKey,
  TodoItem,
} from '../types';
import { storageService } from '../services/storage';
import {
  createCloudSpace,
  deleteAnniversaryRemote,
  deleteAppointmentRemote,
  deleteFoodRemote,
  deleteScheduleRemote,
  deleteTodoRemote,
  fetchFullSpaceBundle,
  findSpaceByCode,
  insertAnniversaryRemote,
  insertAppointmentRemote,
  insertFoodRemote,
  insertLetterRemote,
  insertScheduleRemote,
  insertTodoRemote,
  isCloudConfigured,
  joinCloudSpace,
  subscribeToSpaceRealtime,
  syncSpaceConfigRemote,
  updateAppointmentRemote,
  updateLetterRemote,
  updateTodoRemote,
  uploadMediaImage,
  upsertMoodRemote,
  type RealtimeNotifyPayload,
} from '../services/supabase';
import { getTodayISO } from '../utils/date';
import { hapticLight, hapticMedium, hapticSuccess } from '../utils/haptics';

export type PairProbeResult =
  | { mode: 'local_setup'; secretCode: string }
  | { mode: 'create_new'; secretCode: string }
  | { mode: 'join_second'; space: SpaceConfig; slot: RoleId }
  | { mode: 'auto_resume'; space: SpaceConfig; slot: RoleId }
  | { mode: 'claim_existing'; space: SpaceConfig };

interface AppContextValue {
  auth: AuthSession;
  config: SpaceConfig;
  moods: MoodRecord[];
  schedules: ScheduleItem[];
  appointments: Appointment[];
  letters: Letter[];
  foods: FoodItem[];
  anniversaries: Anniversary[];
  todos: TodoItem[];

  activeTab: TabKey;
  setActiveTab: (tab: TabKey) => void;
  showSettings: boolean;
  setShowSettings: (open: boolean) => void;
  cloudModalOpen: boolean;
  setCloudModalOpen: (open: boolean) => void;

  // 云端状态
  isCloudActive: boolean;
  cloudSyncState: 'offline' | 'connecting' | 'synced' | 'error';
  partnerOnline: boolean;
  refreshCloudConfigState: () => void;
  refreshFromCloud: () => Promise<void>;

  // 跨页面快捷弹窗联动
  appointmentPrefill: AppointmentPrefill | null;
  openAppointmentModal: (prefill?: AppointmentPrefill) => void;
  clearAppointmentPrefill: () => void;

  letterDraftPrefill: LetterDraftPrefill | null;
  openLetterComposer: (prefill?: LetterDraftPrefill) => void;
  clearLetterDraftPrefill: () => void;

  // 本机唯一身份与伴侣席位（无任何角色切换按钮）
  currentRole: RoleId;
  partnerRole: RoleId;
  unreadLetterCount: number;
  pendingAppointmentCount: number;

  // 轻提示 & 实时互动浮窗
  toastMessage: string | null;
  showToast: (msg: string) => void;
  realtimeAlert: string | null;

  // 暗号配对与单一身份绑定
  probeSecretCode: (code: string) => Promise<PairProbeResult>;
  completeCreateSpace: (params: {
    secretCode: string;
    spaceName: string;
    startDate: string;
    nickname: string;
    avatar: string;
    themeColor: string;
  }) => Promise<void>;
  completeJoinOrClaim: (params: {
    space: SpaceConfig;
    slot: RoleId;
    nickname: string;
    avatar: string;
    themeColor: string;
  }) => Promise<void>;
  completeLocalBind: (params: {
    secretCode: string;
    spaceName: string;
    startDate: string;
    nickname: string;
    avatar: string;
    themeColor: string;
  }) => void;
  lockApp: () => void;

  // 个人与共同资料可随时修改
  updateMyProfile: (patch: { nickname?: string; avatar?: string; themeColor?: string }) => void;
  updateSharedSpace: (patch: {
    spaceName?: string;
    startDate?: string;
    secretCode?: string;
    nextMeetDate?: string;
    nextMeetNote?: string;
    peaceRules?: PeaceRule[];
  }) => void;
  updateMyStatus: (emoji: string, label: string) => void;
  pokePartner: (actionText: string) => void;
  uploadPhoto: (file: File, maxDim?: number) => Promise<string>;

  // 心情
  saveTodayMood: (mood: MoodType, note: string, date?: string) => void;

  // 课表与日程（仅操作我自己的）
  addSchedule: (item: Omit<ScheduleItem, 'id' | 'owner'>) => void;
  deleteSchedule: (id: string) => void;

  // 约会预约
  addAppointment: (item: Omit<Appointment, 'id' | 'creator' | 'status' | 'createdAt'>) => void;
  respondAppointment: (id: string, status: 'confirmed' | 'reschedule', note?: string) => void;
  deleteAppointment: (id: string) => void;

  // 书信邮局
  sendLetter: (payload: {
    type: LetterType;
    moodTag?: MoodType;
    title: string;
    content: string;
  }) => Letter;
  markLetterRead: (id: string) => void;
  replyLetter: (letterId: string, content: string) => void;

  // 美食库
  addFood: (item: Omit<FoodItem, 'id' | 'addedBy'>) => void;
  deleteFood: (id: string) => void;

  // 纪念日
  addAnniversary: (item: Omit<Anniversary, 'id'>) => void;
  deleteAnniversary: (id: string) => void;

  // 共同待办与回忆
  addTodo: (item: Pick<TodoItem, 'category' | 'title' | 'targetDate'>) => void;
  completeTodoWithMemory: (id: string, memoryPhoto?: string, memoryNote?: string) => void;
  reopenTodo: (id: string) => void;
  deleteTodo: (id: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);
const makeId = (prefix: string) =>
  `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initial = useMemo(() => storageService.loadAll(), []);

  const [auth, setAuth] = useState<AuthSession>(initial.auth);
  const [config, setConfig] = useState<SpaceConfig>(initial.config);
  const [moods, setMoods] = useState<MoodRecord[]>(initial.moods);
  const [schedules, setSchedules] = useState<ScheduleItem[]>(initial.schedules);
  const [appointments, setAppointments] = useState<Appointment[]>(initial.appointments);
  const [letters, setLetters] = useState<Letter[]>(initial.letters);
  const [foods, setFoods] = useState<FoodItem[]>(initial.foods);
  const [anniversaries, setAnniversaries] = useState<Anniversary[]>(initial.anniversaries);
  const [todos, setTodos] = useState<TodoItem[]>(initial.todos);

  const [activeTab, setActiveTab] = useState<TabKey>('home');
  const [showSettings, setShowSettings] = useState(false);
  const [cloudModalOpen, setCloudModalOpen] = useState(false);
  const [cloudConfigured, setCloudConfigured] = useState<boolean>(() => isCloudConfigured());
  const [cloudSyncState, setCloudSyncState] = useState<
    'offline' | 'connecting' | 'synced' | 'error'
  >('offline');
  const [partnerOnline, setPartnerOnline] = useState(false);

  const [appointmentPrefill, setAppointmentPrefill] = useState<AppointmentPrefill | null>(null);
  const [letterDraftPrefill, setLetterDraftPrefill] = useState<LetterDraftPrefill | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [realtimeAlert, setRealtimeAlert] = useState<string | null>(null);

  const notifySenderRef = useRef<(payload: RealtimeNotifyPayload) => void>(() => {});
  const configRef = useRef(config);
  configRef.current = config;

  // 本地缓存持久化
  useEffect(() => storageService.saveAuth(auth), [auth]);
  useEffect(() => storageService.saveConfig(config), [config]);
  useEffect(() => storageService.saveMoods(moods), [moods]);
  useEffect(() => storageService.saveSchedules(schedules), [schedules]);
  useEffect(() => storageService.saveAppointments(appointments), [appointments]);
  useEffect(() => storageService.saveLetters(letters), [letters]);
  useEffect(() => storageService.saveFoods(foods), [foods]);
  useEffect(() => storageService.saveAnniversaries(anniversaries), [anniversaries]);
  useEffect(() => storageService.saveTodos(todos), [todos]);

  const showToast = useCallback((msg: string) => setToastMessage(msg), []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 2500);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  useEffect(() => {
    if (!realtimeAlert) return;
    const timer = window.setTimeout(() => setRealtimeAlert(null), 3600);
    return () => window.clearTimeout(timer);
  }, [realtimeAlert]);

  const currentRole: RoleId = auth.mySlot || 'a';
  const partnerRole: RoleId = currentRole === 'a' ? 'b' : 'a';
  const isCloudActive = cloudConfigured && auth.spaceId !== 'local-space';

  const refreshCloudConfigState = useCallback(() => {
    setCloudConfigured(isCloudConfigured());
  }, []);

  const refreshFromCloud = useCallback(async () => {
    if (!isCloudConfigured() || !auth.unlocked || auth.spaceId === 'local-space') return;
    try {
      const bundle = await fetchFullSpaceBundle(auth.spaceId);
      if (bundle) {
        setConfig(bundle.config);
        setMoods(bundle.moods);
        setSchedules(bundle.schedules);
        setAppointments(bundle.appointments);
        setLetters(bundle.letters);
        setFoods(bundle.foods);
        setAnniversaries(bundle.anniversaries);
        setTodos(bundle.todos);
        setCloudSyncState('synced');
      }
    } catch {
      setCloudSyncState('error');
    }
  }, [auth.unlocked, auth.spaceId]);

  // 订阅云端 Realtime（在线小绿点 + 跨手机即时拍一拍/来信震动 + 数据库变更自动拉取）
  useEffect(() => {
    if (!cloudConfigured || !auth.unlocked || auth.spaceId === 'local-space') {
      setCloudSyncState('offline');
      setPartnerOnline(false);
      notifySenderRef.current = () => {};
      return;
    }

    setCloudSyncState('connecting');
    refreshFromCloud();

    let debounceTimer: number | null = null;
    const sub = subscribeToSpaceRealtime(auth.spaceId, currentRole, {
      onPartnerOnline: (online) => setPartnerOnline(online),
      onDataChanged: () => {
        if (debounceTimer) window.clearTimeout(debounceTimer);
        debounceTimer = window.setTimeout(() => {
          refreshFromCloud();
        }, 240);
      },
      onInstantNotify: (payload) => {
        if (payload.kind === 'poke') hapticMedium();
        else hapticSuccess();
        setRealtimeAlert(payload.message);
      },
    });
    notifySenderRef.current = sub.sendNotify;

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        refreshFromCloud();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      if (debounceTimer) window.clearTimeout(debounceTimer);
      document.removeEventListener('visibilitychange', onVisibility);
      sub.unsubscribe();
    };
  }, [cloudConfigured, auth.unlocked, auth.spaceId, currentRole, refreshFromCloud]);

  const unreadLetterCount = useMemo(
    () => letters.filter((l) => l.to === currentRole && !l.isRead).length,
    [letters, currentRole]
  );

  const pendingAppointmentCount = useMemo(
    () => appointments.filter((a) => a.creator !== currentRole && a.status === 'pending').length,
    [appointments, currentRole]
  );

  const openAppointmentModal = useCallback((prefill?: AppointmentPrefill) => {
    setAppointmentPrefill(prefill || {});
    setActiveTab('schedule');
  }, []);
  const clearAppointmentPrefill = useCallback(() => setAppointmentPrefill(null), []);

  const openLetterComposer = useCallback((prefill?: LetterDraftPrefill) => {
    setLetterDraftPrefill(prefill || {});
    setActiveTab('post');
  }, []);
  const clearLetterDraftPrefill = useCallback(() => setLetterDraftPrefill(null), []);

  // ---------- 暗号探测与单身份绑定 ----------
  const probeSecretCode = useCallback(
    async (rawCode: string): Promise<PairProbeResult> => {
      const secretCode = rawCode.trim();
      if (!isCloudConfigured()) {
        return { mode: 'local_setup', secretCode };
      }
      const existing = await findSpaceByCode(secretCode);
      if (!existing) {
        return { mode: 'create_new', secretCode };
      }
      if (existing.profiles.a.deviceId === auth.deviceId) {
        return { mode: 'auto_resume', space: existing, slot: 'a' };
      }
      if (existing.profiles.b.deviceId === auth.deviceId) {
        return { mode: 'auto_resume', space: existing, slot: 'b' };
      }
      if (!existing.profiles.b.bound) {
        return { mode: 'join_second', space: existing, slot: 'b' };
      }
      if (!existing.profiles.a.bound) {
        return { mode: 'join_second', space: existing, slot: 'a' };
      }
      return { mode: 'claim_existing', space: existing };
    },
    [auth.deviceId]
  );

  const completeCreateSpace = useCallback(
    async (params: {
      secretCode: string;
      spaceName: string;
      startDate: string;
      nickname: string;
      avatar: string;
      themeColor: string;
    }) => {
      const created = await createCloudSpace({ ...params, deviceId: auth.deviceId });
      const spaceId = created.id!;
      setConfig(created);
      setAuth({
        unlocked: true,
        spaceId,
        secretCode: created.secretCode,
        mySlot: 'a',
        deviceId: auth.deviceId,
      });
      const bundle = await fetchFullSpaceBundle(spaceId);
      if (bundle) {
        setConfig(bundle.config);
        setMoods(bundle.moods);
        setSchedules(bundle.schedules);
        setAppointments(bundle.appointments);
        setLetters(bundle.letters);
        setFoods(bundle.foods);
        setAnniversaries(bundle.anniversaries);
        setTodos(bundle.todos);
      }
      hapticSuccess();
      showToast('专属云端小窝已建好，快把暗号发给 TA 牵手吧');
    },
    [auth.deviceId, showToast]
  );

  const completeJoinOrClaim = useCallback(
    async (params: {
      space: SpaceConfig;
      slot: RoleId;
      nickname: string;
      avatar: string;
      themeColor: string;
    }) => {
      const updated = await joinCloudSpace({ ...params, deviceId: auth.deviceId });
      const spaceId = updated.id!;
      setConfig(updated);
      setAuth({
        unlocked: true,
        spaceId,
        secretCode: updated.secretCode,
        mySlot: params.slot,
        deviceId: auth.deviceId,
      });
      const bundle = await fetchFullSpaceBundle(spaceId);
      if (bundle) {
        setConfig(bundle.config);
        setMoods(bundle.moods);
        setSchedules(bundle.schedules);
        setAppointments(bundle.appointments);
        setLetters(bundle.letters);
        setFoods(bundle.foods);
        setAnniversaries(bundle.anniversaries);
        setTodos(bundle.todos);
      }
      hapticSuccess();
      showToast('牵手成功，双方已进入实时同步');
    },
    [auth.deviceId, showToast]
  );

  const completeLocalBind = useCallback(
    (params: {
      secretCode: string;
      spaceName: string;
      startDate: string;
      nickname: string;
      avatar: string;
      themeColor: string;
    }) => {
      hapticSuccess();
      setConfig((prev) => ({
        ...prev,
        spaceName: params.spaceName.trim() || prev.spaceName,
        secretCode: params.secretCode.trim() || prev.secretCode,
        startDate: params.startDate || prev.startDate,
        profiles: {
          ...prev.profiles,
          a: {
            ...prev.profiles.a,
            nickname: params.nickname.trim() || prev.profiles.a.nickname,
            avatar: params.avatar || prev.profiles.a.avatar,
            themeColor: params.themeColor || prev.profiles.a.themeColor,
            bound: true,
            deviceId: auth.deviceId,
          },
        },
      }));
      setAuth({
        unlocked: true,
        spaceId: 'local-space',
        secretCode: params.secretCode.trim(),
        mySlot: 'a',
        deviceId: auth.deviceId,
      });
    },
    [auth.deviceId]
  );

  const lockApp = useCallback(() => {
    setShowSettings(false);
    setAuth((prev) => ({ ...prev, unlocked: false }));
  }, []);

  // ---------- 个人与共同资料修改（实时同步） ----------
  const persistConfig = useCallback(
    (updater: (prev: SpaceConfig) => SpaceConfig) => {
      const next = updater(configRef.current);
      setConfig(next);
      syncSpaceConfigRemote(auth.spaceId, next).catch(() => {});
      return next;
    },
    [auth.spaceId]
  );

  const updateMyProfile = useCallback(
    (patch: { nickname?: string; avatar?: string; themeColor?: string }) => {
      persistConfig((prev) => ({
        ...prev,
        profiles: {
          ...prev.profiles,
          [currentRole]: {
            ...prev.profiles[currentRole],
            nickname: patch.nickname?.trim() || prev.profiles[currentRole].nickname,
            avatar: patch.avatar || prev.profiles[currentRole].avatar,
            themeColor: patch.themeColor || prev.profiles[currentRole].themeColor,
            bound: true,
          },
        },
      }));
      showToast('我的个人资料已保存并同步');
    },
    [currentRole, persistConfig, showToast]
  );

  const updateSharedSpace = useCallback(
    (patch: {
      spaceName?: string;
      startDate?: string;
      secretCode?: string;
      nextMeetDate?: string;
      nextMeetNote?: string;
      peaceRules?: PeaceRule[];
    }) => {
      const next = persistConfig((prev) => ({
        ...prev,
        spaceName: patch.spaceName !== undefined ? patch.spaceName.trim() || prev.spaceName : prev.spaceName,
        startDate: patch.startDate !== undefined ? patch.startDate || prev.startDate : prev.startDate,
        secretCode: patch.secretCode !== undefined ? patch.secretCode.trim() || prev.secretCode : prev.secretCode,
        nextMeetDate: patch.nextMeetDate !== undefined ? patch.nextMeetDate : prev.nextMeetDate,
        nextMeetNote: patch.nextMeetNote !== undefined ? patch.nextMeetNote : prev.nextMeetNote,
        peaceRules: patch.peaceRules !== undefined ? patch.peaceRules : prev.peaceRules,
      }));
      if (patch.secretCode) {
        setAuth((prev) => ({ ...prev, secretCode: next.secretCode }));
      }
      showToast('共同设置已保存并同步');
    },
    [persistConfig, showToast]
  );

  const updateMyStatus = useCallback(
    (emoji: string, label: string) => {
      hapticLight();
      persistConfig((prev) => ({
        ...prev,
        profiles: {
          ...prev.profiles,
          [currentRole]: {
            ...prev.profiles[currentRole],
            status: { emoji, label, updatedAt: new Date().toISOString() },
          },
        },
      }));
      showToast(`状态已更新为「${emoji} ${label}」`);
    },
    [currentRole, persistConfig, showToast]
  );

  const pokePartner = useCallback(
    (actionText: string) => {
      hapticLight();
      const myName = configRef.current.profiles[currentRole].nickname;
      persistConfig((prev) => ({
        ...prev,
        lastPoke: {
          from: currentRole,
          to: partnerRole,
          actionText,
          timestamp: new Date().toISOString(),
        },
      }));
      notifySenderRef.current({
        kind: 'poke',
        fromSlot: currentRole,
        message: `💕 ${myName} ${actionText}`,
      });
    },
    [currentRole, partnerRole, persistConfig]
  );

  const uploadPhoto = useCallback(
    async (file: File, maxDim = 720) => {
      return uploadMediaImage(auth.spaceId, file, maxDim);
    },
    [auth.spaceId]
  );

  // ---------- 心情 ----------
  const saveTodayMood = useCallback(
    (mood: MoodType, note: string, date = getTodayISO()) => {
      hapticSuccess();
      const existing = moods.find((m) => m.date === date && m.author === currentRole);
      const record: MoodRecord = {
        id: existing ? existing.id : makeId('mood'),
        date,
        author: currentRole,
        mood,
        note: note.trim(),
        createdAt: new Date().toISOString(),
      };
      setMoods((prev) => {
        const idx = prev.findIndex((m) => m.date === date && m.author === currentRole);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = record;
          return next;
        }
        return [record, ...prev];
      });
      upsertMoodRemote(auth.spaceId, record).catch(() => {});
      showToast('今日心情已妥帖收进邮局');
    },
    [auth.spaceId, currentRole, moods, showToast]
  );

  // ---------- 课表日程（仅录自己的） ----------
  const addSchedule = useCallback(
    (item: Omit<ScheduleItem, 'id' | 'owner'>) => {
      hapticLight();
      const created: ScheduleItem = { ...item, id: makeId('sch'), owner: currentRole };
      setSchedules((prev) => [...prev, created]);
      insertScheduleRemote(auth.spaceId, created).catch(() => {});
      showToast('已添加到我的课表日程');
    },
    [auth.spaceId, currentRole, showToast]
  );

  const deleteSchedule = useCallback(
    (id: string) => {
      hapticLight();
      setSchedules((prev) => prev.filter((s) => s.id !== id));
      deleteScheduleRemote(auth.spaceId, id).catch(() => {});
      showToast('已移除该日程');
    },
    [auth.spaceId, showToast]
  );

  // ---------- 约会预约 ----------
  const addAppointment = useCallback(
    (item: Omit<Appointment, 'id' | 'creator' | 'status' | 'createdAt'>) => {
      hapticSuccess();
      const created: Appointment = {
        ...item,
        id: makeId('apt'),
        creator: currentRole,
        status: 'pending',
        createdAt: new Date().toISOString(),
      };
      setAppointments((prev) => [created, ...prev]);
      insertAppointmentRemote(auth.spaceId, created).catch(() => {});
      const myName = configRef.current.profiles[currentRole].nickname;
      notifySenderRef.current({
        kind: 'appointment',
        fromSlot: currentRole,
        message: `📅 ${myName} 发来新约会：${created.activity}`,
      });
      showToast(`已向 ${configRef.current.profiles[partnerRole].nickname} 发出约会邀请`);
    },
    [auth.spaceId, currentRole, partnerRole, showToast]
  );

  const respondAppointment = useCallback(
    (id: string, status: 'confirmed' | 'reschedule', note?: string) => {
      if (status === 'confirmed') hapticSuccess();
      else hapticLight();
      setAppointments((prev) =>
        prev.map((a) =>
          a.id === id
            ? { ...a, status, rescheduleNote: status === 'reschedule' ? note : undefined }
            : a
        )
      );
      updateAppointmentRemote(auth.spaceId, id, { status, rescheduleNote: note }).catch(() => {});
      const myName = configRef.current.profiles[currentRole].nickname;
      if (status === 'confirmed') {
        notifySenderRef.current({
          kind: 'confirmed',
          fromSlot: currentRole,
          message: `✨ ${myName} 欣然赴约啦！快去首页看看`,
        });
      }
      showToast(status === 'confirmed' ? '已欣然赴约，同步到首页啦' : '已告知对方想换个时间');
    },
    [auth.spaceId, currentRole, showToast]
  );

  const deleteAppointment = useCallback(
    (id: string) => {
      hapticLight();
      setAppointments((prev) => prev.filter((a) => a.id !== id));
      deleteAppointmentRemote(auth.spaceId, id).catch(() => {});
      showToast('预约已取消');
    },
    [auth.spaceId, showToast]
  );

  // ---------- 邮局书信 ----------
  const sendLetter = useCallback(
    (payload: { type: LetterType; moodTag?: MoodType; title: string; content: string }) => {
      const created: Letter = {
        id: makeId('ltr'),
        from: currentRole,
        to: partnerRole,
        type: payload.type,
        moodTag: payload.moodTag,
        title: payload.title.trim() || '给你的小纸条',
        content: payload.content.trim(),
        isRead: false,
        createdAt: new Date().toISOString(),
        replies: [],
      };
      setLetters((prev) => [created, ...prev]);
      insertLetterRemote(auth.spaceId, created).catch(() => {});
      const myName = configRef.current.profiles[currentRole].nickname;
      notifySenderRef.current({
        kind: 'letter',
        fromSlot: currentRole,
        message: `💌 邮局收到 ${myName} 寄来的新信件，快去破印拆封吧`,
      });
      return created;
    },
    [auth.spaceId, currentRole, partnerRole]
  );

  const markLetterRead = useCallback(
    (id: string) => {
      setLetters((prev) => prev.map((l) => (l.id === id ? { ...l, isRead: true } : l)));
      updateLetterRemote(auth.spaceId, id, { isRead: true }).catch(() => {});
    },
    [auth.spaceId]
  );

  const replyLetter = useCallback(
    (letterId: string, content: string) => {
      hapticSuccess();
      const target = letters.find((l) => l.id === letterId);
      const nextReplies = [
        ...(target?.replies || []),
        {
          id: makeId('rep'),
          author: currentRole,
          content: content.trim(),
          createdAt: new Date().toISOString(),
        },
      ];
      setLetters((prev) =>
        prev.map((l) => (l.id === letterId ? { ...l, replies: nextReplies } : l))
      );
      updateLetterRemote(auth.spaceId, letterId, { replies: nextReplies }).catch(() => {});
      const myName = configRef.current.profiles[currentRole].nickname;
      notifySenderRef.current({
        kind: 'letter',
        fromSlot: currentRole,
        message: `✉️ ${myName} 在信尾给你写了回信`,
      });
      showToast('回信已夹进这封信末尾');
    },
    [auth.spaceId, currentRole, letters, showToast]
  );

  // ---------- 美食库 ----------
  const addFood = useCallback(
    (item: Omit<FoodItem, 'id' | 'addedBy'>) => {
      hapticLight();
      const created: FoodItem = { ...item, id: makeId('food'), addedBy: currentRole };
      setFoods((prev) => [created, ...prev]);
      insertFoodRemote(auth.spaceId, created).catch(() => {});
      showToast('已加入你们的美食库');
    },
    [auth.spaceId, currentRole, showToast]
  );

  const deleteFood = useCallback(
    (id: string) => {
      setFoods((prev) => prev.filter((f) => f.id !== id));
      deleteFoodRemote(auth.spaceId, id).catch(() => {});
      showToast('已从美食库移除');
    },
    [auth.spaceId, showToast]
  );

  // ---------- 纪念日 ----------
  const addAnniversary = useCallback(
    (item: Omit<Anniversary, 'id'>) => {
      hapticSuccess();
      const created: Anniversary = { ...item, id: makeId('ann') };
      setAnniversaries((prev) => [...prev, created]);
      insertAnniversaryRemote(auth.spaceId, created).catch(() => {});
      showToast('重要日子已记下');
    },
    [auth.spaceId, showToast]
  );

  const deleteAnniversary = useCallback(
    (id: string) => {
      setAnniversaries((prev) => prev.filter((a) => a.id !== id));
      deleteAnniversaryRemote(auth.spaceId, id).catch(() => {});
      showToast('已删除该纪念日');
    },
    [auth.spaceId, showToast]
  );

  // ---------- 共同待办与回忆 ----------
  const addTodo = useCallback(
    (item: Pick<TodoItem, 'category' | 'title' | 'targetDate'>) => {
      hapticLight();
      const created: TodoItem = {
        id: makeId('todo'),
        category: item.category,
        title: item.title.trim(),
        targetDate: item.targetDate,
        completed: false,
        createdBy: currentRole,
      };
      setTodos((prev) => [created, ...prev]);
      insertTodoRemote(auth.spaceId, created).catch(() => {});
      showToast('已添进共同心愿清单');
    },
    [auth.spaceId, currentRole, showToast]
  );

  const completeTodoWithMemory = useCallback(
    (id: string, memoryPhoto?: string, memoryNote?: string) => {
      hapticSuccess();
      const target = todos.find((t) => t.id === id);
      if (!target) return;
      const updated: TodoItem = {
        ...target,
        completed: true,
        completedAt: getTodayISO(),
        memoryPhoto: memoryPhoto || target.memoryPhoto,
        memoryNote: memoryNote?.trim() || target.memoryNote,
      };
      setTodos((prev) => prev.map((t) => (t.id === id ? updated : t)));
      updateTodoRemote(auth.spaceId, updated).catch(() => {});
      showToast('已归档到「已完成回忆」');
    },
    [auth.spaceId, todos, showToast]
  );

  const reopenTodo = useCallback(
    (id: string) => {
      const target = todos.find((t) => t.id === id);
      if (!target) return;
      const updated: TodoItem = { ...target, completed: false };
      setTodos((prev) => prev.map((t) => (t.id === id ? updated : t)));
      updateTodoRemote(auth.spaceId, updated).catch(() => {});
    },
    [auth.spaceId, todos]
  );

  const deleteTodo = useCallback(
    (id: string) => {
      setTodos((prev) => prev.filter((t) => t.id !== id));
      deleteTodoRemote(auth.spaceId, id).catch(() => {});
      showToast('已删除该待办');
    },
    [auth.spaceId, showToast]
  );

  const value: AppContextValue = {
    auth,
    config,
    moods,
    schedules,
    appointments,
    letters,
    foods,
    anniversaries,
    todos,
    activeTab,
    setActiveTab,
    showSettings,
    setShowSettings,
    cloudModalOpen,
    setCloudModalOpen,
    isCloudActive,
    cloudSyncState,
    partnerOnline,
    refreshCloudConfigState,
    refreshFromCloud,
    appointmentPrefill,
    openAppointmentModal,
    clearAppointmentPrefill,
    letterDraftPrefill,
    openLetterComposer,
    clearLetterDraftPrefill,
    currentRole,
    partnerRole,
    unreadLetterCount,
    pendingAppointmentCount,
    toastMessage,
    showToast,
    realtimeAlert,
    probeSecretCode,
    completeCreateSpace,
    completeJoinOrClaim,
    completeLocalBind,
    lockApp,
    updateMyProfile,
    updateSharedSpace,
    updateMyStatus,
    pokePartner,
    uploadPhoto,
    saveTodayMood,
    addSchedule,
    deleteSchedule,
    addAppointment,
    respondAppointment,
    deleteAppointment,
    sendLetter,
    markLetterRead,
    replyLetter,
    addFood,
    deleteFood,
    addAnniversary,
    deleteAnniversary,
    addTodo,
    completeTodoWithMemory,
    reopenTodo,
    deleteTodo,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp 必须在 AppProvider 内使用');
  return ctx;
}
