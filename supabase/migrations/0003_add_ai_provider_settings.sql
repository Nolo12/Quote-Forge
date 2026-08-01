create table if not exists public.ai_provider_settings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  provider_key text not null,
  encrypted_api_key text,
  enabled boolean not null default true,
  model text not null default 'bu-mini',
  max_cost_usd numeric(6,2) not null default 0.10,
  proxy_country_code text not null default 'za',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint ai_provider_settings_provider_key check (provider_key in ('browser_use')),
  constraint ai_provider_settings_non_negative_cost check (max_cost_usd >= 0),
  constraint ai_provider_settings_proxy_country_lowercase check (proxy_country_code = lower(proxy_country_code))
);

alter table public.ai_provider_settings enable row level security;

create policy "ai_provider_settings_select_own" on public.ai_provider_settings for select using (user_id = auth.uid());
create policy "ai_provider_settings_insert_own" on public.ai_provider_settings for insert with check (user_id = auth.uid());
create policy "ai_provider_settings_update_own" on public.ai_provider_settings for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "ai_provider_settings_delete_own" on public.ai_provider_settings for delete using (user_id = auth.uid());

create unique index if not exists ai_provider_settings_user_provider_idx
on public.ai_provider_settings (user_id, provider_key);

create trigger touch_ai_provider_settings_updated_at
before update on public.ai_provider_settings
for each row execute function public.touch_updated_at();

alter table public.ai_usage_logs
add column if not exists total_cost_usd numeric(10,4),
add column if not exists provider_session_id text;
