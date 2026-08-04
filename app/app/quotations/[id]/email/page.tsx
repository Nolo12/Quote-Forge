import { Download, FileCheck2, Mail } from "lucide-react";
import { notFound } from "next/navigation";
import { sendDocumentEmail } from "../../../actions";
import { Card, CardTitle } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { buildDocumentEmailDraft } from "@/lib/email/draft";
import { currentSouthAfricaDateString } from "@/lib/sbd/defaults";
import { createClient } from "@/lib/supabase/server";

type EmailPageProps = {
  params: { id: string };
  searchParams: { error?: string; message?: string };
};

export const dynamic = "force-dynamic";

export default async function DocumentEmailPage({ params, searchParams }: EmailPageProps) {
  const supabase = await createClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();
  if (!user) notFound();

  const [{ data: document }, { data: sbdAttachment }] = await Promise.all([
    supabase
      .from("documents")
      .select("id,user_id,document_type,document_number,client_name,client_email,rfq_number,purchase_order_number,letterhead_templates(company_name,email,phone,email_from_name,email_from_address,email_reply_to,quotation_email_template,invoice_email_template,pro_forma_email_template)")
      .eq("id", params.id)
      .eq("user_id", user.id)
      .single(),
    supabase.from("document_sbd_attachments").select("sbd_templates(name)").eq("document_id", params.id).eq("user_id", user.id).maybeSingle()
  ]);
  if (!document) notFound();

  const { data: profile } = await supabase.from("profiles").select("full_name,email").eq("id", user.id).maybeSingle();
  const draft = buildDocumentEmailDraft(
    {
      ...document,
      letterhead_templates: Array.isArray(document.letterhead_templates) ? document.letterhead_templates[0] : document.letterhead_templates
    },
    profile
  );
  const latestSbdDate = currentSouthAfricaDateString();
  const downloadVersion = encodeURIComponent(`${document.id}-${latestSbdDate}-${Date.now()}`);

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-950">
          <Mail size={22} aria-hidden="true" /> Email {document.document_number}
        </h1>
        <p className="mt-1 text-sm text-slate-600">Review the draft before sending it to {document.client_name}.</p>
      </div>

      {searchParams.error && <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">{searchParams.error}</p>}
      {searchParams.message && <p className="rounded-md bg-emerald-50 p-3 text-sm text-emerald-700">{searchParams.message}</p>}
      {!document.client_email && <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-900">Add a recipient email below before sending.</p>}
      {draft.senderAddress && <p className="rounded-md bg-slate-50 p-3 text-sm text-slate-700">This email will send from {draft.senderAddress} when its domain is listed in RESEND_VERIFIED_DOMAINS.</p>}
      {sbdAttachment?.sbd_templates && (
        <p className="rounded-md bg-slate-50 p-3 text-sm text-slate-700">
          This email will include the latest quotation PDF and a newly completed SBD PDF dated {latestSbdDate} as separate attachments.
        </p>
      )}

      <Card className={searchParams.error ? "border-red-200 bg-red-50" : ""}>
        <CardTitle>{searchParams.error ? "Email Failed? Download Instead" : "Download Attachments"}</CardTitle>
        <p className="mt-2 text-sm text-slate-700">
          You can always download the latest quotation PDF{sbdAttachment?.sbd_templates ? ` and completed SBD PDF dated ${latestSbdDate}` : ""} and send them manually if email delivery is blocked.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <a className="inline-flex h-10 items-center gap-2 rounded-md border border-slate-200 bg-white px-4 text-sm font-semibold" href={`/api/documents/${document.id}/pdf?v=${downloadVersion}`}>
            <Download size={16} aria-hidden="true" /> Download quote
          </a>
          {sbdAttachment?.sbd_templates && (
            <a className="inline-flex h-10 items-center gap-2 rounded-md border border-slate-200 bg-white px-4 text-sm font-semibold" href={`/api/documents/${document.id}/sbd?v=${downloadVersion}`}>
              <FileCheck2 size={16} aria-hidden="true" /> Download SBD
            </a>
          )}
        </div>
      </Card>

      <Card>
        <CardTitle>Email Draft</CardTitle>
        <form action={sendDocumentEmail} className="mt-5 space-y-4">
          <input name="documentId" type="hidden" value={document.id} />
          <label className="block text-sm font-medium">
            Recipient
            <Input className="mt-1" name="recipient" type="email" defaultValue={draft.recipient} required />
          </label>
          <label className="block text-sm font-medium">
            Subject
            <Input className="mt-1" name="subject" defaultValue={draft.subject} required />
          </label>
          <label className="block text-sm font-medium">
            Body
            <Textarea className="mt-1 min-h-64" name="body" defaultValue={draft.body} required />
          </label>
          <label className="flex items-center gap-2 text-sm font-medium">
            <input name="confirmed" type="checkbox" /> I reviewed this email and want to send it.
          </label>
          <div className="flex flex-wrap gap-3">
            <SubmitButton pendingText="Sending email...">
              <Mail size={16} aria-hidden="true" /> Send email
            </SubmitButton>
            <a className="inline-flex h-10 items-center rounded-md border border-slate-200 bg-white px-4 text-sm font-semibold" href={`/app/quotations/${document.id}`}>
              Back to document
            </a>
          </div>
        </form>
      </Card>
    </div>
  );
}
