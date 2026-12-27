import { createClient, type RealtimeChannel, type SupabaseClient } from '@supabase/supabase-js';
import type {
  Anniversary,
  Appointment,
  CallSignalPayload,
  CareCycleConfig,
  ChatMessage,
  CloudConfig,
  CustomSticker,
  DailyAnswerMap,
  FoodCategory,
  FoodItem,
  Letter,
  MapCheckin,
  MoodRecord,
  PartnerProfile,
  PeaceRule,
  PeriodTimeSlot,
  RoleId,
  ScheduleItem,
  SpaceConfig,
  TodoItem,
} from '../types';
import { createCleanStarterFoods, DEFAULT_PEACE_RULES } from '../data/mockData';
import { compressImageFile, dataUrlToBlob } from '../utils/image';
import { storageService } from './storage';

let cachedClient: SupabaseClient | null = null;
let cachedKeySignature = '';

// 内置安全公开客户端连接配置（仅 Publishable Key，绝不含 Secret Key）
const DEFAULT_PUBLIC_CLOUD: CloudConfig = {
  url: 'https://nanvqrbdbevnemrnmyex.supabase.co',
  anonKey: 'sb_publishable_Uo4jxTRroAhRlaSqZXwupw_x9mIoPYP',
};

export function getActiveCloudConfig(): CloudConfig | null {
  const local = storageService.loadCloudConfig();
  if (local?.url?.trim() && local?.anonKey?.trim()) {
    return { url: local.url.trim().replace(/\/+$/, ''), anonKey: local.anonKey.trim() };
  }
  const envUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim();
  const envKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();
  if (envUrl && envKey) {
    return { url: envUrl.replace(/\/+$/, ''), anonKey: envKey };
  }
  return DEFAULT_PUBLIC_CLOUD;
}

export function isCloudConfigured(): boolean {
  return Boolean(getActiveCloudConfig());
}

export function getSupabaseClient(): SupabaseClient | null {
  const cfg = getActiveCloudConfig();
  if (!cfg) {
    cachedClient = null;
    cachedKeySignature = '';
    return null;
  }
  const sig = `${cfg.url}|${cfg.anonKey}`;
  if (cachedClient && cachedKeySignature === sig) {
    return cachedClient;
  }
  cachedClient = createClient(cfg.url, cfg.anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    realtime: { params: { eventsPerSecond: 20 } },
  });
  cachedKeySignature = sig;
  return cachedClient;
}

export function saveCloudConfig(cfg: CloudConfig | null) {
  storageService.saveCloudConfig(cfg);
  cachedClient = null;
  cachedKeySignature = '';
}

function isMissingTableError(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  return (
    err.code === 'PGRST205' ||
    err.code === '42P01' ||
    Boolean(err.message?.includes('Could not find the table')) ||
    Boolean(err.message?.includes('relation'))
  );
}

export async function testCloudConnection(): Promise<{ ok: boolean; message: string }> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, message: '尚未填写 Supabase URL 与 Publishable Key' };
  try {
    const { error } = await client.from('couple_spaces').select('id').limit(1);
    if (error) {
      if (isMissingTableError(error)) {
        return {
          ok: false,
          message:
            '云端服务器已连通！请先在 Supabase 控制台 SQL Editor 中粘贴并运行 supabase/schema.sql 完成建表',
        };
      }
      return { ok: false, message: `连接失败：${error.message}` };
    }
    return { ok: true, message: '连接成功！云端数据库与实时通道已就绪' };
  } catch (err) {
    return {
      ok: false,
      message: `网络异常：${err instanceof Error ? err.message : '请检查 URL 是否正确'}`,
    };
  }
}

export interface SpaceRow {
  id: string;
  secret_code: string;
  space_name: string;
  start_date: string;
  next_meet_date?: string | null;
  next_meet_note?: string | null;
  profiles: Record<RoleId, PartnerProfile>;
  last_poke?: SpaceConfig['lastPoke'] | null;
  peace_rules?: PeaceRule[] | null;
  daily_answers?: DailyAnswerMap | null;
  care_cycle?: CareCycleConfig | null;
  period_times?: PeriodTimeSlot[] | null;
}

