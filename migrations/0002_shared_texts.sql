create table if not exists shared_texts (
  id         serial primary key,
  category   text not null,
  title      text not null,
  body       text not null,
  created_at timestamptz not null default now()
);

create index if not exists shared_texts_category_idx on shared_texts (category, id desc);
