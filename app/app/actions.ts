"use server";

import { randomUUID } from "node:crypto";
import { renderToBuffer } from "@react-pdf/renderer";
import { createElement } from "react";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Resend } from "resend";
import { z } from "zod";
import { QuoteForgePdfDocument } from "@/lib/documents/pdf-document";
import { createClient } from "@/lib/supabase/server";
import { isMissingStorageBucket, missingBucketMessage } from "@/lib/supabase/storage-errors";
import { requireServerEnv } from "@/lib/env";
import { decryptSecret, encryptSecret } from "@/lib/security/encryption";
import { resolveLetterheadEmailSender } from "@/lib/email/sender";
import { createCompletedSbdPdf } from "@/lib/sbd/completed";
import { detectSbdPdfInfo } from "@/lib/sbd/pdf";
import { calculateDocumentTotals } from "@/lib/pricing/engine";
import {
  documentSbdAttachmentSchema,
  documentSchema,
  letterheadSchema,
  sbdFieldMappingSchema,
  sbdOverlayMappingSchema,
  sbdTemplateSchema,
  type QuoteLineItem
} from "@/lib/validation/documents";

function value(formData: FormData, key: string) {
  return String(formData.get(key) ?? "");
}

const logoMimeTypes = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp"
} as const;

const maxLogoBytes = 5 * 1024 * 1024;
const maxSbdPdfBytes = 15 * 1024 * 1024;
const maxSignatureBytes = 5 * 1024 * 1024;
const letterheadLayoutVariants = ["classic", "executive", "tender", "compact"] as const;
const signatureMimeTypes = {
  "image/png": "png",
  "image/jpeg": "jpg"
} as const;
const sbdEditableFields = ["undersigned_name", "signed_date", "signature"] as const;

async function currentUserId() {
  const supabase = await createClient();
  const {
    data: { user },
    error
  } = await supabase.auth.getUser();
  if (error || !user) {
    throw new Error("You must be signed in.");
  }
  return { supabase, userId: user.id };
}

function logoFileFrom(formData: FormData) {
  const file = formData.get("logo_file");
  if (!(file instanceof File) || file.size === 0) {
    return null;
  }
  if (!(file.type in logoMimeTypes)) {
    throw new Error("Logo must be a PNG, JPEG, or WebP image.");
  }
  if (file.size > maxLogoBytes) {
    throw new Error("Logo must be 5MB or smaller.");
  }
  return file as File & { type: keyof typeof logoMimeTypes };
}

function sbdPdfFileFrom(formData: FormData) {
  const file = formData.get("sbd_file");
  if (!(file instanceof File) || file.size === 0) return null;
  const isPdfMime = file.type === "application/pdf";
  const isBrowserUnknownPdf = (file.type === "" || file.type === "application/octet-stream") && file.name.toLowerCase().endsWith(".pdf");
  if (!isPdfMime && !isBrowserUnknownPdf) {
    throw new Error("Upload a PDF SBD document.");
  }
  if (file.size > maxSbdPdfBytes) {
    throw new Error("SBD PDFs must be 15MB or smaller.");
  }
  return file;
}

async function nextLetterheadLayoutVariant(supabase: Awaited<ReturnType<typeof createClient>>, userId: string) {
  const { count } = await supabase
    .from("letterhead_templates")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId);
  return letterheadLayoutVariants[(count ?? 0) % letterheadLayoutVariants.length];
}

function signatureFileFrom(formData: FormData) {
  const file = formData.get("sbd_signature_file");
  if (!(file instanceof File) || file.size === 0) return null;
  if (!(file.type in signatureMimeTypes)) {
    throw new Error("Upload a PNG or JPEG signature image.");
  }
  if (file.size > maxSignatureBytes) {
    throw new Error("Signature images must be 5MB or smaller.");
  }
  return file as File & { type: keyof typeof signatureMimeTypes };
}

function signatureFileFromKey(formData: FormData, key: string) {
  const file = formData.get(key);
  if (!(file instanceof File) || file.size === 0) return null;
  if (!(file.type in signatureMimeTypes)) {
    throw new Error("Upload a PNG or JPEG signature image.");
  }
  if (file.size > maxSignatureBytes) {
    throw new Error("Signature images must be 5MB or smaller.");
  }
  return file as File & { type: keyof typeof signatureMimeTypes };
}

function parseSbdFieldMapping(formData: FormData) {
  const mapping: Record<string, string> = {};
  for (const field of sbdEditableFields) {
    const mappedField = value(formData, `field_mapping_${field}`).trim();
    if (mappedField) mapping[field] = mappedField;
  }
  return sbdFieldMappingSchema.parse(mapping);
}