function mapSpaceRow(row: SpaceRow): SpaceConfig {
  const defaultA: PartnerProfile = {
    role: 'a',
    nickname: '成员A',
    avatar: '🧸',
    themeColor: '#5A9BD5',
    bound: false,
    status: { emoji: '✨', label: '在线中', updatedAt: new Date().toISOString() },
  };
  const defaultB: PartnerProfile = {
    role: 'b',
    nickname: '等待TA加入',
    avatar: '🌻',
    themeColor: '#FF758F',
    bound: false,
    status: { emoji: '💭', label: '待连线', updatedAt: new Date().toISOString() },
  };
  return {
    id: row.id,
    spaceName: row.space_name || '拾光小窝',
    secretCode: row.secret_code,
    startDate: row.start_date,
    nextMeetDate: row.next_meet_date || undefined,
    nextMeetNote: row.next_meet_note || undefined,
    profiles: {
      a: { ...defaultA, ...(row.profiles?.a || {}), role: 'a' },
      b: { ...defaultB, ...(row.profiles?.b || {}), role: 'b' },
    },
    lastPoke: row.last_poke || undefined,
    peaceRules:
      Array.isArray(row.peace_rules) && row.peace_rules.length > 0
        ? row.peace_rules
        : DEFAULT_PEACE_RULES,
    dailyAnswers: row.daily_answers && typeof row.daily_answers === 'object' ? row.daily_answers : {},
    careCycle: row.care_cycle || undefined,
    periodTimes:
      Array.isArray(row.period_times) && row.period_times.length > 0
        ? row.period_times
        : undefined,
  };
}

export async function findSpaceByCode(secretCode: string): Promise<SpaceConfig | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  const { data, error } = await client
    .from('couple_spaces')
    .select('*')
    .eq('secret_code', secretCode.trim())
    .maybeSingle();
  if (error) {
    if (isMissingTableError(error)) {
      throw new Error(
        '云端服务器已连通！请先在 Supabase 控制台 SQL Editor 粘贴运行 supabase/schema.sql 建表'
      );
    }
    throw new Error(error.message);
  }
  return data ? mapSpaceRow(data as SpaceRow) : null;
}

export async function createCloudSpace(params: {
  secretCode: string;
  spaceName: string;
  startDate: string;
  nickname: string;
  avatar: string;
  themeColor: string;
  deviceId: string;
}): Promise<SpaceConfig> {
  const client = getSupabaseClient();
  if (!client) throw new Error('尚未连接云端');
  const now = new Date().toISOString();
  const isBlue = params.themeColor === '#5A9BD5' || params.themeColor === '#7CA5C8';
  const partnerColor = isBlue ? '#FF758F' : '#5A9BD5';
  const profiles: Record<RoleId, PartnerProfile> = {
    a: {
      role: 'a',
      nickname: params.nickname.trim() || '我',
      avatar: params.avatar || '🧸',
      themeColor: params.themeColor,
      bound: true,
      deviceId: params.deviceId,
      status: { emoji: '✨', label: '刚入住小窝', updatedAt: now },
    },
    b: {
      role: 'b',
      nickname: '等待TA加入',
      avatar: '🌻',
      themeColor: partnerColor,
      bound: false,
      status: { emoji: '💭', label: '等待牵手连线', updatedAt: now },
    },
  };

  const { data, error } = await client
    .from('couple_spaces')
    .insert({
      secret_code: params.secretCode.trim(),
      space_name: params.spaceName.trim() || '拾光小窝',
      start_date: params.startDate,
      profiles,
      peace_rules: DEFAULT_PEACE_RULES,
    })
    .select('*')
    .single();
  if (error) throw new Error(error.message);

  const created = mapSpaceRow(data as SpaceRow);

  // 初始化 100 道美食与奶茶分类库
  const starterFoods = createCleanStarterFoods('a');
  await batchInsertFoodsRemote(created.id!, starterFoods);

  return created;
}

export async function joinCloudSpace(params: {
  space: SpaceConfig;
  slot: RoleId;
  nickname: string;
  avatar: string;
  themeColor: string;
  deviceId: string;
}): Promise<SpaceConfig> {
  const client = getSupabaseClient();
  if (!client || !params.space.id) throw new Error('空间信息不完整');
  const now = new Date().toISOString();
  const updatedProfiles: Record<RoleId, PartnerProfile> = {
    ...params.space.profiles,
    [params.slot]: {
      ...params.space.profiles[params.slot],
      role: params.slot,
      nickname: params.nickname.trim() || params.space.profiles[params.slot].nickname,
      avatar: params.avatar || params.space.profiles[params.slot].avatar,
      themeColor: params.themeColor || params.space.profiles[params.slot].themeColor,
      bound: true,
      deviceId: params.deviceId,
      status: {
        emoji: '🥰',
        label: '来陪你啦',
        updatedAt: now,
      },
    },
  };

  const { data, error } = await client
    .from('couple_spaces')
    .update({ profiles: updatedProfiles, updated_at: now })
    .eq('id', params.space.id)
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return mapSpaceRow(data as SpaceRow);
}

