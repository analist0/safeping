-- SafePing Supabase Schema
-- Run this in Supabase SQL Editor: https://supabase.com/dashboard/project/nveqdvgykitrtzlkaqat/sql

-- ============ Tables ============

create table if not exists users (
  id serial primary key,
  name varchar(100) not null,
  phone varchar(20) unique not null,
  device_token varchar(500),
  avatar_url text,
  created_at timestamp with time zone default now()
);

create table if not exists families (
  id serial primary key,
  family_name varchar(100) not null,
  invite_code varchar(10) unique,
  created_at timestamp with time zone default now()
);

create table if not exists family_members (
  id serial primary key,
  family_id integer references families(id) on delete cascade,
  user_id integer references users(id) on delete cascade,
  role varchar(10) default 'member',
  joined_at timestamp with time zone default now(),
  unique(family_id, user_id)
);

create table if not exists status_logs (
  id serial primary key,
  user_id integer references users(id) on delete cascade,
  status varchar(20) not null,
  location text,
  latitude float,
  longitude float,
  notes text,
  timestamp timestamp with time zone default now()
);

create index if not exists idx_status_logs_user_time on status_logs(user_id, timestamp desc);

create table if not exists alerts (
  id serial primary key,
  location text not null,
  latitude float,
  longitude float,
  title text,
  description text,
  severity varchar(20) default 'medium',
  active boolean default true,
  source varchar(50) default 'worker',
  external_id varchar(100) unique,
  timestamp timestamp with time zone default now(),
  expires_at timestamp with time zone
);

create index if not exists idx_alerts_active on alerts(active, timestamp desc);

-- ============ Row Level Security ============

alter table users enable row level security;
alter table families enable row level security;
alter table family_members enable row level security;
alter table status_logs enable row level security;
alter table alerts enable row level security;

-- Allow public read (dashboard is public)
create policy "public read users"        on users        for select using (true);
create policy "public read families"     on families     for select using (true);
create policy "public read members"      on family_members for select using (true);
create policy "public read status_logs"  on status_logs  for select using (true);
create policy "public read alerts"       on alerts       for select using (true);

-- Allow service role full access (backend uses service key)
create policy "service write users"       on users        for all using (auth.role() = 'service_role');
create policy "service write families"    on families     for all using (auth.role() = 'service_role');
create policy "service write members"     on family_members for all using (auth.role() = 'service_role');
create policy "service write status_logs" on status_logs  for all using (auth.role() = 'service_role');
create policy "service write alerts"      on alerts       for all using (auth.role() = 'service_role');

-- ============ Realtime ============

-- Enable realtime for these tables (instant frontend updates)
alter publication supabase_realtime add table status_logs;
alter publication supabase_realtime add table alerts;