function parseSbdOverlayMapping(formData: FormData) {
  const mapping: Record<string, unknown> = {};
  for (const field of sbdEditableFields) {
    const x = value(formData, `overlay_${field}_x`);
    const y = value(formData, `overlay_${field}_y`);
    if (!x.trim() || !y.trim()) continue;
    mapping[field] = {
      page: Number(value(formData, `overlay_${field}_page`) || 1),
      x: Number(x),
      y: Number(y),
      width: value(formData, `overlay_${field}_width`) ? Number(value(formData, `overlay_${field}_width`)) : undefined,
      height: value(formData, `overlay_${field}_height`) ? Number(value(formData, `overlay_${field}_height`)) : undefined,
      fontSize: Number(value(formData, `overlay_${field}_fontSize`) || 10)
    };
  }
  return sbdOverlayMappingSchema.parse(mapping);
}

async function uploadSbdSignature({
  supabase,
  userId,
  formData,
  existingPath,
  inputName = "sbd_signature_file"
}: {
  supabase: Awaited<ReturnType<typeof createClient>>;
  userId: string;
  formData: FormData;
  existingPath?: string | null;
  inputName?: string;
}) {
  const signatureFile = inputName === "sbd_signature_file" ? signatureFileFrom(formData) : signatureFileFromKey(formData, inputName);
  if (!signatureFile) return existingPath ?? "";
  const extension = signatureMimeTypes[signatureFile.type];
  const signaturePath = `${userId}/signatures/${randomUUID()}.${extension}`;
  const { error } = await supabase.storage.from("sbd-signatures").upload(signaturePath, await signatureFile.arrayBuffer(), {
    contentType: signatureFile.type,
    upsert: false
  });
  if (error) {
    throw new Error(isMissingStorageBucket(error) ? missingBucketMessage("sbd-signatures", "0004_add_sbd_templates.sql") : error.message);
  }
  if (existingPath && existingPath !== signaturePath) {
    await supabase.storage.from("sbd-signatures").remove([existingPath]);
  }
  return signaturePath;
}

async function verifyLetterheadOwnership({
  supabase,
  userId,
  letterheadId
}: {
  supabase: Awaited<ReturnType<typeof createClient>>;
  userId: string;
  letterheadId?: string | null;
}) {
  if (!letterheadId) return null;
  const { data } = await supabase.from("letterhead_templates").select("id").eq("id", letterheadId).eq("user_id", userId).maybeSingle();
  if (!data) {
    throw new Error("Select a valid letterhead for this SBD.");
  }
  return data.id as string;
}

function sbdAttachmentValues(formData: FormData, signatureImagePath: string) {
  return documentSbdAttachmentSchema.parse({
    sbd_template_id: value(formData, "sbd_template_id"),
    bidder_name: "",
    undersigned_name: value(formData, "sbd_undersigned_name"),
    signed_date: value(formData, "sbd_signed_date"),
    signature_image_path: signatureImagePath
  });
}

async function saveDocumentSbdAttachment({
  supabase,
  userId,
  documentId,
  formData,
  existingSignaturePath
}: {
  supabase: Awaited<ReturnType<typeof createClient>>;
  userId: string;
  documentId: string;
  formData: FormData;
  existingSignaturePath?: string | null;
}) {
  const selectedTemplateId = value(formData, "sbd_template_id");
  if (!selectedTemplateId) {
    const { data: existing } = await supabase
      .from("document_sbd_attachments")
      .select("signature_image_path")
      .eq("document_id", documentId)
      .eq("user_id", userId)
      .maybeSingle();
    if (existing?.signature_image_path) {
      await supabase.storage.from("sbd-signatures").remove([existing.signature_image_path]);
    }
    await supabase.from("document_sbd_attachments").delete().eq("document_id", documentId).eq("user_id", userId);
    return;
  }

  const { data: template } = await supabase
    .from("sbd_templates")
    .select("id")
    .eq("id", selectedTemplateId)
    .eq("user_id", userId)
    .eq("is_active", true)
    .maybeSingle();
  if (!template) {
    throw new Error("Select a valid saved SBD document.");
  }

  const signatureImagePath = await uploadSbdSignature({ supabase, userId, formData, existingPath: existingSignaturePath });
  const parsed = sbdAttachmentValues(formData, signatureImagePath);

  const { error } = await supabase.from("document_sbd_attachments").upsert(
    {
      user_id: userId,
      document_id: documentId,
      sbd_template_id: parsed.sbd_template_id,
      bidder_name: parsed.bidder_name,
      undersigned_name: parsed.undersigned_name,
      signed_date: parsed.signed_date || null,
      signature_image_path: parsed.signature_image_path,
      generated_metadata: {}
    },
    { onConflict: "document_id" }
  );
  if (error) throw new Error(error.message);
}