export interface FullSpaceBundle {
  config: SpaceConfig;
  chats: ChatMessage[];
  chatTableMissing: boolean;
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

const FALLBACK_CHECKIN_CAT = '__map_checkin__';
const FALLBACK_STICKER_CAT = '__sticker__';

function parseFallbackCheckinFromTodo(r: {
  id: string;
  title: string;
  target_date?: string | null;
  memory_photo?: string | null;
  memory_note?: string | null;
  created_by_slot: string;
  created_at: string;
}): MapCheckin | null {
  try {
    const parsed = JSON.parse(r.memory_note || '{}') as Partial<MapCheckin>;
    if (typeof parsed.lat !== 'number' || typeof parsed.lng !== 'number') return null;
    const photos = Array.isArray(parsed.photos)
      ? parsed.photos.filter(Boolean)
      : r.memory_photo
      ? [r.memory_photo]
      : [];
    return {
      id: r.id,
      creator: (r.created_by_slot as RoleId) || 'a',
      title: r.title,
      address: parsed.address || '',
      lat: parsed.lat,
      lng: parsed.lng,
      category: parsed.category || 'date',
      note: parsed.note || '',
      photos,
      date: r.target_date || parsed.date || r.created_at.slice(0, 10),
      createdAt: r.created_at,
    };
  } catch {
    return null;
  }
}

function inferCategory(row: { category?: string | null; tags?: unknown }): FoodCategory {
  if (row.category === 'drink' || row.category === 'food') return row.category;
  const tags = Array.isArray(row.tags) ? (row.tags as string[]) : [];
  return tags.some((t) => /奶茶|甜品|咖啡|果茶/.test(t)) ? 'drink' : 'food';
}

export async function fetchFullSpaceBundle(spaceId: string): Promise<FullSpaceBundle | null> {
  const client = getSupabaseClient();
  if (!client) return null;

  const [
    spaceRes,
    chatRes,
    moodRes,
    schRes,
    aptRes,
    ltrRes,
    foodRes,
    annRes,
    todoRes,
    checkinRes,
    stickerRes,
  ] = await Promise.all([
    client.from('couple_spaces').select('*').eq('id', spaceId).maybeSingle(),
    client
      .from('chat_messages')
      .select('*')
      .eq('space_id', spaceId)
      .order('created_at', { ascending: true })
      .limit(200),
    client
      .from('mood_records')
      .select('*')
      .eq('space_id', spaceId)
      .order('created_at', { ascending: false }),
    client.from('schedule_items').select('*').eq('space_id', spaceId),
    client
      .from('appointments')
      .select('*')
      .eq('space_id', spaceId)
      .order('created_at', { ascending: false }),
    client
      .from('letters')
      .select('*')
      .eq('space_id', spaceId)
      .order('created_at', { ascending: false }),
    client
      .from('food_items')
      .select('*')
      .eq('space_id', spaceId)
      .order('created_at', { ascending: false }),
    client.from('anniversaries').select('*').eq('space_id', spaceId),
    client
      .from('todo_items')
      .select('*')
      .eq('space_id', spaceId)
      .order('created_at', { ascending: false }),
    client
      .from('map_checkins')
      .select('*')
      .eq('space_id', spaceId)
      .order('created_at', { ascending: false }),
    client
      .from('custom_stickers')
      .select('*')
      .eq('space_id', spaceId)
      .order('created_at', { ascending: false }),
  ]);

  if (!spaceRes.data) return null;

  const chatTableMissing = Boolean(chatRes.error && isMissingTableError(chatRes.error));
  const checkinTableMissing = Boolean(checkinRes.error && isMissingTableError(checkinRes.error));
  const stickerTableMissing = Boolean(stickerRes.error && isMissingTableError(stickerRes.error));

  const rawTodos = todoRes.data || [];
  const normalTodos: TodoItem[] = [];
  const fallbackCheckins: MapCheckin[] = [];
  const fallbackStickers: CustomSticker[] = [];

  for (const r of rawTodos) {
    if (r.category === FALLBACK_CHECKIN_CAT) {
      const parsed = parseFallbackCheckinFromTodo(r);
      if (parsed) fallbackCheckins.push(parsed);
    } else if (r.category === FALLBACK_STICKER_CAT) {
      if (r.memory_photo) {
        fallbackStickers.push({
          id: r.id,
          url: r.memory_photo,
          createdBy: r.created_by_slot as RoleId,
          createdAt: r.created_at,
        });
      }
    } else {
      normalTodos.push({
        id: r.id,
        category: r.category,
        title: r.title,
        targetDate: r.target_date || undefined,
        completed: Boolean(r.completed),
        completedAt: r.completed_at || undefined,
        memoryPhoto: r.memory_photo || undefined,
        memoryNote: r.memory_note || undefined,
        createdBy: r.created_by_slot as RoleId,
      });
    }
  }

  const tableCheckins: MapCheckin[] = checkinTableMissing
    ? []
    : (checkinRes.data || []).map((r) => ({
        id: r.id,
        creator: r.creator_slot as RoleId,
        title: r.title,
        address: r.address || '',
        lat: Number(r.lat),
        lng: Number(r.lng),
        category: r.category || 'date',
        note: r.note || '',
        photos: Array.isArray(r.photos) ? r.photos : [],
        date: r.checkin_date || r.created_at.slice(0, 10),
        createdAt: r.created_at,
      }));

  const tableStickers: CustomSticker[] = stickerTableMissing
    ? []
    : (stickerRes.data || []).map((r) => ({
        id: r.id,
        url: r.url,
        createdBy: r.created_by_slot as RoleId,
        createdAt: r.created_at,
      }));

  // 合并专属表与降级表记录并按 ID 去重
  const checkinMap = new Map<string, MapCheckin>();
  for (const c of [...tableCheckins, ...fallbackCheckins]) {
    if (!checkinMap.has(c.id)) checkinMap.set(c.id, c);
  }
  const stickerMap = new Map<string, CustomSticker>();
  for (const s of [...tableStickers, ...fallbackStickers]) {
    if (!stickerMap.has(s.id)) stickerMap.set(s.id, s);
  }

  return {
    config: mapSpaceRow(spaceRes.data as SpaceRow),
    chatTableMissing,
    chats: chatTableMissing
      ? []
      : (chatRes.data || []).map((r) => ({
          id: r.id,
          sender: r.sender_slot as RoleId,
          type: r.msg_type,
          content: r.content || '',
          mediaUrl: r.media_url || undefined,
          metadata: r.metadata || {},
          isRead: Boolean(r.is_read),
          createdAt: r.created_at,
        })),
    moods: (moodRes.data || []).map((r) => ({
      id: r.id,
      date: r.date,
      author: r.author_slot as RoleId,
      mood: r.mood,
      note: r.note || '',
      createdAt: r.created_at,
    })),
    schedules: (schRes.data || []).map((r) => ({
      id: r.id,
      owner: r.owner_slot as RoleId,
      title: r.title,
      location: r.location || undefined,
      type: r.type,
      dayOfWeek: r.day_of_week ?? undefined,
      specificDate: r.specific_date ?? undefined,
      startTime: r.start_time,
      endTime: r.end_time,
    })),
    appointments: (aptRes.data || []).map((r) => ({
      id: r.id,
      creator: r.creator_slot as RoleId,
      date: r.date,
      startTime: r.start_time,
      endTime: r.end_time,
      location: r.location,
      activity: r.activity,
      note: r.note || undefined,
      status: r.status,
      rescheduleNote: r.reschedule_note || undefined,
      createdAt: r.created_at,
    })),
    letters: (ltrRes.data || []).map((r) => ({
      id: r.id,
      from: r.from_slot as RoleId,
      to: r.to_slot as RoleId,
      type: r.type,
      moodTag: r.mood_tag || undefined,
      title: r.title,
      content: r.content,
      isRead: Boolean(r.is_read),
      createdAt: r.created_at,
      replies: Array.isArray(r.replies) ? r.replies : [],
    })),
    foods: (foodRes.data || []).map((r) => ({
      id: r.id,
      name: r.name,
      category: inferCategory(r),
      place: r.place || undefined,
      tags: Array.isArray(r.tags) ? r.tags : [],
      note: r.note || undefined,
      addedBy: r.added_by_slot as RoleId,
    })),
    anniversaries: (annRes.data || []).map((r) => ({
      id: r.id,
      title: r.title,
      date: r.date,
      calendarType: r.calendar_type,
      lunarNote: r.lunar_note || undefined,
      countType: r.count_type,
      icon: r.icon || '💞',
    })),
    todos: normalTodos,
    checkins: Array.from(checkinMap.values()).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    ),
    stickers: Array.from(stickerMap.values()).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    ),
  };
}

