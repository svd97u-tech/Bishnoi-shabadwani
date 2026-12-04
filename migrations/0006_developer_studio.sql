create table if not exists site_config (
  key        text primary key,
  payload    jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists piece_overrides (
  kind       text not null,
  item_id    text not null,
  category   text not null default '',
  title      text not null,
  note       text not null default '',
  body       text not null,
  hidden     boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (kind, item_id)
);

insert into piece_overrides (kind, item_id, category, title, note, body, hidden, updated_at)
select 'mantra', mantra_id, category, title, note, body, hidden, updated_at
from mantra_overrides
on conflict (kind, item_id) do nothing;
