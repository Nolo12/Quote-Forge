import { NextResponse } from "next/server";
import { Resend } from "resend";
import { z } from "zod";
import { requireServerEnv } from "@/lib/env";
import { resolveLetterheadEmailSender } from "@/lib/email/sender";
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
    .select("id,letterhead_templates(company_name,email,email_from_name,email_from_address,email_reply_to)")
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
  const response = await resend.emails.send({
    from: sender.from,
    to: parsed.data.recipient,
    replyTo: sender.replyTo,
    subject: parsed.data.subject,
    text: parsed.data.body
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
