-- QueueCare SA schema (Neon / PostgreSQL). Safe to run more than once.
create extension if not exists pgcrypto;

create table if not exists organisations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);

create table if not exists clinics (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organisations(id) on delete cascade,
  name text not null,
  slug text not null unique,
  address text not null default '',
  phone text not null default '',
  open_time time not null default '08:00',
  close_time time not null default '17:00',
  open_days int[] not null default '{1,2,3,4,5}',
  announcement text not null default 'Welcome. Please keep your queue number with you and watch this screen.',
  created_at timestamptz not null default now()
);

create table if not exists services (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinics(id) on delete cascade,
  name text not null,
  prefix text not null,
  room text not null default '',
  color text not null default 'blue',
  avg_minutes int not null default 15 check (avg_minutes between 1 and 240),
  slot_minutes int not null default 30 check (slot_minutes between 5 and 240),
  slot_capacity int not null default 1 check (slot_capacity between 1 and 50),
  active boolean not null default true,
  unique (clinic_id, prefix)
);

create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  org_id uuid references organisations(id) on delete cascade,
  clinic_id uuid references clinics(id) on delete set null,
  role text not null check (role in ('owner','staff','patient')),
  name text not null,
  title text not null default '',
  email text not null unique,
  phone text not null default '',
  password_hash text not null,
  sms_opt_in boolean not null default true,
  consented_at timestamptz,
  active boolean not null default true,
  token_version int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists appointments (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinics(id) on delete cascade,
  service_id uuid not null references services(id) on delete cascade,
  patient_id uuid references users(id) on delete set null,
  patient_name text not null,
  patient_phone text not null default '',
  starts_at timestamptz not null,
  status text not null default 'booked' check (status in ('booked','checked_in','completed','cancelled','missed')),
  reminder boolean not null default true,
  reminded_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists appointments_clinic_time on appointments (clinic_id, starts_at);
create index if not exists appointments_patient on appointments (patient_id, starts_at);

create table if not exists queue_counters (
  service_id uuid not null references services(id) on delete cascade,
  day date not null,
  last int not null default 0,
  primary key (service_id, day)
);

create table if not exists tickets (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinics(id) on delete cascade,
  service_id uuid not null references services(id) on delete cascade,
  appointment_id uuid references appointments(id) on delete set null,
  patient_id uuid references users(id) on delete set null,
  patient_name text not null,
  patient_phone text not null default '',
  day date not null,
  number int not null,
  code text not null,
  status text not null default 'waiting' check (status in ('waiting','called','serving','done','skipped','cancelled')),
  priority boolean not null default false,
  source text not null default 'walkin' check (source in ('walkin','appointment')),
  room text not null default '',
  served_by uuid references users(id) on delete set null,
  track_token text not null unique default encode(gen_random_bytes(16), 'hex'),
  recall_count int not null default 0,
  created_at timestamptz not null default now(),
  called_at timestamptz,
  started_at timestamptz,
  finished_at timestamptz,
  unique (service_id, day, number)
);
create index if not exists tickets_clinic_day on tickets (clinic_id, day, status);
create unique index if not exists tickets_one_per_appointment on tickets (appointment_id) where appointment_id is not null and status <> 'cancelled';

create table if not exists sms_messages (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid references clinics(id) on delete cascade,
  appointment_id uuid references appointments(id) on delete set null,
  patient_id uuid references users(id) on delete set null,
  phone text not null,
  body text not null,
  kind text not null,
  status text not null default 'queued',
  provider text not null default 'log',
  error text,
  created_at timestamptz not null default now()
);
create index if not exists sms_clinic on sms_messages (clinic_id, created_at desc);

create table if not exists rate_limits (
  key text primary key,
  count int not null,
  expires_at timestamptz not null
);
