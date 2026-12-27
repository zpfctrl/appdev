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
  CallSignalPayload,
  CareCycleConfig,
  ChatLocationMeta,
  ChatMessage,
  CustomSticker,
  FoodItem,
  Letter,
  LetterDraftPrefill,
  LetterType,
  MapCheckin,
  MoodRecord,
  MoodType,
  PeaceRule,
  PeriodTimeSlot,
  RoleId,
  ScheduleItem,
  SpaceConfig,
  TabKey,
  TodoItem,
} from '../types';
import { buildPresetFoodItems } from '../data/foodCatalog';
import { storageService } from '../services/storage';
import {
  batchInsertFoodsRemote,
  createCloudSpace,
  deleteAnniversaryRemote,
  deleteAppointmentRemote,
  deleteChatMessageRemote,
  deleteCheckinRemote,
  deleteFoodRemote,
  deleteScheduleRemote,
  deleteStickerRemote,
  deleteTodoRemote,
  fetchFullSpaceBundle,
  findSpaceByCode,
  insertAnniversaryRemote,
  insertAppointmentRemote,
  insertChatMessageRemote,
  insertCheckinRemote,
  insertFoodRemote,
  insertLetterRemote,
  insertScheduleRemote,
  insertStickerRemote,
  insertTodoRemote,
  isCloudConfigured,
  joinCloudSpace,
  markChatMessagesReadRemote,
  subscribeToSpaceRealtime,
  syncSpaceConfigRemote,
  updateAppointmentRemote,
  updateCheckinRemote,
  updateLetterRemote,
  updateTodoRemote,
  uploadChatBinary,
  uploadMediaImage,
  uploadStickerDataUrl,
  upsertMoodRemote,
  type RealtimeNotifyPayload,
} from '../services/supabase';
import { getTodayISO } from '../utils/date';
import { hapticLight, hapticMedium, hapticSuccess } from '../utils/haptics';
import { convertFileToStickerDataUrl, convertImageUrlToStickerDataUrl } from '../utils/image';
import {
  fireEnvelopeSystemNotification,
  hasNotifiedEnvelopeEvent,
  initSystemNotifications,
  loadEnvelopeAlertSettings,
  markEnvelopeEventNotified,
  playEnvelopeSound,
  saveEnvelopeAlertSettings,
  type EnvelopeAlertSettings,
} from '../utils/notification';

export type PairProbeResult =
  | { mode: 'local_setup'; secretCode: string }
  | { mode: 'create_new'; secretCode: string }
  | { mode: 'join_second'; space: SpaceConfig; slot: RoleId }
  | { mode: 'auto_resume'; space: SpaceConfig; slot: RoleId }
  | { mode: 'claim_existing'; space: SpaceConfig };

export interface ActiveCallState {
  callId: string;
  direction: 'outgoing' | 'incoming';
  callType: 'audio' | 'video';
  status: 'ringing' | 'connecting' | 'connected';
  startedAt?: number;
  incomingOffer?: RTCSessionDescriptionInit;
}

export interface IncomingLetterPopup {
  letterId?: string;
  fromName: string;
  fromAvatar?: string;
  title: string;
  summary: string;
  isTest?: boolean;
}

interface AppContextValue {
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
  partnerTyping: boolean;
  chatTableMissing: boolean;
  refreshCloudConfigState: () => void;
  refreshFromCloud: () => Promise<void>;

  // 跨页面快捷弹窗联动
  appointmentPrefill: AppointmentPrefill | null;
  openAppointmentModal: (prefill?: AppointmentPrefill) => void;
  clearAppointmentPrefill: () => void;

  letterDraftPrefill: LetterDraftPrefill | null;
  openLetterComposer: (prefill?: LetterDraftPrefill) => void;
  clearLetterDraftPrefill: () => void;

  // 本机唯一身份与伴侣席位
  currentRole: RoleId;
  partnerRole: RoleId;
  unreadChatCount: number;
  unreadLetterCount: number;
  pendingAppointmentCount: number;

  // 轻提示 & 实时互动浮窗 & 信封手机弹窗提醒
  toastMessage: string | null;
  showToast: (msg: string) => void;
  realtimeAlert: string | null;
  incomingLetterPopup: IncomingLetterPopup | null;
  closeIncomingLetterPopup: () => void;
  pendingOpenLetterId: string | null;
  setPendingOpenLetterId: (id: string | null) => void;
  envelopeAlertSettings: EnvelopeAlertSettings;
  updateEnvelopeAlertSettings: (patch: Partial<EnvelopeAlertSettings>) => void;
  triggerTestLetterAlert: () => Promise<void>;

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

  // 个人与共同资料修改（原子化彻底解决覆盖 Bug）
  saveSettingsAtomic: (params: {
    myNickname: string;
    myAvatar: string;
    myColor: string;
    spaceName: string;
    startDate: string;
    secretCode: string;
    careCycle?: CareCycleConfig;
  }) => Promise<boolean>;
  updateSharedSpace: (patch: {
    spaceName?: string;
    startDate?: string;
    secretCode?: string;
    nextMeetDate?: string;
    nextMeetNote?: string;
    peaceRules?: PeaceRule[];
    careCycle?: CareCycleConfig;
  }) => Promise<void>;
  updateMyStatus: (emoji: string, label: string) => void;
  pokePartner: (actionText: string) => void;
  submitDailyAnswer: (date: string, answer: string) => void;
  uploadPhoto: (file: File, maxDim?: number) => Promise<string>;