// ---------- 云端同步更新（返回明确结果不吞错） ----------
export async function syncSpaceConfigRemote(
  spaceId: string,
  config: SpaceConfig
): Promise<{ ok: boolean; error?: string }> {
  const client = getSupabaseClient();
  if (!client || spaceId === 'local-space') return { ok: true };

  const basePayload = {
    secret_code: config.secretCode,
    space_name: config.spaceName,
    start_date: config.startDate,
    next_meet_date: config.nextMeetDate || null,
    next_meet_note: config.nextMeetNote || null,
    profiles: config.profiles,
    last_poke: config.lastPoke || null,
    peace_rules: config.peaceRules || [],
    updated_at: new Date().toISOString(),
  };

  // 先尝试写入包含 v2/v3 新字段的完整载荷；如果用户还没执行新版 SQL 补齐新列，逐级降级确保个人资料 100% 保存成功！
  const { error } = await client
    .from('couple_spaces')
    .update({
      ...basePayload,
      daily_answers: config.dailyAnswers || {},
      care_cycle: config.careCycle || null,
      period_times: config.periodTimes || null,
    })
    .eq('id', spaceId);

  if (error) {
    if (error.message?.includes('column') || error.code === 'PGRST204') {
      const retryV2 = await client
        .from('couple_spaces')
        .update({
          ...basePayload,
          daily_answers: config.dailyAnswers || {},
          care_cycle: config.careCycle || null,
        })
        .eq('id', spaceId);
      if (!retryV2.error) return { ok: true };
      const retry = await client.from('couple_spaces').update(basePayload).eq('id', spaceId);
      if (retry.error) return { ok: false, error: retry.error.message };
      return { ok: true };
    }
    return { ok: false, error: error.message };
  }
  return { ok: true };
}

