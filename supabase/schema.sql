-- =====================================================================
-- 拾光小窝 v2.0 · 双人专属情侣 App 全量数据库与实时同步脚本 (100% 幂等可重复运行)
-- 使用方式：打开 Supabase 控制台 -> SQL Editor -> New Query -> 全选粘贴并点击 Run
-- =====================================================================

-- 1. 双人私密空间主表
create table if not exists public.couple_spaces (
  id uuid primary key default gen_random_uuid(),
  secret_code text unique not null,
  space_name text not null default '拾光小窝',
  start_date text not null,
  next_meet_date text,
  next_meet_note text,
  profiles jsonb not null default '{}'::jsonb,
  last_poke jsonb,
  peace_rules jsonb not null default '[]'::jsonb,
  daily_answers jsonb not null default '{}'::jsonb,
  care_cycle jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 兼容从 v1/v2 平滑升级：幂等补齐新列
alter table public.couple_spaces add column if not exists daily_answers jsonb not null default '{}'::jsonb;
alter table public.couple_spaces add column if not exists care_cycle jsonb;
alter table public.couple_spaces add column if not exists period_times jsonb;

-- 2. 实时聊天消息表 (v2 新增：文字/图片/视频/语音/位置/通话记录)
create table if not exists public.chat_messages (
  id text primary key,
  space_id uuid not null references public.couple_spaces(id) on delete cascade,
  sender_slot text not null,
  msg_type text not null default 'text',
  content text not null default '',
  media_url text,
  metadata jsonb not null default '{}'::jsonb,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

-- 3. 每日心情打卡表
create table if not exists public.mood_records (
  id text primary key,
  space_id uuid not null references public.couple_spaces(id) on delete cascade,
  date text not null,
  author_slot text not null,
  mood text not null,
  note text not null default '',
  created_at timestamptz not null default now(),
  unique (space_id, date, author_slot)
);

-- 4. 双人课表与临时忙碌日程表
create table if not exists public.schedule_items (
  id text primary key,
  space_id uuid not null references public.couple_spaces(id) on delete cascade,
  owner_slot text not null,
  title text not null,
  location text,
  type text not null,
  day_of_week int,
  specific_date text,
  start_time text not null,
  end_time text not null,
  created_at timestamptz not null default now()
);

-- 5. 约会预约单表
create table if not exists public.appointments (
  id text primary key,
  space_id uuid not null references public.couple_spaces(id) on delete cascade,
  creator_slot text not null,
  date text not null,
  start_time text not null,
  end_time text not null,
  location text not null,
  activity text not null,
  note text,
  status text not null default 'pending',
  reschedule_note text,
  created_at timestamptz not null default now()
);

-- 6. 信封信件与信尾回信表
create table if not exists public.letters (
  id text primary key,
  space_id uuid not null references public.couple_spaces(id) on delete cascade,
  from_slot text not null,
  to_slot text not null,
  type text not null,
  mood_tag text,
  title text not null,
  content text not null,
  is_read boolean not null default false,
  replies jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

-- 7. 今天吃什么专属美食与奶茶库表
create table if not exists public.food_items (
  id text primary key,
  space_id uuid not null references public.couple_spaces(id) on delete cascade,
  name text not null,
  category text not null default 'food',
  place text,
  tags jsonb not null default '[]'::jsonb,
  note text,
  added_by_slot text not null,
  created_at timestamptz not null default now()
);

-- 兼容从 v1 平滑升级：幂等补齐美食/奶茶大类列
alter table public.food_items add column if not exists category text not null default 'food';

-- 8. 纪念日表
create table if not exists public.anniversaries (
  id text primary key,
  space_id uuid not null references public.couple_spaces(id) on delete cascade,
  title text not null,
  date text not null,
  calendar_type text not null default 'solar',
  lunar_note text,
  count_type text not null default 'countdown',
  icon text not null default '💞',
  created_at timestamptz not null default now()
);

-- 9. 共同待办与回忆相册表
create table if not exists public.todo_items (
  id text primary key,
  space_id uuid not null references public.couple_spaces(id) on delete cascade,
  category text not null,
  title text not null,
  target_date text,
  completed boolean not null default false,
  completed_at text,
  memory_photo text,
  memory_note text,
  created_by_slot text not null,
  created_at timestamptz not null default now()
);

-- 10. 地图照片打卡表 (v3 新增：支持把多张照片存进打卡地点)
create table if not exists public.map_checkins (
  id text primary key,
  space_id uuid not null references public.couple_spaces(id) on delete cascade,
  creator_slot text not null,
  title text not null,
  address text not null default '',
  lat double precision not null,
  lng double precision not null,
  category text not null default 'date',
  note text not null default '',
  photos jsonb not null default '[]'::jsonb,
  checkin_date text not null,
  created_at timestamptz not null default now()
);

-- 11. 聊天自定义图片表情包表 (v3 新增)
create table if not exists public.custom_stickers (
  id text primary key,
  space_id uuid not null references public.couple_spaces(id) on delete cascade,
  url text not null,
  created_by_slot text not null,
  created_at timestamptz not null default now()
);

-- 索引
create index if not exists idx_chat_messages_space_time on public.chat_messages(space_id, created_at);
create index if not exists idx_mood_records_space on public.mood_records(space_id);
create index if not exists idx_schedule_items_space on public.schedule_items(space_id);
create index if not exists idx_appointments_space on public.appointments(space_id);
create index if not exists idx_letters_space on public.letters(space_id);
create index if not exists idx_food_items_space on public.food_items(space_id);
create index if not exists idx_anniversaries_space on public.anniversaries(space_id);
create index if not exists idx_todo_items_space on public.todo_items(space_id);
create index if not exists idx_map_checkins_space on public.map_checkins(space_id);
create index if not exists idx_custom_stickers_space on public.custom_stickers(space_id);

-- 开启行级安全策略 (RLS) 与 replica identity full
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'couple_spaces',
    'chat_messages',
    'mood_records',
    'schedule_items',
    'appointments',
    'letters',
    'food_items',
    'anniversaries',
    'todo_items',
    'map_checkins',
    'custom_stickers'
  ]
  loop
    execute format('alter table public.%I enable row level security', tbl);
    execute format('drop policy if exists "couple_private_all" on public.%I', tbl);
    execute format(
      'create policy "couple_private_all" on public.%I for all to anon, authenticated using (true) with check (true)',
      tbl
    );
    execute format('alter table public.%I replica identity full', tbl);
  end loop;
end $$;

-- 开启全部 11 张表的 Supabase Realtime 实时同步广播
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'couple_spaces',
    'chat_messages',
    'mood_records',
    'schedule_items',
    'appointments',
    'letters',
    'food_items',
    'anniversaries',
    'todo_items',
    'map_checkins',
    'custom_stickers'
  ]
  loop
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = tbl
    ) then
      execute format('alter publication supabase_realtime add table public.%I', tbl);
    end if;
  end loop;
end $$;

-- 创建头像、聊天音视频图片与回忆照片公开存储桶 couple-media 及读写策略
insert into storage.buckets (id, name, public)
values ('couple-media', 'couple-media', true)
on conflict (id) do update set public = true;

drop policy if exists "couple_media_select" on storage.objects;
create policy "couple_media_select"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'couple-media');

drop policy if exists "couple_media_insert" on storage.objects;
create policy "couple_media_insert"
  on storage.objects for insert
  to anon, authenticated
  with check (bucket_id = 'couple-media');

drop policy if exists "couple_media_update" on storage.objects;
create policy "couple_media_update"
  on storage.objects for update
  to anon, authenticated
  using (bucket_id = 'couple-media');

drop policy if exists "couple_media_delete" on storage.objects;
create policy "couple_media_delete"
  on storage.objects for delete
  to anon, authenticated
  using (bucket_id = 'couple-media');
