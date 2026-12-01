-- Engine support: pending fee, inbound pointer, RFC message ids, tick lock.
alter table invitations
  add column pending_fee numeric,
  add column last_inbound_message_id text,
  add column reminded_at timestamptz,
  add constraint pending_fee_within_cap check (pending_fee is null or pending_fee <= max_fee);

alter table messages add column rfc_message_id text;
create index messages_invitation_idx on messages (invitation_id, created_at);

create table tick_lock (id int primary key check (id = 1), locked_until timestamptz not null default 'epoch');
insert into tick_lock (id) values (1);
alter table tick_lock enable row level security;

revoke all on all tables in schema public from anon, authenticated;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
