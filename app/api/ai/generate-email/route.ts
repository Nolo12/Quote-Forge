import { NextResponse } from "next/server";
import { generateEmail } from "@/lib/ai";
import { centsToRand } from "@/lib/pricing/money";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const documentId = url.searchParams.get("documentId");
  if (!documentId) {
    return NextResponse.json({ error: "documentId is required." }, { status: 400 });
  }
  const supabase = await createClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: document } = await supabase.from("documents").select("*").eq("id", documentId).eq("user_id", user.id).single();
  if (!document?.client_email) {
    return NextResponse.json({ error: "Document with client email is required." }, { status: 404 });
  }
  try {
    const result = await generateEmail({
      recipient: document.client_email,
      documentNumber: document.document_number,
      documentType: document.document_type,
      total: centsToRand(Number(document.total_cents ?? 0))
    });
    return NextResponse.json({ ...result, reviewRequired: true });
  } catch {
    return NextResponse.json({
      provider: "manual",
      data: {
        recipient: document.client_email,
        subject: `${document.document_type === "invoice" ? "Invoice" : "Quotation"} ${document.document_number}`,
        body: `Good day,\n\nPlease find ${document.document_number} for your review.\n\nKind regards`
      },
      reviewRequired: true
    });
  }
}