export async function saveLetterhead(formData: FormData) {
  const { supabase, userId } = await currentUserId();
  const logoFile = logoFileFrom(formData);
  let existingLogoPath: string | null = null;
  const isUpdating = Boolean(value(formData, "id"));
  const layoutVariant = value(formData, "layout_variant") || (await nextLetterheadLayoutVariant(supabase, userId));

  const parsed = letterheadSchema.parse({
    id: value(formData, "id") || undefined,
    name: value(formData, "name"),
    logo_path: value(formData, "logo_path"),
    company_name: value(formData, "company_name"),
    reg_no: value(formData, "reg_no"),
    csd_number: value(formData, "csd_number"),
    vat_number: value(formData, "vat_number"),
    address: value(formData, "address"),
    email: value(formData, "email"),
    phone: value(formData, "phone"),
    website: value(formData, "website"),
    email_from_name: value(formData, "email_from_name"),
    email_from_address: value(formData, "email_from_address"),
    email_reply_to: value(formData, "email_reply_to"),
    layout_variant: layoutVariant,
    theme_accent_color: value(formData, "theme_accent_color") || "#F59E0B",
    quotation_email_template: value(formData, "quotation_email_template"),
    invoice_email_template: value(formData, "invoice_email_template"),
    pro_forma_email_template: value(formData, "pro_forma_email_template"),
    quotation_terms_text: value(formData, "quotation_terms_text"),
    invoice_terms_text: value(formData, "invoice_terms_text"),
    pro_forma_terms_text: value(formData, "pro_forma_terms_text"),
    footer_text: value(formData, "footer_text"),
    banking_details: {
      bank: value(formData, "bank"),
      account_name: value(formData, "account_name"),
      account_number: value(formData, "account_number"),
      branch_code: value(formData, "branch_code")
    },
    is_default: formData.get("is_default") === "on"
  });

  if (isUpdating && parsed.id && logoFile) {
    const { data: existingTemplate, error } = await supabase
      .from("letterhead_templates")
      .select("logo_path")
      .eq("id", parsed.id)
      .eq("user_id", userId)
      .single();
    if (error) {
      throw new Error(error.message);
    }
    existingLogoPath = existingTemplate?.logo_path ?? null;
  }

  let nextLogoPath = parsed.logo_path || undefined;
  if (logoFile) {
    const extension = logoMimeTypes[logoFile.type];
    const logoPath = `${userId}/logos/${randomUUID()}.${extension}`;
    const { error } = await supabase.storage.from("company-assets").upload(logoPath, await logoFile.arrayBuffer(), {
      contentType: logoFile.type,
      upsert: false
    });
    if (error) {
      throw new Error(isMissingStorageBucket(error) ? missingBucketMessage("company-assets", "0001_initial_schema.sql") : error.message);
    }
    nextLogoPath = logoPath;
  }

  if (parsed.is_default) {
    await supabase.from("letterhead_templates").update({ is_default: false }).eq("user_id", userId);
  }

  const payload = { ...parsed, logo_path: nextLogoPath ?? null, user_id: userId };
  const result = parsed.id
    ? await supabase.from("letterhead_templates").update(payload).eq("id", parsed.id).eq("user_id", userId)
    : await supabase.from("letterhead_templates").insert(payload);

  if (result.error) {
    throw new Error(result.error.message);
  }
  if (existingLogoPath && nextLogoPath && existingLogoPath !== nextLogoPath) {
    await supabase.storage.from("company-assets").remove([existingLogoPath]);
  }
  revalidatePath("/app/templates");
  redirect("/app/templates");
}

export async function deleteLetterhead(formData: FormData) {
  const { supabase, userId } = await currentUserId();
  const id = z.string().uuid().parse(value(formData, "id"));
  const { error } = await supabase.from("letterhead_templates").delete().eq("id", id).eq("user_id", userId);
  if (error) {
    throw new Error(error.message);
  }
  revalidatePath("/app/templates");
}

