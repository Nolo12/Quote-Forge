import { NextResponse } from "next/server";
import { buildDocumentEmailDraft } from "@/lib/email/draft";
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

  const { data: document } = await supabase.from("documents").select("*, letterhead_templates(company_name,email,phone)").eq("id", documentId).eq("user_id", user.id).single();
  if (!document?.client_email) {
    return NextResponse.json({ error: "Document with client email is required." }, { status: 404 });
  }
  const { data: profile } = await supabase.from("profiles").select("full_name,email").eq("id", user.id).maybeSingle();
  return NextResponse.json({
    provider: "template",
    data: buildDocumentEmailDraft(document, profile),
    reviewRequired: true
  });
}