  // 实时聊天 & 自定义表情包
  sendTextMessage: (text: string) => Promise<void>;
  sendImageMessage: (file: File) => Promise<void>;
  sendStickerMessage: (stickerUrl: string) => Promise<void>;
  sendVideoMessage: (file: File) => Promise<void>;
  sendAudioMessage: (blob: Blob, durationSec: number, mimeType: string) => Promise<void>;
  sendLocationMessage: (loc: ChatLocationMeta) => Promise<void>;
  sendCallLogMessage: (
    callType: 'audio' | 'video',
    text: string,
    callStatus: 'ended' | 'missed' | 'rejected' | 'cancelled'
  ) => Promise<void>;
  markAllChatRead: () => void;
  deleteChatMessage: (id: string) => void;
  notifyTyping: () => void;
  saveImageAsSticker: (source: File | string) => Promise<boolean>;
  deleteSticker: (id: string) => void;

  // 地图照片打卡
  addCheckin: (
    item: Omit<MapCheckin, 'id' | 'creator' | 'createdAt'>
  ) => Promise<MapCheckin>;
  appendCheckinPhotos: (
    checkinId: string,
    newPhotos: string[],
    updatedNote?: string
  ) => Promise<void>;
  deleteCheckinPhoto: (checkinId: string, photoIndex: number) => Promise<void>;
  deleteCheckin: (id: string) => Promise<void>;

  // WebRTC 实时语音/视频通话
  activeCall: ActiveCallState | null;
  setActiveCall: React.Dispatch<React.SetStateAction<ActiveCallState | null>>;
  startCall: (callType: 'audio' | 'video') => void;
  sendCallSignal: (signal: Omit<CallSignalPayload, 'fromSlot'>) => void;
  registerCallSignalListener: (fn: ((sig: CallSignalPayload) => void) | null) => void;

  // 心情
  saveTodayMood: (mood: MoodType, note: string, date?: string) => void;

  // 课表与日程
  addSchedule: (item: Omit<ScheduleItem, 'id' | 'owner'>) => void;
  deleteSchedule: (id: string) => void;
  updatePeriodTimes: (slots: PeriodTimeSlot[]) => Promise<void>;

  // 约会预约
  addAppointment: (item: Omit<Appointment, 'id' | 'creator' | 'status' | 'createdAt'>) => void;
  respondAppointment: (id: string, status: 'confirmed' | 'reschedule', note?: string) => void;
  deleteAppointment: (id: string) => void;

  // 信封书信
  sendLetter: (payload: {
    type: LetterType;
    moodTag?: MoodType;
    title: string;
    content: string;
  }) => Letter;
  markLetterRead: (id: string) => void;
  replyLetter: (letterId: string, content: string) => void;

  // 美食与奶茶库
  addFood: (item: Omit<FoodItem, 'id' | 'addedBy'>) => void;
  deleteFood: (id: string) => void;
  importPresetFoods100: () => Promise<number>;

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
  const [chats, setChats] = useState<ChatMessage[]>(initial.chats);
  const [moods, setMoods] = useState<MoodRecord[]>(initial.moods);
  const [schedules, setSchedules] = useState<ScheduleItem[]>(initial.schedules);
  const [appointments, setAppointments] = useState<Appointment[]>(initial.appointments);
  const [letters, setLetters] = useState<Letter[]>(initial.letters);
  const [foods, setFoods] = useState<FoodItem[]>(initial.foods);
  const [anniversaries, setAnniversaries] = useState<Anniversary[]>(initial.anniversaries);
  const [todos, setTodos] = useState<TodoItem[]>(initial.todos);
  const [checkins, setCheckins] = useState<MapCheckin[]>(initial.checkins);
  const [stickers, setStickers] = useState<CustomSticker[]>(initial.stickers);

  // 默认进入主页面：聊天
  const [activeTab, setActiveTab] = useState<TabKey>('chat');
  const [showSettings, setShowSettings] = useState(false);
  const [cloudModalOpen, setCloudModalOpen] = useState(false);
  const [cloudConfigured, setCloudConfigured] = useState<boolean>(() => isCloudConfigured());
  const [cloudSyncState, setCloudSyncState] = useState<
    'offline' | 'connecting' | 'synced' | 'error'
  >('offline');
  const [partnerOnline, setPartnerOnline] = useState(false);
  const [partnerTyping, setPartnerTyping] = useState(false);
  const [chatTableMissing, setChatTableMissing] = useState(false);

  const [appointmentPrefill, setAppointmentPrefill] = useState<AppointmentPrefill | null>(null);
  const [letterDraftPrefill, setLetterDraftPrefill] = useState<LetterDraftPrefill | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [realtimeAlert, setRealtimeAlert] = useState<string | null>(null);
  const [incomingLetterPopup, setIncomingLetterPopup] = useState<IncomingLetterPopup | null>(null);
  const [pendingOpenLetterId, setPendingOpenLetterId] = useState<string | null>(null);
  const [envelopeAlertSettings, setEnvelopeAlertSettings] = useState<EnvelopeAlertSettings>(() =>
    loadEnvelopeAlertSettings()
  );
  const [activeCall, setActiveCall] = useState<ActiveCallState | null>(null);

  const notifySenderRef = useRef<(payload: RealtimeNotifyPayload) => void>(() => {});
  const typingSenderRef = useRef<() => void>(() => {});
  const callSignalSenderRef = useRef<(signal: CallSignalPayload) => void>(() => {});
  const callSignalListenerRef = useRef<((sig: CallSignalPayload) => void) | null>(null);
  const typingTimerRef = useRef<number | null>(null);
  const lastTypingEmitRef = useRef<number>(0);