export async function saveSbdTemplate(formData: FormData) {
  const { supabase, userId } = await currentUserId();
  const selectedLetterheadId = value(formData, "letterhead_template_id");
  if (!selectedLetterheadId) {
    redirect(`/app/sbd?error=${encodeURIComponent("Select the company letterhead this SBD belongs to before saving.")}`);
  }
  let sbdFile: File | null = null;
  try {
    sbdFile = sbdPdfFileFrom(formData);
  } catch (error) {
    redirect(`/app/sbd?error=${encodeURIComponent(error instanceof Error ? error.message : "Upload a valid SBD PDF.")}`);
  }
  if (!sbdFile) {
    redirect(`/app/sbd?error=${encodeURIComponent("Choose a PDF SBD document to upload.")}`);
  }

  const { count } = await supabase
    .from("sbd_templates")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("is_active", true);
  if ((count ?? 0) >= 5) {
    redirect(`/app/sbd?error=${encodeURIComponent("You can keep up to 5 active SBD documents. Archive one before adding another.")}`);
  }

  const bytes = await sbdFile.arrayBuffer();
  let detectedFields: string[] = [];
  let detectedXfa = false;
  let detectedAcroForm = false;
  try {
    const pdfInfo = await detectSbdPdfInfo(bytes);
    detectedFields = pdfInfo.fields;
    detectedXfa = pdfInfo.hasXfa;
    detectedAcroForm = pdfInfo.hasAcroForm;
  } catch {
    detectedFields = [];
  }

  const storagePath = `${userId}/sbd/${randomUUID()}.pdf`;
  const { error: uploadError } = await supabase.storage.from("sbd-templates").upload(storagePath, bytes, {
    contentType: "application/pdf",
    upsert: false
  });
  if (uploadError) {
    const message = isMissingStorageBucket(uploadError)
      ? missingBucketMessage("sbd-templates", "0004_add_sbd_templates.sql")
      : uploadError.message;
    redirect(`/app/sbd?error=${encodeURIComponent(message)}`);
  }

  const parsed = sbdTemplateSchema.parse({
    name: value(formData, "name"),
    letterhead_template_id: selectedLetterheadId,
    storage_path: storagePath,
    detected_fields: detectedFields,
    field_mapping: {},
    overlay_mapping: {},
    default_undersigned_name: value(formData, "default_undersigned_name"),
    default_signature_image_path: "",
    missing_value_text: value(formData, "missing_value_text") || "Not available",
    is_active: true
  });
  let defaultSignaturePath = "";
  try {
    defaultSignaturePath = await uploadSbdSignature({
      supabase,
      userId,
      formData,
      inputName: "default_signature_file"
    });
  } catch (error) {
    await supabase.storage.from("sbd-templates").remove([storagePath]);
    redirect(`/app/sbd?error=${encodeURIComponent(error instanceof Error ? error.message : "Could not save the default SBD signature.")}`);
  }
  const letterheadTemplateId = await verifyLetterheadOwnership({ supabase, userId, letterheadId: parsed.letterhead_template_id });

  const { data: savedTemplate, error } = await supabase
    .from("sbd_templates")
    .insert({
      user_id: userId,
      name: parsed.name,
      letterhead_template_id: letterheadTemplateId,
      storage_path: storagePath,
      detected_fields: parsed.detected_fields,
      field_mapping: parsed.field_mapping,
      overlay_mapping: parsed.overlay_mapping,
      default_undersigned_name: parsed.default_undersigned_name,
      default_signature_image_path: defaultSignaturePath || null,
      missing_value_text: parsed.missing_value_text,
      is_active: true
    })
    .select("id,name")
    .single();

  if (error || !savedTemplate) {
    await supabase.storage.from("sbd-templates").remove([storagePath]);
    if (defaultSignaturePath) {
      await supabase.storage.from("sbd-signatures").remove([defaultSignaturePath]);
    }
    redirect(`/app/sbd?error=${encodeURIComponent(error?.message ?? "The SBD upload completed, but the saved template record could not be confirmed.")}`);
  }
  revalidatePath("/app/sbd");
  revalidatePath("/app/templates");
  revalidatePath("/app/quotations/new");
  const detectionMessage =
    detectedFields.length > 0
      ? `${savedTemplate.name} was added with ${detectedFields.length} fillable PDF field${detectedFields.length === 1 ? "" : "s"} detected.`
      : detectedXfa
        ? `${savedTemplate.name} was added, but this PDF uses XFA/dynamic form fields that cannot be filled by the server. Use flat overlay positions for date, undersigned name and signature.`
        : detectedAcroForm
          ? `${savedTemplate.name} was added, but its form fields could not be read as standard AcroForm fields. Use flat overlay positions or export the PDF as a standard AcroForm.`
          : `${savedTemplate.name} was added, but no standard fillable fields were detected. Use flat overlay positions for date, undersigned name and signature.`;
  redirect(`/app/sbd?message=${encodeURIComponent(detectionMessage)}&saved=${savedTemplate.id}`);
}