// ---------- 聊天消息云端 CRUD ----------
export async function insertChatMessageRemote(
  spaceId: string,
  msg: ChatMessage
): Promise<{ ok: boolean; missingTable?: boolean; error?: string }> {
  const client = getSupabaseClient();
  if (!client || spaceId === 'local-space') return { ok: true };
  const { error } = await client.from('chat_messages').insert({
    id: msg.id,
    space_id: spaceId,
    sender_slot: msg.sender,
    msg_type: msg.type,
    content: msg.content,
    media_url: msg.mediaUrl || null,
    metadata: msg.metadata || {},
    is_read: msg.isRead,
    created_at: msg.createdAt,
  });
  if (error) {
    return {
      ok: false,
      missingTable: isMissingTableError(error),
      error: error.message,
    };
  }
  return { ok: true };
}

export async function markChatMessagesReadRemote(spaceId: string, senderSlot: RoleId) {
  const client = getSupabaseClient();
  if (!client || spaceId === 'local-space') return;
  await client
    .from('chat_messages')
    .update({ is_read: true })
    .eq('space_id', spaceId)
    .eq('sender_slot', senderSlot)
    .eq('is_read', false);
}

export async function deleteChatMessageRemote(spaceId: string, id: string) {
  const client = getSupabaseClient();
  if (!client || spaceId === 'local-space') return;
  await client.from('chat_messages').delete().eq('id', id).eq('space_id', spaceId);
}

// ---------- 其他业务表云端操作 ----------
export async function upsertMoodRemote(spaceId: string, record: MoodRecord) {
  const client = getSupabaseClient();
  if (!client || spaceId === 'local-space') return;
  await client.from('mood_records').upsert(
    {
      id: record.id,
      space_id: spaceId,
      date: record.date,
      author_slot: record.author,
      mood: record.mood,
      note: record.note,
      created_at: record.createdAt,
    },
    { onConflict: 'space_id,date,author_slot' }
  );
}

export async function insertScheduleRemote(spaceId: string, item: ScheduleItem) {
  const client = getSupabaseClient();
  if (!client || spaceId === 'local-space') return;
  await client.from('schedule_items').insert({
    id: item.id,
    space_id: spaceId,
    owner_slot: item.owner,
    title: item.title,
    location: item.location || null,
    type: item.type,
    day_of_week: item.dayOfWeek ?? null,
    specific_date: item.specificDate ?? null,
    start_time: item.startTime,
    end_time: item.endTime,
  });
}

export async function deleteScheduleRemote(spaceId: string, id: string) {
  const client = getSupabaseClient();
  if (!client || spaceId === 'local-space') return;
  await client.from('schedule_items').delete().eq('id', id).eq('space_id', spaceId);
}

export async function insertAppointmentRemote(spaceId: string, item: Appointment) {
  const client = getSupabaseClient();
  if (!client || spaceId === 'local-space') return;
  await client.from('appointments').insert({
    id: item.id,
    space_id: spaceId,
    creator_slot: item.creator,
    date: item.date,
    start_time: item.startTime,
    end_time: item.endTime,
    location: item.location,
    activity: item.activity,
    note: item.note || null,
    status: item.status,
    reschedule_note: item.rescheduleNote || null,
    created_at: item.createdAt,
  });
}

export async function updateAppointmentRemote(
  spaceId: string,
  id: string,
  patch: { status: Appointment['status']; rescheduleNote?: string }
) {
  const client = getSupabaseClient();
  if (!client || spaceId === 'local-space') return;
  await client
    .from('appointments')
    .update({ status: patch.status, reschedule_note: patch.rescheduleNote || null })
    .eq('id', id)
    .eq('space_id', spaceId);
}

export async function deleteAppointmentRemote(spaceId: string, id: string) {
  const client = getSupabaseClient();
  if (!client || spaceId === 'local-space') return;
  await client.from('appointments').delete().eq('id', id).eq('space_id', spaceId);
}

