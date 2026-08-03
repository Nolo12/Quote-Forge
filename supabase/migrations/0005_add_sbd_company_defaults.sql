alter table public.sbd_templates
  add column if not exists letterhead_template_id uuid references public.letterhead_templates(id) on delete set null,
  add column if not exists default_undersigned_name text,
  add column if not exists default_signature_image_path text,
  add column if not exists missing_value_text text not null default 'Not available';

create index if not exists sbd_templates_user_letterhead_active_idx
  on public.sbd_templates (user_id, letterhead_template_id, is_active);
