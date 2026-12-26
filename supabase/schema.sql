-- =====================================================================
-- 拾光小窝 · 双人专属情侣 App 数据库与实时同步初始化脚本 (100% 幂等可重复运行)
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
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. 每日心情打卡表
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

-- 3. 双人课表与临时忙碌日程表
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

-- 4. 约会预约单表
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

-- 5. 邮局信件与信尾回信表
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

-- 6. 今天吃什么专属美食库表
create table if not exists public.food_items (
  id text primary key,
  space_id uuid not null references public.couple_spaces(id) on delete cascade,
  name text not null,
  place text,
  tags jsonb not null default '[]'::jsonb,
  note text,
  added_by_slot text not null,
  created_at timestamptz not null default now()
);

-- 7. 纪念日表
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

-- 8. 共同待办与回忆相册表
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

-- 索引
create index if not exists idx_mood_records_space on public.mood_records(space_id);
create index if not exists idx_schedule_items_space on public.schedule_items(space_id);
create index if not exists idx_appointments_space on public.appointments(space_id);
create index if not exists idx_letters_space on public.letters(space_id);
create index if not exists idx_food_items_space on public.food_items(space_id);
create index if not exists idx_anniversaries_space on public.anniversaries(space_id);
create index if not exists idx_todo_items_space on public.todo_items(space_id);

-- 开启行级安全策略 (RLS) —— 适用于双人私有独立 Supabase 实例 + 专属暗号隔离
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'couple_spaces',
    'mood_records',
    'schedule_items',
    'appointments',
    'letters',
    'food_items',
    'anniversaries',
    'todo_items'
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

-- 开启全部 8 张表的 Supabase Realtime 实时同步广播
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'couple_spaces',
    'mood_records',
    'schedule_items',
    'appointments',
    'letters',
    'food_items',
    'anniversaries',
    'todo_items'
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

-- 创建头像与回忆照片公开存储桶 couple-media 及读写策略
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