export async function insertLetterRemote(spaceId: string, item: Letter) {
  const client = getSupabaseClient();
  if (!client || spaceId === 'local-space') return;
  await client.from('letters').insert({
    id: item.id,
    space_id: spaceId,
    from_slot: item.from,
    to_slot: item.to,
    type: item.type,
    mood_tag: item.moodTag || null,
    title: item.title,
    content: item.content,
    is_read: item.isRead,
    replies: item.replies,
    created_at: item.createdAt,
  });
}

export async function updateLetterRemote(
  spaceId: string,
  id: string,
  patch: Partial<Pick<Letter, 'isRead' | 'replies'>>
) {
  const client = getSupabaseClient();
  if (!client || spaceId === 'local-space') return;
  const dbPatch: Record<string, unknown> = {};
  if (typeof patch.isRead === 'boolean') dbPatch.is_read = patch.isRead;
  if (patch.replies) dbPatch.replies = patch.replies;
  await client.from('letters').update(dbPatch).eq('id', id).eq('space_id', spaceId);
}

export async function insertFoodRemote(spaceId: string, item: FoodItem) {
  const client = getSupabaseClient();
  if (!client || spaceId === 'local-space') return;
  const row = {
    id: item.id,
    space_id: spaceId,
    name: item.name,
    category: item.category || 'food',
    place: item.place || null,
    tags: item.tags,
    note: item.note || null,
    added_by_slot: item.addedBy,
  };
  const { error } = await client.from('food_items').insert(row);
  if (error && (error.message?.includes('category') || error.code === 'PGRST204')) {
    const { category: _c, ...legacyRow } = row;
    await client.from('food_items').insert(legacyRow);
  }
}

export async function batchInsertFoodsRemote(spaceId: string, items: FoodItem[]) {
  const client = getSupabaseClient();
  if (!client || spaceId === 'local-space' || items.length === 0) return;
  const rows = items.map((item) => ({
    id: item.id,
    space_id: spaceId,
    name: item.name,
    category: item.category || 'food',
    place: item.place || null,
    tags: item.tags,
    note: item.note || null,
    added_by_slot: item.addedBy,
  }));
  const { error } = await client.from('food_items').upsert(rows, { onConflict: 'id' });
  if (error && (error.message?.includes('category') || error.code === 'PGRST204')) {
    const legacyRows = rows.map(({ category: _c, ...rest }) => rest);
    await client.from('food_items').upsert(legacyRows, { onConflict: 'id' });
  }
}

export async function deleteFoodRemote(spaceId: string, id: string) {
  const client = getSupabaseClient();
  if (!client || spaceId === 'local-space') return;
  await client.from('food_items').delete().eq('id', id).eq('space_id', spaceId);
}

export async function insertAnniversaryRemote(spaceId: string, item: Anniversary) {
  const client = getSupabaseClient();
  if (!client || spaceId === 'local-space') return;
  await client.from('anniversaries').insert({
    id: item.id,
    space_id: spaceId,
    title: item.title,
    date: item.date,
    calendar_type: item.calendarType,
    lunar_note: item.lunarNote || null,
    count_type: item.countType,
    icon: item.icon,
  });
}

export async function deleteAnniversaryRemote(spaceId: string, id: string) {
  const client = getSupabaseClient();
  if (!client || spaceId === 'local-space') return;
  await client.from('anniversaries').delete().eq('id', id).eq('space_id', spaceId);
}

export async function insertTodoRemote(spaceId: string, item: TodoItem) {
  const client = getSupabaseClient();
  if (!client || spaceId === 'local-space') return;
  await client.from('todo_items').insert({
    id: item.id,
    space_id: spaceId,
    category: item.category,
    title: item.title,
    target_date: item.targetDate || null,
    completed: item.completed,
    completed_at: item.completedAt || null,
    memory_photo: item.memoryPhoto || null,
    memory_note: item.memoryNote || null,
    created_by_slot: item.createdBy,
  });
}

export async function updateTodoRemote(spaceId: string, item: TodoItem) {
  const client = getSupabaseClient();
  if (!client || spaceId === 'local-space') return;
  await client
    .from('todo_items')
    .update({
      completed: item.completed,
      completed_at: item.completedAt || null,
      memory_photo: item.memoryPhoto || null,
      memory_note: item.memoryNote || null,
    })
    .eq('id', item.id)
    .eq('space_id', spaceId);
}

export async function deleteTodoRemote(spaceId: string, id: string) {
  const client = getSupabaseClient();
  if (!client || spaceId === 'local-space') return;
  await client.from('todo_items').delete().eq('id', id).eq('space_id', spaceId);
}