export async function updateSbdTemplate(formData: FormData) {
  const { supabase, userId } = await currentUserId();
  const id = z.string().uuid().parse(value(formData, "id"));
  const selectedLetterheadId = value(formData, "letterhead_template_id");
  if (!selectedLetterheadId) {
    redirect(`/app/sbd?error=${encodeURIComponent("Select the company letterhead this SBD belongs to before saving.")}`);
  }
  const { data: existingTemplate } = await supabase
    .from("sbd_templates")
    .select("default_signature_image_path")
    .eq("id", id)
    .eq("user_id", userId)
    .maybeSingle();
  if (!existingTemplate) {
    redirect(`/app/sbd?error=${encodeURIComponent("SBD document not found.")}`);
  }
  const parsed = sbdTemplateSchema.parse({
    id,
    name: value(formData, "name"),
    letterhead_template_id: selectedLetterheadId,
    detected_fields: [],
    field_mapping: parseSbdFieldMapping(formData),
    overlay_mapping: parseSbdOverlayMapping(formData),
    default_undersigned_name: value(formData, "default_undersigned_name"),
    default_signature_image_path: existingTemplate?.default_signature_image_path ?? "",
    missing_value_text: value(formData, "missing_value_text") || "Not available",
    is_active: value(formData, "is_active") === "on"
  });
  let defaultSignaturePath = parsed.default_signature_image_path || "";
  try {
    defaultSignaturePath = await uploadSbdSignature({
      supabase,
      userId,
      formData,
      existingPath: existingTemplate?.default_signature_image_path,
      inputName: "default_signature_file"
    });
  } catch (error) {
    redirect(`/app/sbd?error=${encodeURIComponent(error instanceof Error ? error.message : "Could not save the default SBD signature.")}`);
  }
  const letterheadTemplateId = await verifyLetterheadOwnership({ supabase, userId, letterheadId: parsed.letterhead_template_id });

  const { error } = await supabase
    .from("sbd_templates")
    .update({
      name: parsed.name,
      letterhead_template_id: letterheadTemplateId,
      field_mapping: parsed.field_mapping,
      overlay_mapping: parsed.overlay_mapping,
      default_undersigned_name: parsed.default_undersigned_name,
      default_signature_image_path: defaultSignaturePath || null,
      missing_value_text: parsed.missing_value_text,
      is_active: parsed.is_active
    })
    .eq("id", id)
    .eq("user_id", userId);

  if (error) {
    redirect(`/app/sbd?error=${encodeURIComponent(error.message)}`);
  }
  revalidatePath("/app/sbd");
  revalidatePath("/app/templates");
  revalidatePath("/app/quotations/new");
  redirect(`/app/sbd?message=${encodeURIComponent("SBD document updated.")}`);
}

export async function archiveSbdTemplate(formData: FormData) {
  const { supabase, userId } = await currentUserId();
  const id = z.string().uuid().parse(value(formData, "id"));
  const { error } = await supabase.from("sbd_templates").update({ is_active: false }).eq("id", id).eq("user_id", userId);
  if (error) {
    redirect(`/app/sbd?error=${encodeURIComponent(error.message)}`);
  }
  revalidatePath("/app/sbd");
  revalidatePath("/app/templates");
  revalidatePath("/app/quotations/new");
  redirect(`/app/sbd?message=${encodeURIComponent("SBD document archived.")}`);
}

export async function updateProfileSettings(formData: FormData) {
  const { supabase, userId } = await currentUserId();
  const parsed = z
    .object({
      full_name: z.string().max(120).optional(),
      currency: z.string().trim().length(3).transform((value) => value.toUpperCase()).default("ZAR"),
      default_vat_rate: z.number().min(0).max(100)
    })
    .parse({
      full_name: value(formData, "full_name") || undefined,
      currency: value(formData, "currency") || "ZAR",
      default_vat_rate: Number(value(formData, "default_vat_rate") || 15)
    });

  const { error } = await supabase.from("profiles").update(parsed).eq("id", userId);
  if (error) {
    throw new Error(error.message);
  }
  revalidatePath("/app/settings");
}

function settingsRedirect(message: string, kind: "success" | "error" = "success"): never {
  redirect(`/app/settings?${kind}=${encodeURIComponent(message)}`);
}

function isBrowserUseApiKey(value: string) {
  return /^bu_[A-Za-z0-9_-]{20,}$/.test(value);
}

function browserUseTestError(status: number) {
  if (status === 401 || status === 403) {
    return "Browser Use rejected this key. Rotate it in Browser Use Cloud, save the fresh key, then test again.";
  }
  if (status === 402) {
    return "Browser Use billing or credits are not ready for this key.";
  }
  if (status === 429) {
    return "Browser Use rate limit reached. Try again later.";
  }
  return `Browser Use test failed with status ${status}.`;
}

export async function saveBrowserUseSettings(formData: FormData) {
  const { supabase, userId } = await currentUserId();
  const parsed = z
    .object({
      api_key: z.string().trim().optional(),
      enabled: z.boolean().default(false),
      model: z.string().trim().min(1).default("bu-mini"),
      max_cost_usd: z.number().min(0.01).max(1),
      proxy_country_code: z.string().trim().toLowerCase().length(2).default("za")
    })
    .parse({
      api_key: value(formData, "api_key") || undefined,
      enabled: formData.get("enabled") === "on",
      model: value(formData, "model") || "bu-mini",
      max_cost_usd: Number(value(formData, "max_cost_usd") || 0.1),
      proxy_country_code: value(formData, "proxy_country_code") || "za"
    });

  const { data: existing } = await supabase
    .from("ai_provider_settings")
    .select("encrypted_api_key")
    .eq("user_id", userId)
    .eq("provider_key", "browser_use")
    .maybeSingle();

  let encryptedApiKey = typeof existing?.encrypted_api_key === "string" ? existing.encrypted_api_key : null;
  if (parsed.api_key) {
    if (!isBrowserUseApiKey(parsed.api_key)) {
      settingsRedirect("Browser Use API keys start with bu_. Paste a Browser Use Cloud API key from Settings.", "error");
    }
    try {
      encryptedApiKey = encryptSecret(parsed.api_key);
    } catch {
      settingsRedirect("Set AI_SETTINGS_ENCRYPTION_KEY before saving provider API keys.", "error");
    }
  }

  if (!encryptedApiKey && parsed.enabled) {
    settingsRedirect("Add a Browser Use API key before enabling market research.", "error");
  }

  const { error } = await supabase.from("ai_provider_settings").upsert(
    {
      user_id: userId,
      provider_key: "browser_use",
      encrypted_api_key: encryptedApiKey,
      enabled: parsed.enabled,
      model: parsed.model,
      max_cost_usd: parsed.max_cost_usd,
      proxy_country_code: parsed.proxy_country_code
    },
    { onConflict: "user_id,provider_key" }
  );
  if (error) {
    throw new Error(error.message);
  }
  revalidatePath("/app/settings");
  settingsRedirect("Browser Use settings saved.");
}

