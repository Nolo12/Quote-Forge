import { renderToStream } from "@react-pdf/renderer";
import { createElement } from "react";
import { NextResponse } from "next/server";
import { QuoteForgePdfDocument } from "@/lib/documents/pdf-document";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: { id: string } }) {
  const { id } = params;
  const supabase = await createClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: document } = await supabase.from("documents").select("*, letterhead_templates(*)").eq("id", id).eq("user_id", user.id).single();
  if (!document) {
    return NextResponse.json({ error: "Document not found." }, { status: 404 });
  }

  let logoUrl: string | null = null;
  const logoPath = document.letterhead_templates?.logo_path;
  if (logoPath) {
    const { data: signedLogo } = await supabase.storage.from("company-assets").createSignedUrl(logoPath, 300);
    logoUrl = signedLogo?.signedUrl ?? null;
  }

  const pdfElement = createElement(QuoteForgePdfDocument, {
    document: {
      ...document,
      items: Array.isArray(document.items) ? document.items : [],
      letterhead_templates: document.letterhead_templates ? { ...document.letterhead_templates, logo_url: logoUrl } : null
    }
  }) as unknown as Parameters<typeof renderToStream>[0];
  const stream = await renderToStream(pdfElement);
  return new Response(stream as unknown as BodyInit, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${document.document_number}.pdf"`,
      "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
      Pragma: "no-cache",
      Expires: "0",
      "X-Content-Type-Options": "nosniff"
    }
  });
}