// ---------- 地图照片打卡云端 CRUD（无感降级兼容旧库） ----------
export async function insertCheckinRemote(spaceId: string, item: MapCheckin) {
  const client = getSupabaseClient();
  if (!client || spaceId === 'local-space') return;
  const { error } = await client.from('map_checkins').insert({
    id: item.id,
    space_id: spaceId,
    creator_slot: item.creator,
    title: item.title,
    address: item.address,
    lat: item.lat,
    lng: item.lng,
    category: item.category,
    note: item.note,
    photos: item.photos,
    checkin_date: item.date,
    created_at: item.createdAt,
  });
  if (error && isMissingTableError(error)) {
    await client.from('todo_items').insert({
      id: item.id,
      space_id: spaceId,
      category: FALLBACK_CHECKIN_CAT,
      title: item.title,
      target_date: item.date,
      completed: true,
      completed_at: item.date,
      memory_photo: item.photos[0] || null,
      memory_note: JSON.stringify({
        address: item.address,
        lat: item.lat,
        lng: item.lng,
        category: item.category,
        note: item.note,
        photos: item.photos,
        date: item.date,
      }),
      created_by_slot: item.creator,
      created_at: item.createdAt,
    });
  }
}

export async function updateCheckinRemote(spaceId: string, item: MapCheckin) {
  const client = getSupabaseClient();
  if (!client || spaceId === 'local-space') return;
  const { error } = await client
    .from('map_checkins')
    .update({
      title: item.title,
      address: item.address,
      note: item.note,
      photos: item.photos,
    })
    .eq('id', item.id)
    .eq('space_id', spaceId);
  if (error && isMissingTableError(error)) {
    await client
      .from('todo_items')
      .update({
        title: item.title,
        memory_photo: item.photos[0] || null,
        memory_note: JSON.stringify({
          address: item.address,
          lat: item.lat,
          lng: item.lng,
          category: item.category,
          note: item.note,
          photos: item.photos,
          date: item.date,
        }),
      })
      .eq('id', item.id)
      .eq('space_id', spaceId);
  }
}

export async function deleteCheckinRemote(spaceId: string, id: string) {
  const client = getSupabaseClient();
  if (!client || spaceId === 'local-space') return;
  const { error } = await client.from('map_checkins').delete().eq('id', id).eq('space_id', spaceId);
  if (error && isMissingTableError(error)) {
    await client.from('todo_items').delete().eq('id', id).eq('space_id', spaceId);
  }
}

// ---------- 自定义表情包云端 CRUD（无感降级兼容旧库） ----------
export async function insertStickerRemote(spaceId: string, item: CustomSticker) {
  const client = getSupabaseClient();
  if (!client || spaceId === 'local-space') return;
  const { error } = await client.from('custom_stickers').insert({
    id: item.id,
    space_id: spaceId,
    url: item.url,
    created_by_slot: item.createdBy,
    created_at: item.createdAt,
  });
  if (error && isMissingTableError(error)) {
    await client.from('todo_items').insert({
      id: item.id,
      space_id: spaceId,
      category: FALLBACK_STICKER_CAT,
      title: 'custom_sticker',
      completed: true,
      memory_photo: item.url,
      created_by_slot: item.createdBy,
      created_at: item.createdAt,
    });
  }
}

export async function deleteStickerRemote(spaceId: string, id: string) {
  const client = getSupabaseClient();
  if (!client || spaceId === 'local-space') return;
  const { error } = await client
    .from('custom_stickers')
    .delete()
    .eq('id', id)
    .eq('space_id', spaceId);
  if (error && isMissingTableError(error)) {
    await client.from('todo_items').delete().eq('id', id).eq('space_id', spaceId);
  }
}

export async function uploadStickerDataUrl(spaceId: string, dataUrl: string): Promise<string> {
  const client = getSupabaseClient();
  if (!client || spaceId === 'local-space' || !dataUrl.startsWith('data:image/')) {
    return dataUrl;
  }
  try {
    const blob = dataUrlToBlob(dataUrl);
    const ext = blob.type.includes('webp') ? 'webp' : blob.type.includes('png') ? 'png' : 'jpg';
    const path = `${spaceId}/sticker-${Date.now()}-${Math.random().toString(36).slice(2, 6)}.${ext}`;
    const { error } = await client.storage
      .from('couple-media')
      .upload(path, blob, { contentType: blob.type || 'image/webp', upsert: true });
    if (error) return dataUrl;
    const { data } = client.storage.from('couple-media').getPublicUrl(path);
    return data.publicUrl || dataUrl;
  } catch {
    return dataUrl;
  }
}

// ---------- 媒体上传（图片 / 视频 / 语音） ----------
export async function uploadMediaImage(
  spaceId: string,
  file: File,
  maxDim = 820
): Promise<string> {
  const dataUrl = await compressImageFile(file, maxDim, 0.8);
  const client = getSupabaseClient();
  if (!client || spaceId === 'local-space') return dataUrl;

  try {
    const blob = dataUrlToBlob(dataUrl);
    const path = `${spaceId}/img-${Date.now()}-${Math.random().toString(36).slice(2, 6)}.jpg`;
    const { error } = await client.storage
      .from('couple-media')
      .upload(path, blob, { contentType: 'image/jpeg', upsert: true });
    if (error) return dataUrl;
    const { data } = client.storage.from('couple-media').getPublicUrl(path);
    return data.publicUrl || dataUrl;
  } catch {
    return dataUrl;
  }
}

