create table if not exists mantra_overrides (
  mantra_id  text primary key,
  category   text not null,
  title      text not null,
  note       text not null default '',
  body       text not null,
  hidden     boolean not null default false,
  updated_at timestamptz not null default now()
);
