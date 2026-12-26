import { createClient, type RealtimeChannel, type SupabaseClient } from '@supabase/supabase-js';
import type {
  Anniversary,
  Appointment,
  CloudConfig,
  FoodItem,
  Letter,
  MoodRecord,
  PartnerProfile,
  PeaceRule,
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

// 内置安全公开客户端连接配置（仅 Publishable Key，绝不含 Secret Key），
// 让免配 Secrets 打包出的 APK 与线上页面开箱即连云端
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
    realtime: { params: { eventsPerSecond: 10 } },
  });
  cachedKeySignature = sig;
  return cachedClient;
}

export function saveCloudConfig(cfg: CloudConfig | null) {
  storageService.saveCloudConfig(cfg);
  cachedClient = null;
  cachedKeySignature = '';
}

export async function testCloudConnection(): Promise<{ ok: boolean; message: string }> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, message: '尚未填写 Supabase URL 与 Anon Key' };
  try {
    const { error } = await client.from('couple_spaces').select('id').limit(1);
    if (error) {
      if (
        error.code === 'PGRST205' ||
        error.code === '42P01' ||
        error.message.includes('Could not find the table') ||
        error.message.includes('relation')
      ) {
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
}

function mapSpaceRow(row: SpaceRow): SpaceConfig {
  const defaultA: PartnerProfile = {
    role: 'a',
    nickname: '成员A',
    avatar: '🧸',
    themeColor: '#7CA5C8',
    bound: false,
    status: { emoji: '✨', label: '在线中', updatedAt: new Date().toISOString() },
  };
  const defaultB: PartnerProfile = {
    role: 'b',
    nickname: '等待TA加入',
    avatar: '🌻',
    themeColor: '#E5989B',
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
    if (
      error.code === 'PGRST205' ||
      error.code === '42P01' ||
      error.message.includes('Could not find the table') ||
      error.message.includes('relation')
    ) {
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
  const partnerColor = params.themeColor === '#7CA5C8' ? '#E5989B' : '#7CA5C8';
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
  if (error) {
    if (
      error.code === 'PGRST205' ||
      error.code === '42P01' ||
      error.message.includes('Could not find the table') ||
      error.message.includes('relation')
    ) {
      throw new Error(
        '云端服务器已连通！请先在 Supabase 控制台 SQL Editor 粘贴运行 supabase/schema.sql 建表'
      );
    }
    throw new Error(error.message);
  }

  const created = mapSpaceRow(data as SpaceRow);

  // 为真实新空间初始化实用美食库（保持心情/书信/课表干净空白等待两人真实书写）
  const starterFoods = createCleanStarterFoods('a');
  await client.from('food_items').insert(
    starterFoods.map((f) => ({
      id: f.id,
      space_id: created.id,
      name: f.name,
      place: f.place || null,
      tags: f.tags,
      note: f.note || null,
      added_by_slot: f.addedBy,
    }))
  );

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
  if (error) {
    if (
      error.code === 'PGRST205' ||
      error.code === '42P01' ||
      error.message.includes('Could not find the table') ||
      error.message.includes('relation')
    ) {
      throw new Error(
        '云端服务器已连通！请先在 Supabase 控制台 SQL Editor 粘贴运行 supabase/schema.sql 建表'
      );
    }
    throw new Error(error.message);
  }
  return mapSpaceRow(data as SpaceRow);
}

export interface FullSpaceBundle {
  config: SpaceConfig;
  moods: MoodRecord[];
  schedules: ScheduleItem[];
  appointments: Appointment[];
  letters: Letter[];
  foods: FoodItem[];
  anniversaries: Anniversary[];
  todos: TodoItem[];
}

export async function fetchFullSpaceBundle(spaceId: string): Promise<FullSpaceBundle | null> {
  const client = getSupabaseClient();
  if (!client) return null;

  const [spaceRes, moodRes, schRes, aptRes, ltrRes, foodRes, annRes, todoRes] =
    await Promise.all([
      client.from('couple_spaces').select('*').eq('id', spaceId).maybeSingle(),
      client.from('mood_records').select('*').eq('space_id', spaceId).order('created_at', { ascending: false }),
      client.from('schedule_items').select('*').eq('space_id', spaceId),
      client.from('appointments').select('*').eq('space_id', spaceId).order('created_at', { ascending: false }),
      client.from('letters').select('*').eq('space_id', spaceId).order('created_at', { ascending: false }),
      client.from('food_items').select('*').eq('space_id', spaceId).order('created_at', { ascending: false }),
      client.from('anniversaries').select('*').eq('space_id', spaceId),
      client.from('todo_items').select('*').eq('space_id', spaceId).order('created_at', { ascending: false }),
    ]);

  if (!spaceRes.data) return null;

  return {
    config: mapSpaceRow(spaceRes.data as SpaceRow),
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
    todos: (todoRes.data || []).map((r) => ({
      id: r.id,
      category: r.category,
      title: r.title,
      targetDate: r.target_date || undefined,
      completed: Boolean(r.completed),
      completedAt: r.completed_at || undefined,
      memoryPhoto: r.memory_photo || undefined,
      memoryNote: r.memory_note || undefined,
      createdBy: r.created_by_slot as RoleId,
    })),
  };
}

// ---------- 云端增删改 ----------
export async function syncSpaceConfigRemote(spaceId: string, config: SpaceConfig) {
  const client = getSupabaseClient();
  if (!client || spaceId === 'local-space') return;
  await client
    .from('couple_spaces')
    .update({
      secret_code: config.secretCode,
      space_name: config.spaceName,
      start_date: config.startDate,
      next_meet_date: config.nextMeetDate || null,
      next_meet_note: config.nextMeetNote || null,
      profiles: config.profiles,
      last_poke: config.lastPoke || null,
      peace_rules: config.peaceRules || [],
      updated_at: new Date().toISOString(),
    })
    .eq('id', spaceId);
}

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
    .update({
      status: patch.status,
      reschedule_note: patch.rescheduleNote || null,
    })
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
  await client.from('food_items').insert({
    id: item.id,
    space_id: spaceId,
    name: item.name,
    place: item.place || null,
    tags: item.tags,
    note: item.note || null,
    added_by_slot: item.addedBy,
  });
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

/**
 * 统一图片压缩与云端 Storage 上传（如果未配云端或桶权限受限，自动无缝回退为压缩 DataURL）
 */
export async function uploadMediaImage(
  spaceId: string,
  file: File,
  maxDim = 720
): Promise<string> {
  const dataUrl = await compressImageFile(file, maxDim, 0.78);
  const client = getSupabaseClient();
  if (!client || spaceId === 'local-space') return dataUrl;

  try {
    const blob = dataUrlToBlob(dataUrl);
    const path = `${spaceId}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.jpg`;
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

export interface RealtimeNotifyPayload {
  kind: 'poke' | 'letter' | 'appointment' | 'confirmed';
  fromSlot: RoleId;
  message: string;
}

export function subscribeToSpaceRealtime(
  spaceId: string,
  mySlot: RoleId,
  callbacks: {
    onPartnerOnline: (online: boolean) => void;
    onDataChanged: () => void;
    onInstantNotify: (payload: RealtimeNotifyPayload) => void;
  }
): {
  channel: RealtimeChannel | null;
  sendNotify: (payload: RealtimeNotifyPayload) => void;
  unsubscribe: () => void;
} {
  const client = getSupabaseClient();
  if (!client || spaceId === 'local-space') {
    return { channel: null, sendNotify: () => {}, unsubscribe: () => {} };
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
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'couple_spaces', filter: `id=eq.${spaceId}` },
      () => callbacks.onDataChanged()
    );

  const subTables = [
    'mood_records',
    'schedule_items',
    'appointments',
    'letters',
    'food_items',
    'anniversaries',
    'todo_items',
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
    unsubscribe: () => {
      client.removeChannel(channel);
    },
  };
}