export async function uploadChatBinary(
  spaceId: string,
  blob: Blob,
  ext: string,
  contentType: string
): Promise<string> {
  const client = getSupabaseClient();
  if (client && spaceId !== 'local-space') {
    try {
      const path = `${spaceId}/chat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}.${ext}`;
      const { error } = await client.storage
        .from('couple-media')
        .upload(path, blob, { contentType, upsert: true });
      if (!error) {
        const { data } = client.storage.from('couple-media').getPublicUrl(path);
        if (data.publicUrl) return data.publicUrl;
      }
    } catch {
      // 降级为本地 DataURL
    }
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('读取媒体失败'));
    reader.onload = () => resolve(reader.result as string);
    reader.readAsDataURL(blob);
  });
}

// ---------- Realtime 实时通道（在线绿点 + 拍一拍/来信 + 聊天消息 + 正在输入 + WebRTC 通话信令） ----------
export interface RealtimeNotifyPayload {
  kind: 'poke' | 'letter' | 'appointment' | 'confirmed' | 'chat' | 'checkin';
  fromSlot: RoleId;
  message: string;
  chatMsg?: ChatMessage;
  letterId?: string;
  letterTitle?: string;
}

export function subscribeToSpaceRealtime(
  spaceId: string,
  mySlot: RoleId,
  callbacks: {
    onPartnerOnline: (online: boolean) => void;
    onDataChanged: () => void;
    onInstantNotify: (payload: RealtimeNotifyPayload) => void;
    onPartnerTyping: () => void;
    onCallSignal: (signal: CallSignalPayload) => void;
  }
): {
  channel: RealtimeChannel | null;
  sendNotify: (payload: RealtimeNotifyPayload) => void;
  sendTyping: () => void;
  sendCallSignal: (signal: CallSignalPayload) => void;
  unsubscribe: () => void;
} {
  const client = getSupabaseClient();
  if (!client || spaceId === 'local-space') {
    return {
      channel: null,
      sendNotify: () => {},
      sendTyping: () => {},
      sendCallSignal: () => {},
      unsubscribe: () => {},
    };
  }

  const partnerSlot: RoleId = mySlot === 'a' ? 'b' : 'a';
  const channel = client.channel(`couple_space_${spaceId}`, {
    config: { presence: { key: mySlot } },
  });

  channel
    .on('presence', { event: 'sync' }, () => {
      const state = channel.presenceState();
      callbacks.onPartnerOnline(Boolean(state[partnerSlot] && state[partnerSlot].length > 0));
    })
    .on('broadcast', { event: 'instant_notify' }, ({ payload }) => {
      const p = payload as RealtimeNotifyPayload;
      if (p && p.fromSlot !== mySlot) {
        callbacks.onInstantNotify(p);
      }
    })
    .on('broadcast', { event: 'typing' }, ({ payload }) => {
      if (payload?.fromSlot && payload.fromSlot !== mySlot) {
        callbacks.onPartnerTyping();
      }
    })
    .on('broadcast', { event: 'call_signal' }, ({ payload }) => {
      const sig = payload as CallSignalPayload;
      if (sig && sig.fromSlot !== mySlot) {
        callbacks.onCallSignal(sig);
      }
    })
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'couple_spaces', filter: `id=eq.${spaceId}` },
      () => callbacks.onDataChanged()
    );

  const subTables = [
    'chat_messages',
    'mood_records',
    'schedule_items',
    'appointments',
    'letters',
    'food_items',
    'anniversaries',
    'todo_items',
    'map_checkins',
    'custom_stickers',
  ];

  for (const table of subTables) {
    channel.on(
      'postgres_changes',
      { event: '*', schema: 'public', table, filter: `space_id=eq.${spaceId}` },
      () => callbacks.onDataChanged()
    );
  }

  channel.subscribe(async (status) => {
    if (status === 'SUBSCRIBED') {
      await channel.track({ slot: mySlot, onlineAt: new Date().toISOString() });
    }
  });

  return {
    channel,
    sendNotify: (payload) => {
      channel.send({ type: 'broadcast', event: 'instant_notify', payload }).catch(() => {});
    },
    sendTyping: () => {
      channel
        .send({ type: 'broadcast', event: 'typing', payload: { fromSlot: mySlot } })
        .catch(() => {});
    },
    sendCallSignal: (signal) => {
      channel.send({ type: 'broadcast', event: 'call_signal', payload: signal }).catch(() => {});
    },
    unsubscribe: () => {
      client.removeChannel(channel);
    },
  };
}