  // 关键修复：永远同步维护 configRef，绝不出现连续更新被旧引用覆盖！
  const configRef = useRef(config);
  configRef.current = config;

  // 本地缓存持久化
  useEffect(() => storageService.saveAuth(auth), [auth]);
  useEffect(() => storageService.saveConfig(config), [config]);
  useEffect(() => storageService.saveChats(chats), [chats]);
  useEffect(() => storageService.saveMoods(moods), [moods]);
  useEffect(() => storageService.saveSchedules(schedules), [schedules]);
  useEffect(() => storageService.saveAppointments(appointments), [appointments]);
  useEffect(() => storageService.saveLetters(letters), [letters]);
  useEffect(() => storageService.saveFoods(foods), [foods]);
  useEffect(() => storageService.saveAnniversaries(anniversaries), [anniversaries]);
  useEffect(() => storageService.saveTodos(todos), [todos]);
  useEffect(() => storageService.saveCheckins(checkins), [checkins]);
  useEffect(() => storageService.saveStickers(stickers), [stickers]);

  const showToast = useCallback((msg: string) => setToastMessage(msg), []);
  const closeIncomingLetterPopup = useCallback(() => setIncomingLetterPopup(null), []);

  const updateEnvelopeAlertSettings = useCallback(
    (patch: Partial<EnvelopeAlertSettings>) => {
      setEnvelopeAlertSettings((prev) => {
        const next = { ...prev, ...patch };
        saveEnvelopeAlertSettings(next);
        return next;
      });
    },
    []
  );

  // 初始化原生通知渠道与点击跳转信封回调
  useEffect(() => {
    initSystemNotifications((letterId) => {
      setActiveTab('envelope');
      if (letterId) setPendingOpenLetterId(letterId);
    });
  }, []);

  const fireLetterPopupAndSound = useCallback(
    (params: {
      letterId?: string;
      fromName: string;
      fromAvatar?: string;
      title: string;
      summary: string;
      isTest?: boolean;
      force?: boolean;
    }) => {
      const settings = loadEnvelopeAlertSettings();
      if (settings.soundEnabled || params.force) {
        playEnvelopeSound(settings.tone);
      }
      hapticSuccess();

      if (settings.popupEnabled || params.force) {
        setIncomingLetterPopup({
          letterId: params.letterId,
          fromName: params.fromName,
          fromAvatar: params.fromAvatar,
          title: params.title,
          summary: params.summary,
          isTest: params.isTest,
        });
      }

      if (settings.systemNotifyEnabled || params.force) {
        fireEnvelopeSystemNotification({
          title: `💌 来自 ${params.fromName} 的火漆信封`,
          body: `${params.title}${params.summary ? `：${params.summary}` : ''}`,
          letterId: params.letterId,
          onWebClick: () => {
            setActiveTab('envelope');
            if (params.letterId) setPendingOpenLetterId(params.letterId);
          },
        }).catch(() => {});
      }
    },
    []
  );

  const triggerTestLetterAlert = useCallback(async () => {
    const pt = configRef.current.profiles[auth.mySlot === 'a' ? 'b' : 'a'];
    fireLetterPopupAndSound({
      fromName: pt?.nickname || 'TA',
      fromAvatar: pt?.avatar,
      title: '测试：一封悄悄寄来的火漆信封',
      summary: '手机弹窗与提示音工作正常，以后 TA 寄信就能第一时间知道啦！',
      isTest: true,
      force: true,
    });
  }, [auth.mySlot, fireLetterPopupAndSound]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 2600);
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

  // 老空间 / 旧缓存美食不足 50 种时自动无感补齐至 80 道美食 + 30 款奶茶
  const ensureMinimumFoods50 = useCallback(
    (spaceId: string, list: FoodItem[], slot: RoleId): FoodItem[] => {
      const seedFlagKey = `couple_space_v3_food50_seeded_${spaceId}`;
      try {
        if (localStorage.getItem(seedFlagKey)) return list;
      } catch {
        // ignore
      }
      const pureFoodCount = list.filter((f) => f.category !== 'drink').length;
      if (pureFoodCount >= 50) {
        try {
          localStorage.setItem(seedFlagKey, '1');
        } catch {
          // ignore
        }
        return list;
      }
      const existingNames = new Set(list.map((f) => f.name.trim()));
      const presets = buildPresetFoodItems(slot);
      const missing = presets
        .filter((p) => !existingNames.has(p.name.trim()))
        .map((p, idx) => ({
          ...p,
          id: `food-v3-${spaceId.slice(0, 6)}-${idx + 1}`,
        }));
      try {
        localStorage.setItem(seedFlagKey, '1');
      } catch {
        // ignore
      }
      if (missing.length === 0) return list;
      const merged = [...list, ...missing];
      if (spaceId !== 'local-space') {
        batchInsertFoodsRemote(spaceId, missing).catch(() => {});
      }
      return merged;
    },
    []
  );

  // 本地模式解锁后同样检查一次美食是否足够 50 种
  useEffect(() => {
    if (!auth.unlocked) return;
    setFoods((prev) => ensureMinimumFoods50(auth.spaceId, prev, currentRole));
  }, [auth.unlocked, auth.spaceId, currentRole, ensureMinimumFoods50]);

