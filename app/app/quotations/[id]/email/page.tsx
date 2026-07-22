import { Mail } from "lucide-react";
import { notFound } from "next/navigation";
import { sendDocumentEmail } from "../../../actions";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { generateEmail } from "@/lib/ai";
import { emailDraftSchema } from "@/lib/ai/schemas";
import { centsToRand } from "@/lib/pricing/money";
import { createClient } from "@/lib/supabase/server";

type EmailPageProps = {
  params: { id: string };
  searchParams: { error?: string; message?: string };
};

export default async function DocumentEmailPage({ params, searchParams }: EmailPageProps) {
  const supabase = await createClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();
  if (!user) notFound();

  const { data: document } = await supabase
    .from("documents")
    .select("id,user_id,document_type,document_number,client_name,client_email,total_cents")
    .eq("id", params.id)
    .eq("user_id", user.id)
    .single();
  if (!document) notFound();

  const fallback = {
    recipient: document.client_email ?? "",
    subject: `${document.document_type === "invoice" ? "Invoice" : "Quotation"} ${document.document_number}`,
    body: `Good day,\n\nPlease find ${document.document_number} for your review.\n\nKind regards`
  };

  let draft = fallback;
  if (document.client_email) {
    try {
      const result = await generateEmail({
        recipient: document.client_email,
        documentNumber: document.document_number,
        documentType: document.document_type,
        total: centsToRand(Number(document.total_cents ?? 0))
      });
      draft = emailDraftSchema.parse(result.data);
    } catch {
      draft = fallback;
    }
  }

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
      {!document.client_email && <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-900">Add a client email before sending.</p>}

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
            <Button type="submit" disabled={!document.client_email}>
              <Mail size={16} aria-hidden="true" /> Send email
            </Button>
            <a className="inline-flex h-10 items-center rounded-md border border-slate-200 bg-white px-4 text-sm font-semibold" href={`/app/quotations/${document.id}`}>
              Back to document
            </a>
          </div>
        </form>
      </Card>
    </div>
  );
}
