create table if not exists public.sbd_templates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  storage_path text not null,
  detected_fields jsonb not null default '[]'::jsonb,
  field_mapping jsonb not null default '{}'::jsonb,
  overlay_mapping jsonb not null default '{}'::jsonb,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint sbd_templates_detected_fields_array check (jsonb_typeof(detected_fields) = 'array'),
  constraint sbd_templates_field_mapping_object check (jsonb_typeof(field_mapping) = 'object'),
  constraint sbd_templates_overlay_mapping_object check (jsonb_typeof(overlay_mapping) = 'object')
);

create table if not exists public.document_sbd_attachments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  document_id uuid not null references public.documents(id) on delete cascade,
  sbd_template_id uuid not null references public.sbd_templates(id) on delete restrict,
  bidder_name text,
  undersigned_name text,
  signed_date date,
  signature_image_path text,
  generated_metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint document_sbd_generated_metadata_object check (jsonb_typeof(generated_metadata) = 'object')
);

create unique index if not exists document_sbd_attachments_document_idx on public.document_sbd_attachments (document_id);
create index if not exists sbd_templates_user_active_idx on public.sbd_templates (user_id, is_active, created_at desc);
create index if not exists document_sbd_attachments_user_document_idx on public.document_sbd_attachments (user_id, document_id);

alter table public.sbd_templates enable row level security;
alter table public.document_sbd_attachments enable row level security;

create policy "sbd_templates_select_own" on public.sbd_templates for select using (user_id = auth.uid());
create policy "sbd_templates_insert_own" on public.sbd_templates for insert with check (user_id = auth.uid());
create policy "sbd_templates_update_own" on public.sbd_templates for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "sbd_templates_delete_own" on public.sbd_templates for delete using (user_id = auth.uid());

create policy "document_sbd_attachments_select_own" on public.document_sbd_attachments for select using (user_id = auth.uid());
create policy "document_sbd_attachments_insert_own" on public.document_sbd_attachments for insert with check (user_id = auth.uid());
create policy "document_sbd_attachments_update_own" on public.document_sbd_attachments for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "document_sbd_attachments_delete_own" on public.document_sbd_attachments for delete using (user_id = auth.uid());

create trigger touch_sbd_templates_updated_at before update on public.sbd_templates for each row execute function public.touch_updated_at();
create trigger touch_document_sbd_attachments_updated_at before update on public.document_sbd_attachments for each row execute function public.touch_updated_at();

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('sbd-templates', 'sbd-templates', false, 15728640, array['application/pdf']),
  ('sbd-signatures', 'sbd-signatures', false, 5242880, array['image/png','image/jpeg'])
on conflict (id) do nothing;

create policy "sbd_templates_storage_select_own" on storage.objects for select
  using (bucket_id = 'sbd-templates' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "sbd_templates_storage_insert_own" on storage.objects for insert
  with check (bucket_id = 'sbd-templates' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "sbd_templates_storage_update_own" on storage.objects for update
  using (bucket_id = 'sbd-templates' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'sbd-templates' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "sbd_templates_storage_delete_own" on storage.objects for delete
  using (bucket_id = 'sbd-templates' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "sbd_signatures_storage_select_own" on storage.objects for select
  using (bucket_id = 'sbd-signatures' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "sbd_signatures_storage_insert_own" on storage.objects for insert
  with check (bucket_id = 'sbd-signatures' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "sbd_signatures_storage_update_own" on storage.objects for update
  using (bucket_id = 'sbd-signatures' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'sbd-signatures' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "sbd_signatures_storage_delete_own" on storage.objects for delete
  using (bucket_id = 'sbd-signatures' and (storage.foldername(name))[1] = auth.uid()::text);