  // 监测未读新信封（含离线/后台重开拉取到的新信件）自动触发手机弹窗与提示音
  useEffect(() => {
    if (!auth.unlocked) return;
    const incomingUnread = letters.filter((l) => l.to === currentRole && !l.isRead);
    for (const ltr of incomingUnread) {
      const key = `ltr-unread:${ltr.id}`;
      if (!hasNotifiedEnvelopeEvent(key)) {
        markEnvelopeEventNotified(key);
        const sender = configRef.current.profiles[ltr.from];
        fireLetterPopupAndSound({
          letterId: ltr.id,
          fromName: sender?.nickname || 'TA',
          fromAvatar: sender?.avatar,
          title: ltr.title || '给你寄来了一封新信封',
          summary: ltr.content.slice(0, 42),
        });
        break;
      }
    }
  }, [auth.unlocked, letters, currentRole, fireLetterPopupAndSound]);

  const refreshCloudConfigState = useCallback(() => {
    setCloudConfigured(isCloudConfigured());
  }, []);

  const refreshFromCloud = useCallback(async () => {
    if (!isCloudConfigured() || !auth.unlocked || auth.spaceId === 'local-space') return;
    try {
      const bundle = await fetchFullSpaceBundle(auth.spaceId);
      if (bundle) {
        configRef.current = bundle.config;
        setConfig(bundle.config);
        setChatTableMissing(bundle.chatTableMissing);
        if (!bundle.chatTableMissing) {
          setChats(bundle.chats);
        }
        setMoods(bundle.moods);
        setSchedules(bundle.schedules);
        setAppointments(bundle.appointments);
        setLetters(bundle.letters);
        setFoods(ensureMinimumFoods50(auth.spaceId, bundle.foods, currentRole));
        setAnniversaries(bundle.anniversaries);
        setTodos(bundle.todos);
        setCheckins(bundle.checkins);
        setStickers(bundle.stickers);
        setCloudSyncState('synced');
      }
    } catch {
      setCloudSyncState('error');
    }
  }, [auth.unlocked, auth.spaceId, currentRole, ensureMinimumFoods50]);

