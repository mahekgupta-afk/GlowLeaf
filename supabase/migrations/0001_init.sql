-- Glowleaf outreach schema (plan section 6.1). RLS on, no anon policies: only the server's service role touches data.
create table gmail_connections (
  id uuid primary key default gen_random_uuid(),
  account_email text not null unique,
  refresh_token_enc text not null,
  scopes text[] not null,
  status text not null default 'active',
  last_ok_at timestamptz, created_at timestamptz default now()
);
create table runs (
  id uuid primary key default gen_random_uuid(),
  status text not null default 'in_progress',
  source_filename text, storage_path text,
  invitation_count int not null,
  created_at timestamptz default now(), completed_at timestamptz
);
create table invitations (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references runs on delete cascade,
  invite_id text not null,
  creator_id text not null, creator_name text, creator_email text not null,
  campaign text, product text, deliverables text, posting_deadline date,
  manager_email text not null,
  standard_fee numeric not null, max_fee numeric not null,
  status text not null default 'QUEUED',
  final_status text check (final_status in ('CONFIRMED','DECLINED','NO_RESPONSE','ESCALATED')),
  agreed_fee numeric,
  gmail_thread_id text,
  reminder_count int not null default 0,
  clarification_count int not null default 0,
  counter_sent boolean not null default false,
  opted_out boolean not null default false,
  escalation_reason text, escalation_sent_at timestamptz,
  invited_at timestamptz, last_outbound_at timestamptz, last_inbound_at timestamptz,
  version int not null default 0,
  unique (run_id, invite_id),
  check (standard_fee <= max_fee),
  check (agreed_fee is null or agreed_fee <= max_fee)
);
create table messages (
  id uuid primary key default gen_random_uuid(),
  invitation_id uuid references invitations on delete cascade,
  direction text check (direction in ('out','in')),
  kind text,
  gmail_message_id text unique, gmail_thread_id text,
  subject text, body text, classification jsonb, decision jsonb,
  created_at timestamptz default now()
);
create table outbound_dedupe (key text primary key, created_at timestamptz default now());
create table summaries (
  run_id uuid references runs on delete cascade, manager_email text,
  sent_at timestamptz, gmail_message_id text,
  primary key (run_id, manager_email)
);
create table audit_log (id bigserial primary key, invitation_id uuid, event text, payload jsonb, at timestamptz default now());

alter table gmail_connections enable row level security;
alter table runs enable row level security;
alter table invitations enable row level security;
alter table messages enable row level security;
alter table outbound_dedupe enable row level security;
alter table summaries enable row level security;
alter table audit_log enable row level security;

-- Only the server (service role) may use these tables. Works whether or not Supabase auto-grants API access.
revoke all on all tables in schema public from anon, authenticated;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
