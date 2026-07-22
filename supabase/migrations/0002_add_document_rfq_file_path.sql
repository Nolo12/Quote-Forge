alter table public.documents
add column if not exists rfq_file_path text;

create index if not exists documents_user_rfq_file_path_idx
on public.documents (user_id, rfq_file_path)
where rfq_file_path is not null;