export async function testBrowserUseSettings() {
  const { supabase, userId } = await currentUserId();
  const { data: settings } = await supabase
    .from("ai_provider_settings")
    .select("encrypted_api_key,enabled")
    .eq("user_id", userId)
    .eq("provider_key", "browser_use")
    .maybeSingle();

  const encryptedApiKey = typeof settings?.encrypted_api_key === "string" ? settings.encrypted_api_key : null;
  if (!settings?.enabled || !encryptedApiKey) {
    settingsRedirect("Configure Browser Use in Settings before testing.", "error");
  }

  let apiKey = "";
  try {
    apiKey = decryptSecret(encryptedApiKey);
  } catch {
    settingsRedirect("Browser Use key cannot be decrypted. Check AI_SETTINGS_ENCRYPTION_KEY, then save a fresh Browser Use key.", "error");
  }

  if (!isBrowserUseApiKey(apiKey)) {
    settingsRedirect("Saved Browser Use key has the wrong format. Save a fresh key that starts with bu_.", "error");
  }

  let response: Response;
  try {
    response = await fetch("https://api.browser-use.com/api/v3/sessions?page=1&page_size=1", {
      headers: { "X-Browser-Use-API-Key": apiKey }
    });
  } catch {
    settingsRedirect("Browser Use could not be reached. Check your network or try again later.", "error");
  }

  if (!response.ok) {
    settingsRedirect(browserUseTestError(response.status), "error");
  }
  settingsRedirect("Browser Use connection test passed.");
}

export async function saveDocument(formData: FormData) {
  const { supabase, userId } = await currentUserId();
  const items = z.array(documentSchema.shape.items.element).parse(JSON.parse(value(formData, "items")));
  const parsed = documentSchema.parse({
    template_id: value(formData, "template_id") || null,
    document_type: value(formData, "document_type") || "quotation",
    rfq_number: value(formData, "rfq_number"),
    rfq_file_path: value(formData, "rfq_file_path"),
    purchase_order_number: value(formData, "purchase_order_number"),
    document_date: value(formData, "document_date"),
    due_date: value(formData, "due_date") || null,
    client_name: value(formData, "client_name"),
    client_email: value(formData, "client_email"),
    client_phone: value(formData, "client_phone"),
    client_address: value(formData, "client_address"),
    client_details: value(formData, "client_details"),
    items,
    target_total_cents: value(formData, "target_total_cents") ? Number(value(formData, "target_total_cents")) : undefined,
    target_total_basis: value(formData, "target_total_basis") || null,
    vat_option: value(formData, "vat_option") || "excluding",
    vat_rate: Number(value(formData, "vat_rate") || 15),
    validity: value(formData, "validity") || "30 days",
    delivery_note: value(formData, "delivery_note"),
    notes: value(formData, "notes"),
    status: value(formData, "status") || "draft"
  });
  const totals = calculateDocumentTotals(parsed.items, parsed.vat_option, parsed.vat_rate);
  const result = await supabase
    .from("documents")
    .insert({
      user_id: userId,
      ...parsed,
      items: parsed.items,
      subtotal_cents: totals.subtotalCents,
      vat_amount_cents: totals.vatCents,
      total_cents: totals.totalCents
    })
    .select("id")
    .single();

  if (result.error) {
    throw new Error(result.error.message);
  }
  await saveDocumentSbdAttachment({
    supabase,
    userId,
    documentId: result.data.id,
    formData
  });
  revalidatePath("/app/quotations");
  redirect(`/app/quotations/${result.data.id}`);
}

