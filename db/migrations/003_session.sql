-- only the hash of a session token is stored
create table session (
  token_hash text primary key,
  patient_id text not null references account (patient_id) on delete cascade,
  expires_at timestamptz not null,
  last_seen  timestamptz not null default now()
);