  // 订阅云端 Realtime（在线小绿点 + 拍一拍/来信/聊天 + 正在输入 + WebRTC 来电信令）
  useEffect(() => {
    if (!cloudConfigured || !auth.unlocked || auth.spaceId === 'local-space') {
      setCloudSyncState('offline');
      setPartnerOnline(false);
      notifySenderRef.current = () => {};
      typingSenderRef.current = () => {};
      callSignalSenderRef.current = () => {};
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
        }, 220);
      },
      onInstantNotify: (payload) => {
        if (payload.kind === 'chat' && payload.chatMsg) {
          hapticLight();
          setChats((prev) =>
            prev.some((m) => m.id === payload.chatMsg!.id) ? prev : [...prev, payload.chatMsg!]
          );
          setPartnerTyping(false);
        } else if (payload.kind === 'poke') {
          hapticMedium();
          setRealtimeAlert(payload.message);
        } else if (payload.kind === 'letter') {
          const eventKey = payload.letterId
            ? `ltr-unread:${payload.letterId}`
            : `ltr-rt:${payload.message}:${Math.floor(Date.now() / 5000)}`;
          if (!hasNotifiedEnvelopeEvent(eventKey)) {
            markEnvelopeEventNotified(eventKey);
            const sender = configRef.current.profiles[payload.fromSlot];
            fireLetterPopupAndSound({
              letterId: payload.letterId,
              fromName: sender?.nickname || 'TA',
              fromAvatar: sender?.avatar,
              title: payload.letterTitle || '收到一封新信封',
              summary: payload.message,
            });
          }
        } else {
          hapticSuccess();
          setRealtimeAlert(payload.message);
        }
      },
      onPartnerTyping: () => {
        setPartnerTyping(true);
        if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current);
        typingTimerRef.current = window.setTimeout(() => setPartnerTyping(false), 3200);
      },
      onCallSignal: (sig) => {
        if (sig.kind === 'offer') {
          hapticMedium();
          setActiveCall((prev) => {
            if (prev && prev.callId === sig.callId) return prev;
            return {
              callId: sig.callId,
              direction: 'incoming',
              callType: sig.callType,
              status: 'ringing',
              incomingOffer: sig.sdp,
            };
          });
        }
        callSignalListenerRef.current?.(sig);
      },
    });
    notifySenderRef.current = sub.sendNotify;
    typingSenderRef.current = sub.sendTyping;
    callSignalSenderRef.current = sub.sendCallSignal;

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        refreshFromCloud();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      if (debounceTimer) window.clearTimeout(debounceTimer);
      if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current);
      document.removeEventListener('visibilitychange', onVisibility);
      sub.unsubscribe();
    };
  }, [cloudConfigured, auth.unlocked, auth.spaceId, currentRole, refreshFromCloud, fireLetterPopupAndSound]);

  const unreadChatCount = useMemo(
    () => chats.filter((m) => m.sender !== currentRole && !m.isRead).length,
    [chats, currentRole]
  );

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
    setActiveTab('envelope');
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
      configRef.current = created;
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
        configRef.current = bundle.config;
        setConfig(bundle.config);
        setChatTableMissing(bundle.chatTableMissing);
        if (!bundle.chatTableMissing) setChats(bundle.chats);
        setMoods(bundle.moods);
        setSchedules(bundle.schedules);
        setAppointments(bundle.appointments);
        setLetters(bundle.letters);
        setFoods(ensureMinimumFoods50(spaceId, bundle.foods, 'a'));
        setAnniversaries(bundle.anniversaries);
        setTodos(bundle.todos);
        setCheckins(bundle.checkins);
        setStickers(bundle.stickers);
      }
      hapticSuccess();
      showToast('专属云端小窝已建好，快把暗号发给 TA 牵手吧');
    },
    [auth.deviceId, ensureMinimumFoods50, showToast]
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
      configRef.current = updated;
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
        configRef.current = bundle.config;
        setConfig(bundle.config);
        setChatTableMissing(bundle.chatTableMissing);
        if (!bundle.chatTableMissing) setChats(bundle.chats);
        setMoods(bundle.moods);
        setSchedules(bundle.schedules);
        setAppointments(bundle.appointments);
        setLetters(bundle.letters);
        setFoods(ensureMinimumFoods50(spaceId, bundle.foods, params.slot));
        setAnniversaries(bundle.anniversaries);
        setTodos(bundle.todos);
        setCheckins(bundle.checkins);
        setStickers(bundle.stickers);
      }
      hapticSuccess();
      showToast('牵手成功，双方已进入实时同步');
    },
    [auth.deviceId, ensureMinimumFoods50, showToast]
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
      const next: SpaceConfig = {
        ...configRef.current,
        spaceName: params.spaceName.trim() || configRef.current.spaceName,
        secretCode: params.secretCode.trim() || configRef.current.secretCode,
        startDate: params.startDate || configRef.current.startDate,
        profiles: {
          ...configRef.current.profiles,
          a: {
            ...configRef.current.profiles.a,
            nickname: params.nickname.trim() || configRef.current.profiles.a.nickname,
            avatar: params.avatar || configRef.current.profiles.a.avatar,
            themeColor: params.themeColor || configRef.current.profiles.a.themeColor,
            bound: true,
            deviceId: auth.deviceId,
          },
        },
      };
      configRef.current = next;
      setConfig(next);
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

  // ---------- 个人与共同资料保存（同步更新 configRef，彻底根治保存不生效 Bug） ----------
  const persistConfig = useCallback(
    async (updater: (prev: SpaceConfig) => SpaceConfig) => {
      const next = updater(configRef.current);
      configRef.current = next;
      setConfig(next);
      const res = await syncSpaceConfigRemote(auth.spaceId, next);
      return { next, res };
    },
    [auth.spaceId]
  );

  const saveSettingsAtomic = useCallback(
    async (params: {
      myNickname: string;
      myAvatar: string;
      myColor: string;
      spaceName: string;
      startDate: string;
      secretCode: string;
      careCycle?: CareCycleConfig;
    }) => {
      const { next, res } = await persistConfig((prev) => ({
        ...prev,
        spaceName: params.spaceName.trim() || prev.spaceName,
        startDate: params.startDate || prev.startDate,
        secretCode: params.secretCode.trim() || prev.secretCode,
        careCycle: params.careCycle !== undefined ? params.careCycle : prev.careCycle,
        profiles: {
          ...prev.profiles,
          [currentRole]: {
            ...prev.profiles[currentRole],
            nickname: params.myNickname.trim() || prev.profiles[currentRole].nickname,
            avatar: params.myAvatar || prev.profiles[currentRole].avatar,
            themeColor: params.myColor || prev.profiles[currentRole].themeColor,
            bound: true,
          },
        },
      }));
      setAuth((prev) => ({ ...prev, secretCode: next.secretCode }));
      if (!res.ok) {
        showToast(`云端同步失败：${res.error || '请检查网络'}`);
        return false;
      }
      hapticSuccess();
      showToast('个人资料与设置已保存生效 ✨');
      return true;
    },
    [currentRole, persistConfig, showToast]
  );

  const updateSharedSpace = useCallback(
    async (patch: {
      spaceName?: string;
      startDate?: string;
      secretCode?: string;
      nextMeetDate?: string;
      nextMeetNote?: string;
      peaceRules?: PeaceRule[];
      careCycle?: CareCycleConfig;
    }) => {
      const { next, res } = await persistConfig((prev) => ({
        ...prev,
        spaceName:
          patch.spaceName !== undefined ? patch.spaceName.trim() || prev.spaceName : prev.spaceName,
        startDate: patch.startDate !== undefined ? patch.startDate || prev.startDate : prev.startDate,
        secretCode:
          patch.secretCode !== undefined
            ? patch.secretCode.trim() || prev.secretCode
            : prev.secretCode,
        nextMeetDate: patch.nextMeetDate !== undefined ? patch.nextMeetDate : prev.nextMeetDate,
        nextMeetNote: patch.nextMeetNote !== undefined ? patch.nextMeetNote : prev.nextMeetNote,
        peaceRules: patch.peaceRules !== undefined ? patch.peaceRules : prev.peaceRules,
        careCycle: patch.careCycle !== undefined ? patch.careCycle : prev.careCycle,
      }));
      if (patch.secretCode) {
        setAuth((prev) => ({ ...prev, secretCode: next.secretCode }));
      }
      if (!res.ok) {
        showToast(`同步失败：${res.error || '请检查网络'}`);
      } else {
        showToast('已保存并实时同步');
      }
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
      const pokeMsg: ChatMessage = {
        id: makeId('chat'),
        sender: currentRole,
        type: 'poke',
        content: `${myName} ${actionText}`,
        isRead: false,
        createdAt: new Date().toISOString(),
      };
      setChats((prev) => [...prev, pokeMsg]);
      insertChatMessageRemote(auth.spaceId, pokeMsg).catch(() => {});
      notifySenderRef.current({
        kind: 'poke',
        fromSlot: currentRole,
        message: `💕 ${myName} ${actionText}`,
        chatMsg: pokeMsg,
      });
    },
    [auth.spaceId, currentRole, partnerRole, persistConfig]
  );

  const submitDailyAnswer = useCallback(
    (date: string, answer: string) => {
      if (!answer.trim()) return;
      hapticSuccess();
      persistConfig((prev) => ({
        ...prev,
        dailyAnswers: {
          ...(prev.dailyAnswers || {}),
          [date]: {
            ...((prev.dailyAnswers || {})[date] || {}),
            [currentRole]: answer.trim(),
          },
        },
      }));
      showToast('今日默契回答已封存，双方答完即解锁');
    },
    [currentRole, persistConfig, showToast]
  );

  const uploadPhoto = useCallback(
    async (file: File, maxDim = 820) => uploadMediaImage(auth.spaceId, file, maxDim),
    [auth.spaceId]
  );

  // ---------- 微信级实时聊天 ----------
  const dispatchChatMessage = useCallback(
    async (msg: ChatMessage, notifySummary: string) => {
      setChats((prev) => [...prev, msg]);
      const res = await insertChatMessageRemote(auth.spaceId, msg);
      if (res.missingTable) {
        setChatTableMissing(true);
      }
      const myName = configRef.current.profiles[currentRole].nickname;
      notifySenderRef.current({
        kind: 'chat',
        fromSlot: currentRole,
        message: `${myName}: ${notifySummary}`,
        chatMsg: msg,
      });
    },
    [auth.spaceId, currentRole]
  );

  const sendTextMessage = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      hapticLight();
      const msg: ChatMessage = {
        id: makeId('chat'),
        sender: currentRole,
        type: 'text',
        content: trimmed,
        isRead: false,
        createdAt: new Date().toISOString(),
      };
      await dispatchChatMessage(msg, trimmed);
    },
    [currentRole, dispatchChatMessage]
  );

  const sendImageMessage = useCallback(
    async (file: File) => {
      hapticLight();
      const url = await uploadMediaImage(auth.spaceId, file, 1080);
      const msg: ChatMessage = {
        id: makeId('chat'),
        sender: currentRole,
        type: 'image',
        content: '[图片]',
        mediaUrl: url,
        isRead: false,
        createdAt: new Date().toISOString(),
      };
      await dispatchChatMessage(msg, '[图片]');
    },
    [auth.spaceId, currentRole, dispatchChatMessage]
  );

  const sendStickerMessage = useCallback(
    async (stickerUrl: string) => {
      if (!stickerUrl) return;
      hapticLight();
      const msg: ChatMessage = {
        id: makeId('chat'),
        sender: currentRole,
        type: 'image',
        content: '[表情]',
        mediaUrl: stickerUrl,
        metadata: { isSticker: true },
        isRead: false,
        createdAt: new Date().toISOString(),
      };
      await dispatchChatMessage(msg, '[表情]');
    },
    [currentRole, dispatchChatMessage]
  );

  const saveImageAsSticker = useCallback(
    async (source: File | string): Promise<boolean> => {
      try {
        if (typeof source === 'string' && stickers.some((s) => s.url === source)) {
          showToast('这张图片已经在表情库里啦');
          return true;
        }
        const stickerDataUrl =
          typeof source === 'string'
            ? await convertImageUrlToStickerDataUrl(source, 220)
            : await convertFileToStickerDataUrl(source, 220);

        const finalUrl = stickerDataUrl.startsWith('data:image/')
          ? await uploadStickerDataUrl(auth.spaceId, stickerDataUrl)
          : stickerDataUrl;

        if (stickers.some((s) => s.url === finalUrl)) {
          showToast('这张图片已经在表情库里啦');
          return true;
        }

        const created: CustomSticker = {
          id: makeId('stk'),
          url: finalUrl,
          createdBy: currentRole,
          createdAt: new Date().toISOString(),
        };
        setStickers((prev) => [created, ...prev]);
        insertStickerRemote(auth.spaceId, created).catch(() => {});
        hapticSuccess();
        showToast('已转成表情存入表情库 ✨');
        return true;
      } catch {
        showToast('转存表情失败，换一张图片试试');
        return false;
      }
    },
    [auth.spaceId, currentRole, showToast, stickers]
  );

  const deleteSticker = useCallback(
    (id: string) => {
      hapticLight();
      setStickers((prev) => prev.filter((s) => s.id !== id));
      deleteStickerRemote(auth.spaceId, id).catch(() => {});
      showToast('已从表情库移除');
    },
    [auth.spaceId, showToast]
  );

  // ---------- 地图照片打卡 ----------
  const addCheckin = useCallback(
    async (item: Omit<MapCheckin, 'id' | 'creator' | 'createdAt'>): Promise<MapCheckin> => {
      hapticSuccess();
      const created: MapCheckin = {
        ...item,
        id: makeId('chk'),
        creator: currentRole,
        createdAt: new Date().toISOString(),
      };
      setCheckins((prev) => [created, ...prev]);
      insertCheckinRemote(auth.spaceId, created).catch(() => {});
      const myName = configRef.current.profiles[currentRole].nickname;
      notifySenderRef.current({
        kind: 'checkin',
        fromSlot: currentRole,
        message: `📍 ${myName} 在「${created.title}」打卡存了 ${created.photos.length} 张照片`,
      });
      showToast(`已在「${created.title}」完成地图打卡 📍`);
      return created;
    },
    [auth.spaceId, currentRole, showToast]
  );

  const appendCheckinPhotos = useCallback(
    async (checkinId: string, newPhotos: string[], updatedNote?: string) => {
      if (newPhotos.length === 0 && updatedNote === undefined) return;
      hapticSuccess();
      let updatedItem: MapCheckin | null = null;
      setCheckins((prev) =>
        prev.map((c) => {
          if (c.id !== checkinId) return c;
          updatedItem = {
            ...c,
            photos: [...c.photos, ...newPhotos],
            note: updatedNote !== undefined ? updatedNote : c.note,
          };
          return updatedItem;
        })
      );
      if (updatedItem) {
        updateCheckinRemote(auth.spaceId, updatedItem).catch(() => {});
      }
      showToast(
        newPhotos.length > 0 ? `已向该打卡地点新存入 ${newPhotos.length} 张照片 ✨` : '打卡笔记已更新'
      );
    },
    [auth.spaceId, showToast]
  );

  const deleteCheckinPhoto = useCallback(
    async (checkinId: string, photoIndex: number) => {
      hapticLight();
      let updatedItem: MapCheckin | null = null;
      setCheckins((prev) =>
        prev.map((c) => {
          if (c.id !== checkinId) return c;
          updatedItem = {
            ...c,
            photos: c.photos.filter((_, i) => i !== photoIndex),
          };
          return updatedItem;
        })
      );
      if (updatedItem) {
        updateCheckinRemote(auth.spaceId, updatedItem).catch(() => {});
      }
      showToast('已移除该张打卡照片');
    },
    [auth.spaceId, showToast]
  );

  const deleteCheckin = useCallback(
    async (id: string) => {
      hapticLight();
      setCheckins((prev) => prev.filter((c) => c.id !== id));
      deleteCheckinRemote(auth.spaceId, id).catch(() => {});
      showToast('已删除该打卡地点');
    },
    [auth.spaceId, showToast]
  );

  const sendVideoMessage = useCallback(
    async (file: File) => {
      if (file.size > 28 * 1024 * 1024) {
        showToast('视频请控制在 28MB 以内以便流畅发送哦');
        return;
      }
      hapticLight();
      const ext = file.name.split('.').pop()?.toLowerCase() || 'mp4';
      const url = await uploadChatBinary(
        auth.spaceId,
        file,
        ext,
        file.type || 'video/mp4'
      );
      const msg: ChatMessage = {
        id: makeId('chat'),
        sender: currentRole,
        type: 'video',
        content: '[视频]',
        mediaUrl: url,
        metadata: { mimeType: file.type || 'video/mp4' },
        isRead: false,
        createdAt: new Date().toISOString(),
      };
      await dispatchChatMessage(msg, '[视频]');
    },
    [auth.spaceId, currentRole, dispatchChatMessage, showToast]
  );

  const sendAudioMessage = useCallback(
    async (blob: Blob, durationSec: number, mimeType: string) => {
      hapticMedium();
      const ext = mimeType.includes('mp4') ? 'm4a' : 'webm';
      const url = await uploadChatBinary(auth.spaceId, blob, ext, mimeType);
      const msg: ChatMessage = {
        id: makeId('chat'),
        sender: currentRole,
        type: 'audio',
        content: `[语音 ${durationSec}″]`,
        mediaUrl: url,
        metadata: { durationSec, mimeType },
        isRead: false,
        createdAt: new Date().toISOString(),
      };
      await dispatchChatMessage(msg, `[语音 ${durationSec}″]`);
    },
    [auth.spaceId, currentRole, dispatchChatMessage]
  );

  const sendLocationMessage = useCallback(
    async (loc: ChatLocationMeta) => {
      hapticSuccess();
      const msg: ChatMessage = {
        id: makeId('chat'),
        sender: currentRole,
        type: 'location',
        content: loc.address,
        metadata: { location: loc },
        isRead: false,
        createdAt: new Date().toISOString(),
      };
      await dispatchChatMessage(msg, `[位置] ${loc.address}`);
    },
    [currentRole, dispatchChatMessage]
  );

  const sendCallLogMessage = useCallback(
    async (
      callType: 'audio' | 'video',
      text: string,
      callStatus: 'ended' | 'missed' | 'rejected' | 'cancelled'
    ) => {
      const msg: ChatMessage = {
        id: makeId('chat'),
        sender: currentRole,
        type: 'call',
        content: text,
        metadata: { callType, callStatus },
        isRead: false,
        createdAt: new Date().toISOString(),
      };
      await dispatchChatMessage(msg, text);
    },
    [currentRole, dispatchChatMessage]
  );

  const markAllChatRead = useCallback(() => {
    setChats((prev) => {
      const hasUnread = prev.some((m) => m.sender !== currentRole && !m.isRead);
      if (!hasUnread) return prev;
      return prev.map((m) => (m.sender !== currentRole ? { ...m, isRead: true } : m));
    });
    markChatMessagesReadRemote(auth.spaceId, partnerRole).catch(() => {});
  }, [auth.spaceId, currentRole, partnerRole]);

  const deleteChatMessage = useCallback(
    (id: string) => {
      setChats((prev) => prev.filter((m) => m.id !== id));
      deleteChatMessageRemote(auth.spaceId, id).catch(() => {});
    },
    [auth.spaceId]
  );

  const notifyTyping = useCallback(() => {
    const now = Date.now();
    if (now - lastTypingEmitRef.current > 1500) {
      lastTypingEmitRef.current = now;
      typingSenderRef.current();
    }
  }, []);

  // ---------- WebRTC 通话管理 ----------
  const startCall = useCallback((callType: 'audio' | 'video') => {
    hapticMedium();
    const callId = makeId('call');
    setActiveCall({
      callId,
      direction: 'outgoing',
      callType,
      status: 'ringing',
    });
  }, []);

  const sendCallSignal = useCallback(
    (signal: Omit<CallSignalPayload, 'fromSlot'>) => {
      callSignalSenderRef.current({ ...signal, fromSlot: currentRole });
    },
    [currentRole]
  );

  const registerCallSignalListener = useCallback(
    (fn: ((sig: CallSignalPayload) => void) | null) => {
      callSignalListenerRef.current = fn;
    },
    []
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
      showToast('今日心情已妥帖记下');
    },
    [auth.spaceId, currentRole, moods, showToast]
  );

  // ---------- 课表日程 ----------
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

  const updatePeriodTimes = useCallback(
    async (slots: PeriodTimeSlot[]) => {
      hapticSuccess();
      await persistConfig((prev) => ({
        ...prev,
        periodTimes: slots,
      }));
      showToast('课表作息数字时间已保存更新 ⏰');
    },
    [persistConfig, showToast]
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
          message: `✨ ${myName} 欣然赴约啦！`,
        });
      }
      showToast(status === 'confirmed' ? '已欣然赴约！' : '已告知对方想换个时间');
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

  // ---------- 信封书信 ----------
  const sendLetter = useCallback(
    (payload: { type: LetterType; moodTag?: MoodType; title: string; content: string }) => {
      const created: Letter = {
        id: makeId('ltr'),
        from: currentRole,
        to: partnerRole,
        type: payload.type,
        moodTag: payload.moodTag,
        title: payload.title.trim() || '给你的小信封',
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
        letterId: created.id,
        letterTitle: created.title,
        message: `💌 收到 ${myName} 发送的新信封，快去破印拆封吧`,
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
        letterId,
        letterTitle: target?.title || '信封新回信',
        message: `✉️ ${myName} 在信封末尾给你写了回信：${content.trim().slice(0, 28)}`,
      });
      showToast('回信已夹进信封末尾');
    },
    [auth.spaceId, currentRole, letters, showToast]
  );

  // ---------- 美食与奶茶库 ----------
  const addFood = useCallback(
    (item: Omit<FoodItem, 'id' | 'addedBy'>) => {
      hapticLight();
      const created: FoodItem = { ...item, id: makeId('food'), addedBy: currentRole };
      setFoods((prev) => [created, ...prev]);
      insertFoodRemote(auth.spaceId, created).catch(() => {});
      showToast(item.category === 'drink' ? '已加入奶茶饮品库' : '已加入美食库');
    },
    [auth.spaceId, currentRole, showToast]
  );

  const deleteFood = useCallback(
    (id: string) => {
      setFoods((prev) => prev.filter((f) => f.id !== id));
      deleteFoodRemote(auth.spaceId, id).catch(() => {});
      showToast('已移除');
    },
    [auth.spaceId, showToast]
  );

  const importPresetFoods100 = useCallback(async () => {
    const existingNames = new Set(foods.map((f) => f.name.trim()));
    const presets = buildPresetFoodItems(currentRole);
    const toAdd = presets
      .filter((p) => !existingNames.has(p.name.trim()))
      .map((p, idx) => ({
        ...p,
        id: `food-100-${auth.spaceId.slice(0, 6)}-${idx}-${Date.now().toString(36)}`,
      }));
    if (toAdd.length === 0) {
      showToast('100 道精选美食与奶茶已在库里啦');
      return 0;
    }
    hapticSuccess();
    setFoods((prev) => [...prev, ...toAdd]);
    await batchInsertFoodsRemote(auth.spaceId, toAdd);
    showToast(`已成功导入 ${toAdd.length} 道常用美食与奶茶！`);
    return toAdd.length;
  }, [auth.spaceId, currentRole, foods, showToast]);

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
    chats,
    moods,
    schedules,
    appointments,
    letters,
    foods,
    anniversaries,
    todos,
    checkins,
    stickers,
    activeTab,
    setActiveTab,
    showSettings,
    setShowSettings,
    cloudModalOpen,
    setCloudModalOpen,
    isCloudActive,
    cloudSyncState,
    partnerOnline,
    partnerTyping,
    chatTableMissing,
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
    unreadChatCount,
    unreadLetterCount,
    pendingAppointmentCount,
    toastMessage,
    showToast,
    realtimeAlert,
    incomingLetterPopup,
    closeIncomingLetterPopup,
    pendingOpenLetterId,
    setPendingOpenLetterId,
    envelopeAlertSettings,
    updateEnvelopeAlertSettings,
    triggerTestLetterAlert,
    probeSecretCode,
    completeCreateSpace,
    completeJoinOrClaim,
    completeLocalBind,
    lockApp,
    saveSettingsAtomic,
    updateSharedSpace,
    updateMyStatus,
    pokePartner,
    submitDailyAnswer,
    uploadPhoto,
    sendTextMessage,
    sendImageMessage,
    sendStickerMessage,
    sendVideoMessage,
    sendAudioMessage,
    sendLocationMessage,
    sendCallLogMessage,
    markAllChatRead,
    deleteChatMessage,
    notifyTyping,
    saveImageAsSticker,
    deleteSticker,
    addCheckin,
    appendCheckinPhotos,
    deleteCheckinPhoto,
    deleteCheckin,
    activeCall,
    setActiveCall,
    startCall,
    sendCallSignal,
    registerCallSignalListener,
    saveTodayMood,
    addSchedule,
    deleteSchedule,
    updatePeriodTimes,
    addAppointment,
    respondAppointment,
    deleteAppointment,
    sendLetter,
    markLetterRead,
    replyLetter,
    addFood,
    deleteFood,
    importPresetFoods100,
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
