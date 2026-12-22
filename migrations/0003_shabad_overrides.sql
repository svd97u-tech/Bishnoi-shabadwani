create table if not exists shabad_overrides (
  shabad_id  integer primary key,
  opening    text not null,
  body       text not null,
  updated_at timestamptz not null default now()
);
