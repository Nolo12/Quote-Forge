create extension if not exists pgcrypto;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  email text,
  avatar_url text,
  default_vat_rate numeric(5,2) not null default 15.00,
  currency text not null default 'ZAR',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.letterhead_templates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  logo_path text,
  source_file_path text,
  company_name text,
  reg_no text,
  csd_number text,
  vat_number text,
  address text,
  email text,
  phone text,
  website text,
  banking_details jsonb not null default '{}'::jsonb,
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  template_id uuid references public.letterhead_templates(id) on delete set null,
  document_type text not null default 'quotation',
  document_number text not null unique,
  source_document_id uuid references public.documents(id),
  rfq_number text,
  purchase_order_number text,
  document_date date not null default current_date,
  due_date date,
  client_name text not null,
  client_email text,
  client_phone text,
  client_address text,
  client_details text,
  items jsonb not null default '[]'::jsonb,
  target_total_cents integer,
  target_total_basis text,
  vat_option text not null default 'excluding',
  vat_rate numeric(5,2) not null default 15.00,
  subtotal_cents integer not null default 0,
  vat_amount_cents integer not null default 0,
  total_cents integer not null default 0,
  validity text default '30 days',
  delivery_note text,
  notes text,
  status text not null default 'draft',
  version integer not null default 1,
  finalised_at timestamptz,
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint valid_document_type check (document_type in ('quotation', 'invoice')),
  constraint valid_vat_option check (vat_option in ('excluding', 'including', 'none')),
  constraint valid_document_status check (status in ('draft', 'final', 'sent', 'accepted', 'rejected', 'paid', 'cancelled')),
  constraint valid_target_basis check (target_total_basis is null or target_total_basis in ('subtotal', 'total')),
  constraint documents_items_array check (jsonb_typeof(items) = 'array'),
  constraint documents_non_negative_money check (
    coalesce(target_total_cents, 0) >= 0
    and subtotal_cents >= 0
    and vat_amount_cents >= 0
    and total_cents >= 0
  ),
  constraint documents_non_negative_vat_rate check (vat_rate >= 0)
);

create table public.market_research (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  document_id uuid references public.documents(id) on delete cascade,
  item_id text not null,
  search_query text not null,
  results jsonb not null default '[]'::jsonb,
  provider text,
  checked_at timestamptz not null default now(),
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  constraint market_research_results_array check (jsonb_typeof(results) = 'array')
);

create table public.ai_usage_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  operation text not null,
  provider text not null,
  model text,
  successful boolean not null,
  input_units integer,
  output_units integer,
  error_code text,
  created_at timestamptz not null default now(),
  constraint ai_usage_non_negative_units check (
    coalesce(input_units, 0) >= 0
    and coalesce(output_units, 0) >= 0
  )
);

create table public.email_activity (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  document_id uuid references public.documents(id) on delete cascade,
  recipient_email text not null,
  subject text not null,
  status text not null,
  provider_message_id text,
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  constraint valid_email_activity_status check (status in ('draft', 'queued', 'sent', 'failed'))
);

create sequence public.quotation_number_seq;
create sequence public.invoice_number_seq;

create or replace function public.generate_document_number(document_kind text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  prefix text;
  sequence_value bigint;
begin
  if document_kind = 'quotation' then
    prefix := 'QUO';
    sequence_value := nextval('public.quotation_number_seq');
  elsif document_kind = 'invoice' then
    prefix := 'INV';
    sequence_value := nextval('public.invoice_number_seq');
  else
    raise exception 'Unsupported document type %', document_kind;
  end if;

  return prefix || '-' || to_char(current_date, 'YYYYMMDD') || '-' || lpad(sequence_value::text, 4, '0');
end;
$$;

create or replace function public.set_document_number()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.document_number is null or new.document_number = '' then
    new.document_number := public.generate_document_number(new.document_type);
  end if;
  return new;
end;
$$;

create trigger set_document_number_before_insert
before insert on public.documents
for each row execute function public.set_document_number();

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger touch_profiles_updated_at before update on public.profiles for each row execute function public.touch_updated_at();
create trigger touch_letterhead_templates_updated_at before update on public.letterhead_templates for each row execute function public.touch_updated_at();
create trigger touch_documents_updated_at before update on public.documents for each row execute function public.touch_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, email, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'),
    new.email,
    new.raw_user_meta_data->>'avatar_url'
  );
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.letterhead_templates enable row level security;
alter table public.documents enable row level security;
alter table public.market_research enable row level security;
alter table public.ai_usage_logs enable row level security;
alter table public.email_activity enable row level security;

