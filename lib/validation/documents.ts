import { z } from "zod";

export const moneyCentsSchema = z.number().int().min(0);

export const lineItemSchema = z.object({
  id: z.string().min(1),
  description: z.string().min(1),
  quantity: z.number().positive(),
  unit: z.string().min(1).default("each"),
  supplierCostCents: moneyCentsSchema.optional(),
  transportCostCents: moneyCentsSchema.default(0),
  handlingCostCents: moneyCentsSchema.default(0),
  additionalCostCents: moneyCentsSchema.default(0),
  markupPercent: z.number().min(0).max(1000).default(0),
  unitPriceCents: moneyCentsSchema,
  lineTotalCents: moneyCentsSchema,
  locked: z.boolean().default(false),
  source: z.enum(["manual", "ai-extracted", "researched", "target-adjusted"]).default("manual")
});

export const letterheadSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().min(1),
  logo_path: z.string().optional().or(z.literal("")),
  company_name: z.string().min(1).optional().or(z.literal("")),
  reg_no: z.string().optional().or(z.literal("")),
  csd_number: z.string().optional().or(z.literal("")),
  vat_number: z.string().optional().or(z.literal("")),
  address: z.string().optional().or(z.literal("")),
  email: z.string().email().optional().or(z.literal("")),
  phone: z.string().optional().or(z.literal("")),
  website: z.string().url().optional().or(z.literal("")),
  email_from_name: z.string().optional().or(z.literal("")),
  email_from_address: z.string().email().optional().or(z.literal("")),
  email_reply_to: z.string().email().optional().or(z.literal("")),
  layout_variant: z.enum(["classic", "executive", "tender", "compact"]).default("classic"),
  theme_accent_color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default("#F59E0B"),
  quotation_email_template: z.string().optional().or(z.literal("")),
  invoice_email_template: z.string().optional().or(z.literal("")),
  pro_forma_email_template: z.string().optional().or(z.literal("")),
  quotation_terms_text: z.string().optional().or(z.literal("")),
  invoice_terms_text: z.string().optional().or(z.literal("")),
  pro_forma_terms_text: z.string().optional().or(z.literal("")),
  footer_text: z.string().optional().or(z.literal("")),
  banking_details: z.record(z.string(), z.string()).default({}),
  is_default: z.boolean().default(false)
});

export const documentSchema = z.object({
  id: z.string().uuid().optional(),
  template_id: z.string().uuid().nullable().optional(),
  document_type: z.enum(["quotation", "invoice"]).default("quotation"),
  rfq_number: z.string().optional().or(z.literal("")),
  rfq_file_path: z.string().optional().or(z.literal("")),
  purchase_order_number: z.string().optional().or(z.literal("")),
  document_date: z.string().date(),
  due_date: z.string().date().nullable().optional(),
  client_name: z.string().min(1),
  client_email: z.string().email().optional().or(z.literal("")),
  client_phone: z.string().optional().or(z.literal("")),
  client_address: z.string().optional().or(z.literal("")),
  client_details: z.string().optional().or(z.literal("")),
  items: z.array(lineItemSchema).min(1),
  target_total_cents: moneyCentsSchema.optional(),
  target_total_basis: z.enum(["subtotal", "total"]).nullable().optional(),
  vat_option: z.enum(["excluding", "including", "none"]).default("excluding"),
  vat_rate: z.number().min(0).max(100).default(15),
  validity: z.string().default("30 days"),
  delivery_note: z.string().optional().or(z.literal("")),
  notes: z.string().optional().or(z.literal("")),
  status: z.enum(["draft", "final", "sent", "accepted", "rejected", "paid", "cancelled"]).default("draft")
});

const sbdLogicalFieldSchema = z.enum(["undersigned_name", "signed_date", "signature"]);

export const sbdFieldMappingSchema = z
  .record(sbdLogicalFieldSchema, z.string().optional().or(z.literal("")))
  .default({});

export const sbdOverlayPlacementSchema = z.object({
  page: z.number().int().min(1).default(1),
  x: z.number().min(0),
  y: z.number().min(0),
  width: z.number().positive().optional(),
  height: z.number().positive().optional(),
  fontSize: z.number().min(6).max(48).default(10)
});

export const sbdOverlayMappingSchema = z
  .record(sbdLogicalFieldSchema, sbdOverlayPlacementSchema.optional())
  .default({});

export const sbdTemplateSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().min(1),
  letterhead_template_id: z.string().uuid().nullable().optional(),
  storage_path: z.string().min(1).optional(),
  detected_fields: z.array(z.string()).default([]),
  field_mapping: sbdFieldMappingSchema,
  overlay_mapping: sbdOverlayMappingSchema,
  default_undersigned_name: z.string().optional().or(z.literal("")),
  default_signature_image_path: z.string().optional().or(z.literal("")),
  missing_value_text: z.string().min(1).default("Not available"),
  is_active: z.boolean().default(true)
});

export const documentSbdAttachmentSchema = z.object({
  sbd_template_id: z.string().uuid().optional().or(z.literal("")),
  bidder_name: z.string().optional().or(z.literal("")),
  undersigned_name: z.string().optional().or(z.literal("")),
  signed_date: z.string().date().optional().or(z.literal("")),
  signature_image_path: z.string().optional().or(z.literal(""))
});

export type QuoteLineItem = z.infer<typeof lineItemSchema>;
export type QuoteDocument = z.infer<typeof documentSchema>;
export type SbdLogicalField = z.infer<typeof sbdLogicalFieldSchema>;
export type SbdFieldMapping = z.infer<typeof sbdFieldMappingSchema>;
export type SbdOverlayMapping = z.infer<typeof sbdOverlayMappingSchema>;
export type SbdTemplate = z.infer<typeof sbdTemplateSchema>;
export type DocumentSbdAttachment = z.infer<typeof documentSbdAttachmentSchema>;
