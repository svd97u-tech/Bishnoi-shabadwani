create table if not exists pending_changes (
  id         text primary key,
  kind       text not null,
  summary    text not null,
  payload    jsonb not null,
  created_at timestamptz not null default now()
);

create index if not exists pending_changes_created_idx on pending_changes (created_at asc);
