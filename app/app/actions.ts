"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { calculateDocumentTotals } from "@/lib/pricing/engine";
import { documentSchema, letterheadSchema, type QuoteLineItem } from "@/lib/validation/documents";

function value(formData: FormData, key: string) {
  return String(formData.get(key) ?? "");
}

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

export async function saveLetterhead(formData: FormData) {
  const { supabase, userId } = await currentUserId();
  const parsed = letterheadSchema.parse({
    id: value(formData, "id") || undefined,
    name: value(formData, "name"),
    company_name: value(formData, "company_name"),
    reg_no: value(formData, "reg_no"),
    csd_number: value(formData, "csd_number"),
    vat_number: value(formData, "vat_number"),
    address: value(formData, "address"),
    email: value(formData, "email"),
    phone: value(formData, "phone"),
    website: value(formData, "website"),
    banking_details: {
      bank: value(formData, "bank"),
      account_name: value(formData, "account_name"),
      account_number: value(formData, "account_number"),
      branch_code: value(formData, "branch_code")
    },
    is_default: formData.get("is_default") === "on"
  });

  if (parsed.is_default) {
    await supabase.from("letterhead_templates").update({ is_default: false }).eq("user_id", userId);
  }

  const payload = { ...parsed, user_id: userId };
  const result = parsed.id
    ? await supabase.from("letterhead_templates").update(payload).eq("id", parsed.id).eq("user_id", userId)
    : await supabase.from("letterhead_templates").insert(payload);

  if (result.error) {
    throw new Error(result.error.message);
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

export async function saveDocument(formData: FormData) {
  const { supabase, userId } = await currentUserId();
  const items = z.array(documentSchema.shape.items.element).parse(JSON.parse(value(formData, "items")));
  const parsed = documentSchema.parse({
    template_id: value(formData, "template_id") || null,
    document_type: value(formData, "document_type") || "quotation",
    rfq_number: value(formData, "rfq_number"),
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
  revalidatePath("/app/quotations");
  redirect(`/app/quotations/${result.data.id}`);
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

export type SaveableLineItem = QuoteLineItem;
