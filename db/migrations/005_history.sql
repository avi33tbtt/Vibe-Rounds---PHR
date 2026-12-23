-- the PHR's copy of what the clinic holds from this patient, one row per entry id whatever the channel
create table history_entry (
  patient_id    text not null references account (patient_id) on delete cascade,
  entry_id      text not null,
  assignment_id integer not null,
  channel       text not null,
  label         text not null,
  value         jsonb not null,
  unit          text,
  effective     timestamptz not null,
  struck        boolean not null default false,
  primary key (patient_id, entry_id)
);