export async function updateDocument(formData: FormData) {
  const { supabase, userId } = await currentUserId();
  const id = z.string().uuid().parse(value(formData, "id"));
  const items = z.array(documentSchema.shape.items.element).parse(JSON.parse(value(formData, "items")));
  const parsed = documentSchema.parse({
    id,
    template_id: value(formData, "template_id") || null,
    document_type: value(formData, "document_type") || "quotation",
    rfq_number: value(formData, "rfq_number"),
    rfq_file_path: value(formData, "rfq_file_path"),
    purchase_order_number: value(formData, "purchase_order_number"),
    document_date: value(formData, "document_date"),
    due_date: value(formData, "due_date") || null,
    client_name: value(formData, "client_name"),
    client_email: value(formData, "client_email"),
    client_phone: value(formData, "client_phone"),
    client_address: value(formData, "client_address"),
    client_details: value(formData, "client_details"),
    items,
    target_total_cents: value(formData, "target_total_cents") ? Number(value(formData, "target_total_cents")) : undefined,
    target_total_basis: value(formData, "target_total_basis") || null,
    vat_option: value(formData, "vat_option") || "excluding",
    vat_rate: Number(value(formData, "vat_rate") || 15),
    validity: value(formData, "validity") || "30 days",
    delivery_note: value(formData, "delivery_note"),
    notes: value(formData, "notes"),
    status: value(formData, "status") || "draft"
  });
  const totals = calculateDocumentTotals(parsed.items, parsed.vat_option, parsed.vat_rate);
  const { data: existingSbd } = await supabase
    .from("document_sbd_attachments")
    .select("signature_image_path")
    .eq("document_id", id)
    .eq("user_id", userId)
    .maybeSingle();
  const { error } = await supabase
    .from("documents")
    .update({
      template_id: parsed.template_id,
      document_type: parsed.document_type,
      rfq_number: parsed.rfq_number,
      rfq_file_path: parsed.rfq_file_path,
      purchase_order_number: parsed.purchase_order_number,
      document_date: parsed.document_date,
      due_date: parsed.due_date,
      client_name: parsed.client_name,
      client_email: parsed.client_email,
      client_phone: parsed.client_phone,
      client_address: parsed.client_address,
      client_details: parsed.client_details,
      items: parsed.items,
      target_total_cents: parsed.target_total_cents,
      target_total_basis: parsed.target_total_basis,
      vat_option: parsed.vat_option,
      vat_rate: parsed.vat_rate,
      validity: parsed.validity,
      delivery_note: parsed.delivery_note,
      notes: parsed.notes,
      status: parsed.status,
      subtotal_cents: totals.subtotalCents,
      vat_amount_cents: totals.vatCents,
      total_cents: totals.totalCents
    })
    .eq("id", id)
    .eq("user_id", userId);

  if (error) {
    throw new Error(error.message);
  }
  await saveDocumentSbdAttachment({
    supabase,
    userId,
    documentId: id,
    formData,
    existingSignaturePath: existingSbd?.signature_image_path
  });
  revalidatePath("/app/dashboard");
  revalidatePath("/app/quotations");
  revalidatePath(`/app/quotations/${id}`);
  redirect(`/app/quotations/${id}`);
}

export async function deleteQuotation(formData: FormData) {
  const { supabase, userId } = await currentUserId();
  const id = z.string().uuid().parse(value(formData, "id"));
  const { data: quotation } = await supabase
    .from("documents")
    .select("id,document_number")
    .eq("id", id)
    .eq("user_id", userId)
    .eq("document_type", "quotation")
    .maybeSingle();

  if (!quotation) {
    redirect(`/app/quotations?error=${encodeURIComponent("Quotation not found.")}`);
  }

  const { error } = await supabase
    .from("documents")
    .delete()
    .eq("id", id)
    .eq("user_id", userId)
    .eq("document_type", "quotation");

  if (error) {
    redirect(`/app/quotations?error=${encodeURIComponent("Could not delete this quotation. If it has been converted to an invoice, keep it for audit history or delete the linked invoice first.")}`);
  }

  revalidatePath("/app/dashboard");
  revalidatePath("/app/quotations");
  redirect(`/app/quotations?message=${encodeURIComponent(`${quotation.document_number} deleted.`)}`);
}

export async function convertQuotationToInvoice(formData: FormData) {
  const { supabase, userId } = await currentUserId();
  const id = z.string().uuid().parse(value(formData, "id"));
  const { data: quote, error } = await supabase.from("documents").select("*").eq("id", id).eq("user_id", userId).eq("document_type", "quotation").single();
  if (error || !quote) {
    throw new Error(error?.message ?? "Quotation not found.");
  }

  const { id: _id, document_number: _number, created_at: _createdAt, updated_at: _updatedAt, finalised_at: _finalisedAt, sent_at: _sentAt, ...copy } = quote;
  const result = await supabase
    .from("documents")
    .insert({
      ...copy,
      document_type: "invoice",
      source_document_id: quote.id,
      purchase_order_number: value(formData, "purchase_order_number"),
      due_date: value(formData, "due_date") || null,
      status: "draft"
    })
    .select("id")
    .single();

  void _id;
  void _number;
  void _createdAt;
  void _updatedAt;
  void _finalisedAt;
  void _sentAt;

  if (result.error) {
    throw new Error(result.error.message);
  }
  revalidatePath("/app/invoices");
  redirect(`/app/quotations/${result.data.id}`);
}

