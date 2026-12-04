alter table shared_texts add column if not exists sub_category text not null default '';
alter table shared_texts add column if not exists note text not null default '';
