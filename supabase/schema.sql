-- ============================================================
-- DesignAI Studio - Supabase PostgreSQL Schema & RLS Policies
-- ============================================================

create extension if not exists "pgcrypto";

-- 1. Users table (mirrors auth.users)
create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  created_at timestamptz not null default now()
);

-- 2. Projects table
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  project_name text not null,
  canvas_data jsonb not null default '{}'::jsonb,
  thumbnail_url text,
  width integer not null default 1080,
  height integer not null default 1080,
  category text not null default 'Social Media',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Chat History table
create table if not exists public.chat_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  message text not null,
  created_at timestamptz not null default now()
);

-- 4. Assets table
create table if not exists public.assets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  asset_url text not null,
  asset_type text not null,
  created_at timestamptz not null default now()
);

-- Enable Row Level Security on all user tables
alter table public.users enable row level security;
alter table public.projects enable row level security;
alter table public.chat_history enable row level security;
alter table public.assets enable row level security;

-- RLS Policies: Users can only access their own records
create policy "Users can view own profile"
  on public.users for select
  using (auth.uid() = id);

create policy "Users can insert own profile"
  on public.users for insert
  with check (auth.uid() = id);

create policy "Users can manage own projects"
  on public.projects for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can manage own chat history"
  on public.chat_history for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can manage own assets"
  on public.assets for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Automatic profile creation trigger on Supabase Auth signup
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.users (id, email)
  values (new.id, new.email)
  on conflict (id) do nothing;
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