export async function sendDocumentEmail(formData: FormData) {
  const { supabase, userId } = await currentUserId();
  const parsed = z
    .object({
      documentId: z.string().uuid(),
      recipient: z.string().email(),
      subject: z.string().min(1),
      body: z.string().min(1),
      confirmed: z.literal("on", {
        errorMap: () => ({ message: "Confirm the email before sending." })
      })
    })
    .safeParse({
      documentId: value(formData, "documentId"),
      recipient: value(formData, "recipient"),
      subject: value(formData, "subject"),
      body: value(formData, "body"),
      confirmed: value(formData, "confirmed")
    });

  if (!parsed.success) {
    redirect(`/app/quotations/${value(formData, "documentId")}/email?error=${encodeURIComponent(parsed.error.issues[0]?.message ?? "Review the email before sending.")}`);
  }

  const { data: document } = await supabase
    .from("documents")
    .select("*, letterhead_templates(*)")
    .eq("id", parsed.data.documentId)
    .eq("user_id", userId)
    .single();
  if (!document) {
    redirect(`/app/quotations/${parsed.data.documentId}/email?error=${encodeURIComponent("Document not found.")}`);
  }

  const letterhead = Array.isArray(document.letterhead_templates) ? document.letterhead_templates[0] : document.letterhead_templates;
  let sender: ReturnType<typeof resolveLetterheadEmailSender>;
  try {
    sender = resolveLetterheadEmailSender(letterhead);
  } catch (error) {
    await supabase.from("email_activity").insert({
      user_id: userId,
      document_id: parsed.data.documentId,
      recipient_email: parsed.data.recipient,
      subject: parsed.data.subject,
      status: "failed",
      sent_at: null
    });
    redirect(`/app/quotations/${parsed.data.documentId}/email?error=${encodeURIComponent(error instanceof Error ? error.message : "Configure the selected letterhead sender before sending.")}`);
  }

  let resend: Resend;
  try {
    resend = new Resend(String(requireServerEnv("RESEND_API_KEY")));
  } catch {
    await supabase.from("email_activity").insert({
      user_id: userId,
      document_id: parsed.data.documentId,
      recipient_email: parsed.data.recipient,
      subject: parsed.data.subject,
      status: "failed",
      sent_at: null
    });
    redirect(`/app/quotations/${parsed.data.documentId}/email?error=${encodeURIComponent("Email provider is not configured.")}`);
  }

  let logoUrl: string | null = null;
  const logoPath = letterhead?.logo_path;
  if (logoPath) {
    const { data: signedLogo } = await supabase.storage.from("company-assets").createSignedUrl(logoPath, 300);
    logoUrl = signedLogo?.signedUrl ?? null;
  }

  const pdfElement = createElement(QuoteForgePdfDocument, {
    document: {
      ...document,
      items: Array.isArray(document.items) ? document.items : [],
      letterhead_templates: letterhead ? { ...letterhead, logo_url: logoUrl } : null
    }
  }) as unknown as Parameters<typeof renderToBuffer>[0];
  const pdfBuffer = await renderToBuffer(pdfElement);
  const completedSbd = await createCompletedSbdPdf({ supabase, userId, documentId: parsed.data.documentId });
  const attachments = [
    {
      filename: `${document.document_number}.pdf`,
      content: pdfBuffer
    }
  ];
  if (completedSbd) {
    attachments.push({
      filename: completedSbd.filename,
      content: Buffer.from(completedSbd.bytes)
    });
  }

  const response = await resend.emails.send({
    from: sender.from,
    to: parsed.data.recipient,
    replyTo: sender.replyTo,
    subject: parsed.data.subject,
    text: parsed.data.body,
    attachments
  });

  await supabase.from("email_activity").insert({
    user_id: userId,
    document_id: parsed.data.documentId,
    recipient_email: parsed.data.recipient,
    subject: parsed.data.subject,
    status: response.error ? "failed" : "sent",
    provider_message_id: response.data?.id,
    sent_at: response.error ? null : new Date().toISOString()
  });

  if (response.error) {
    redirect(`/app/quotations/${parsed.data.documentId}/email?error=${encodeURIComponent(response.error.message)}`);
  }

  await supabase.from("documents").update({ status: "sent", sent_at: new Date().toISOString() }).eq("id", parsed.data.documentId).eq("user_id", userId);
  revalidatePath(`/app/quotations/${parsed.data.documentId}`);
  redirect(`/app/quotations/${parsed.data.documentId}/email?message=${encodeURIComponent("Email sent.")}`);
}

export type SaveableLineItem = QuoteLineItem;