create policy "profiles_select_own" on public.profiles for select using (id = auth.uid());
create policy "profiles_insert_own" on public.profiles for insert with check (id = auth.uid());
create policy "profiles_update_own" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());
create policy "profiles_delete_own" on public.profiles for delete using (id = auth.uid());

create policy "letterhead_select_own" on public.letterhead_templates for select using (user_id = auth.uid());
create policy "letterhead_insert_own" on public.letterhead_templates for insert with check (user_id = auth.uid());
create policy "letterhead_update_own" on public.letterhead_templates for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "letterhead_delete_own" on public.letterhead_templates for delete using (user_id = auth.uid());

create policy "documents_select_own" on public.documents for select using (user_id = auth.uid());
create policy "documents_insert_own" on public.documents for insert with check (user_id = auth.uid());
create policy "documents_update_own" on public.documents for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "documents_delete_own" on public.documents for delete using (user_id = auth.uid());

create policy "market_research_select_own" on public.market_research for select using (user_id = auth.uid());
create policy "market_research_insert_own" on public.market_research for insert with check (user_id = auth.uid());
create policy "market_research_update_own" on public.market_research for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "market_research_delete_own" on public.market_research for delete using (user_id = auth.uid());

create policy "ai_usage_select_own" on public.ai_usage_logs for select using (user_id = auth.uid());
create policy "ai_usage_insert_own" on public.ai_usage_logs for insert with check (user_id = auth.uid());
create policy "ai_usage_update_own" on public.ai_usage_logs for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "ai_usage_delete_own" on public.ai_usage_logs for delete using (user_id = auth.uid());

create policy "email_activity_select_own" on public.email_activity for select using (user_id = auth.uid());
create policy "email_activity_insert_own" on public.email_activity for insert with check (user_id = auth.uid());
create policy "email_activity_update_own" on public.email_activity for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "email_activity_delete_own" on public.email_activity for delete using (user_id = auth.uid());

create index profiles_email_idx on public.profiles (email);
create index letterhead_templates_user_id_idx on public.letterhead_templates (user_id);
create index letterhead_templates_user_default_idx on public.letterhead_templates (user_id, is_default);
create unique index letterhead_templates_one_default_per_user_idx on public.letterhead_templates (user_id) where is_default;
create index documents_user_id_idx on public.documents (user_id);
create index documents_document_number_idx on public.documents (document_number);
create index documents_created_at_idx on public.documents (created_at desc);
create index documents_client_name_idx on public.documents (client_name);
create index documents_status_idx on public.documents (status);
create index documents_document_type_idx on public.documents (document_type);
create index documents_user_type_created_idx on public.documents (user_id, document_type, created_at desc);
create index market_research_user_search_idx on public.market_research (user_id, search_query, expires_at);
create index email_activity_user_document_idx on public.email_activity (user_id, document_id);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('company-assets', 'company-assets', false, 15728640, array['application/pdf','image/png','image/jpeg','image/webp','text/plain','application/vnd.openxmlformats-officedocument.wordprocessingml.document']),
  ('rfq-documents', 'rfq-documents', false, 15728640, array['application/pdf','image/png','image/jpeg','image/webp','text/plain','application/vnd.openxmlformats-officedocument.wordprocessingml.document']),
  ('generated-documents', 'generated-documents', false, 15728640, array['application/pdf'])
on conflict (id) do nothing;

create policy "company_assets_select_own" on storage.objects for select
  using (bucket_id = 'company-assets' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "company_assets_insert_own" on storage.objects for insert
  with check (bucket_id = 'company-assets' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "company_assets_update_own" on storage.objects for update
  using (bucket_id = 'company-assets' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'company-assets' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "company_assets_delete_own" on storage.objects for delete
  using (bucket_id = 'company-assets' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "rfq_documents_select_own" on storage.objects for select
  using (bucket_id = 'rfq-documents' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "rfq_documents_insert_own" on storage.objects for insert
  with check (bucket_id = 'rfq-documents' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "rfq_documents_update_own" on storage.objects for update
  using (bucket_id = 'rfq-documents' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'rfq-documents' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "rfq_documents_delete_own" on storage.objects for delete
  using (bucket_id = 'rfq-documents' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "generated_documents_select_own" on storage.objects for select
  using (bucket_id = 'generated-documents' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "generated_documents_insert_own" on storage.objects for insert
  with check (bucket_id = 'generated-documents' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "generated_documents_update_own" on storage.objects for update
  using (bucket_id = 'generated-documents' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'generated-documents' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "generated_documents_delete_own" on storage.objects for delete
  using (bucket_id = 'generated-documents' and (storage.foldername(name))[1] = auth.uid()::text);
