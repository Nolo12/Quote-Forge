import { NextResponse } from "next/server";
import { renderToBuffer } from "@react-pdf/renderer";
import { createElement } from "react";
import { Resend } from "resend";
import { z } from "zod";
import { QuoteForgePdfDocument } from "@/lib/documents/pdf-document";
import { requireServerEnv } from "@/lib/env";
import { resolveLetterheadEmailSender } from "@/lib/email/sender";
import { createCompletedSbdPdf } from "@/lib/sbd/completed";
import { createClient } from "@/lib/supabase/server";

const sendEmailSchema = z.object({
  documentId: z.string().uuid(),
  recipient: z.string().email(),
  subject: z.string().min(1),
  body: z.string().min(1),
  confirmed: z.literal(true)
});

export async function POST(request: Request) {
  const parsed = sendEmailSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "A visible confirmation is required before sending." }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: document } = await supabase
    .from("documents")
    .select("*, letterhead_templates(*)")
    .eq("id", parsed.data.documentId)
    .eq("user_id", user.id)
    .single();
  if (!document) {
    return NextResponse.json({ error: "Document not found." }, { status: 404 });
  }

  const resend = new Resend(String(requireServerEnv("RESEND_API_KEY")));
  const letterhead = Array.isArray(document.letterhead_templates) ? document.letterhead_templates[0] : document.letterhead_templates;
  let sender: ReturnType<typeof resolveLetterheadEmailSender>;
  try {
    sender = resolveLetterheadEmailSender(letterhead);
  } catch (error) {
    await supabase.from("email_activity").insert({
      user_id: user.id,
      document_id: parsed.data.documentId,
      recipient_email: parsed.data.recipient,
      subject: parsed.data.subject,
      status: "failed",
      sent_at: null
    });
    return NextResponse.json({ error: error instanceof Error ? error.message : "Configure the selected letterhead sender before sending." }, { status: 400 });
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
  const completedSbd = await createCompletedSbdPdf({ supabase, userId: user.id, documentId: parsed.data.documentId });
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
    user_id: user.id,
    document_id: parsed.data.documentId,
    recipient_email: parsed.data.recipient,
    subject: parsed.data.subject,
    status: response.error ? "failed" : "sent",
    provider_message_id: response.data?.id,
    sent_at: response.error ? null : new Date().toISOString()
  });

  if (response.error) {
    return NextResponse.json({ error: response.error.message }, { status: 502 });
  }
  return NextResponse.json({ status: "sent", providerMessageId: response.data?.id });
}
