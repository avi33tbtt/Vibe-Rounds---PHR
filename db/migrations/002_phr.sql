-- the signed-in person; patient_id is the PHR's own id, the EMR never sends one
create table account (
  patient_id    text primary key,
  username      text not null unique,
  password_hash text not null,
  failed_count  integer not null default 0,
  locked_until  timestamptz,
  created_at    timestamptz not null default now()
);

-- the EMR token is encrypted with PHR_DATA_KEY
create table emr_link (
  patient_id text primary key references account (patient_id) on delete cascade,
  token      text not null,
  expires_at timestamptz not null,
  linked_at  timestamptz not null default now()
);

create table form_version (
  form_id    text not null,
  version    text not null,
  title      text not null,
  definition jsonb not null,
  primary key (form_id, version)
);

create table assigned_task (
  patient_id    text not null references account (patient_id) on delete cascade,
  assignment_id integer not null,
  form_id       text not null,
  version       text not null,
  frequency     text not null,
  start_date    date not null,
  end_date      date,
  field         jsonb not null,
  stopped_at    timestamptz,
  primary key (patient_id, assignment_id)
);

-- entry_id stays the same however often an entry is sent
create table outbox (
  entry_id      uuid primary key,
  patient_id    text not null references account (patient_id) on delete cascade,
  assignment_id integer not null,
  entry         jsonb not null,
  status        text not null default 'waiting' check (status in ('waiting', 'sent', 'rejected')),
  reason        text,
  created_at    timestamptz not null default now(),
  sent_at       timestamptz
);

create table audit_log (
  id         bigserial primary key,
  at         timestamptz not null default now(),
  patient_id text,
  action     text not null,
  detail     jsonb
);
create function audit_log_is_append_only() returns trigger language plpgsql as $$
begin
  raise exception 'the audit log cannot be changed';
end $$;
create trigger audit_log_no_change before update or delete or truncate on audit_log
  for each statement execute function audit_log_is_append_only();
