-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- USERS
create table public.users (
  id uuid references auth.users not null primary key,
  display_name text,
  timezone text,
  ai_context text,
  subscription_tier text default 'free',
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.users enable row level security;
create policy "Users can view own profile" on users for select using (auth.uid() = id);
create policy "Users can update own profile" on users for update using (auth.uid() = id);

-- HABITS
create table public.habits (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references public.users not null default auth.uid(),
  title text not null,
  type text not null default 'boolean',
  frequency jsonb,
  reminder_time time,
  color text,
  status text default 'active',
  updated_at bigint not null,
  archived_at timestamp with time zone
);

alter table public.habits enable row level security;
create policy "Users can CRUD own habits" on habits for all using (auth.uid() = user_id);

-- CHECK_INS
create table public.check_ins (
  id text primary key, -- pattern: <habitId>_<dateStr>
  habit_id uuid not null references public.habits(id) on delete cascade,
  user_id uuid references public.users not null default auth.uid(),
  date_str text not null,
  value numeric default 1,
  note text,
  updated_at bigint not null,
  synced_at timestamp with time zone default timezone('utc'::text, now())
);

alter table public.check_ins enable row level security;
create policy "Users can CRUD own check-ins" on check_ins for all using (auth.uid() = user_id);

-- MOOD_LOGS
create table public.mood_logs (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references public.users not null default auth.uid(),
  date text not null,
  score int not null check (score >= 1 and score <= 5),
  note text,
  created_at timestamp with time zone default timezone('utc'::text, now())
);

alter table public.mood_logs enable row level security;
create policy "Users can CRUD own mood logs" on mood_logs for all using (auth.uid() = user_id);
