alter table public.letterhead_templates
  add column if not exists email_from_name text,
  add column if not exists email_from_address text,
  add column if not exists email_reply_to text,
  add column if not exists layout_variant text not null default 'classic',
  add column if not exists theme_accent_color text not null default '#F59E0B',
  add column if not exists quotation_email_template text,
  add column if not exists invoice_email_template text,
  add column if not exists pro_forma_email_template text,
  add column if not exists quotation_terms_text text,
  add column if not exists invoice_terms_text text,
  add column if not exists pro_forma_terms_text text,
  add column if not exists footer_text text;

alter table public.letterhead_templates
  drop constraint if exists letterhead_templates_layout_variant_check;

alter table public.letterhead_templates
  add constraint letterhead_templates_layout_variant_check
  check (layout_variant in ('classic', 'executive', 'tender', 'compact'));
