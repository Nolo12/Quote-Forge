import type { SupabaseClient } from "@supabase/supabase-js";
import { resolveSbdSignaturePath, resolveSbdUndersignedName, sbdMissingValueText } from "@/lib/sbd/defaults";
import { fillSbdPdf } from "@/lib/sbd/pdf";

type CompletedSbdResult = {
  filename: string;
  bytes: Uint8Array;
  templateName: string;
};

function asRecord(value: unknown) {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function stringRecord(value: unknown) {
  const source = asRecord(value);
  return Object.fromEntries(Object.entries(source).filter((entry): entry is [string, string] => typeof entry[1] === "string"));
}

function overlayRecord(value: unknown) {
  return asRecord(value);
}

async function downloadBytes(supabase: SupabaseClient, bucket: string, path: string) {
  const { data, error } = await supabase.storage.from(bucket).download(path);
  if (error || !data) {
    throw new Error(error?.message ?? "Could not download stored SBD file.");
  }
  return { bytes: await data.arrayBuffer(), contentType: data.type };
}

export async function createCompletedSbdPdf({
  supabase,
  userId,
  documentId
}: {
  supabase: SupabaseClient;
  userId: string;
  documentId: string;
}): Promise<CompletedSbdResult | null> {
  const { data: document } = await supabase
    .from("documents")
    .select("id,document_number,client_name")
    .eq("id", documentId)
    .eq("user_id", userId)
    .maybeSingle();
  if (!document) {
    throw new Error("Document not found.");
  }

  const { data: attachment } = await supabase
    .from("document_sbd_attachments")
    .select("*, sbd_templates(*)")
    .eq("document_id", documentId)
    .eq("user_id", userId)
    .maybeSingle();
  if (!attachment?.sbd_templates) {
    return null;
  }

  const template = Array.isArray(attachment.sbd_templates) ? attachment.sbd_templates[0] : attachment.sbd_templates;
  const original = await downloadBytes(supabase, "sbd-templates", template.storage_path);
  const signaturePath = resolveSbdSignaturePath({ attachment, template });
  const signature = signaturePath
    ? await downloadBytes(supabase, "sbd-signatures", signaturePath)
    : null;

  const bytes = await fillSbdPdf({
    pdfBytes: original.bytes,
    values: {
      undersigned_name: resolveSbdUndersignedName({ attachment, template }),
      signed_date: attachment.signed_date || sbdMissingValueText(template)
    },
    fieldMapping: stringRecord(template.field_mapping),
    overlayMapping: overlayRecord(template.overlay_mapping),
    signature: signature ? { bytes: signature.bytes, contentType: signature.contentType } : null
  });

  return {
    filename: `${document.document_number}-SBD.pdf`,
    bytes,
    templateName: template.name
  };
}
