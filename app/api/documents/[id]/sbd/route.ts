import { NextResponse } from "next/server";
import { createCompletedSbdPdf } from "@/lib/sbd/completed";
import { createClient } from "@/lib/supabase/server";

export async function GET(_request: Request, { params }: { params: { id: string } }) {
  const supabase = await createClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const completedSbd = await createCompletedSbdPdf({ supabase, userId: user.id, documentId: params.id });
  if (!completedSbd) {
    return NextResponse.json({ error: "No SBD is selected for this quotation." }, { status: 404 });
  }

  return new Response(completedSbd.bytes as BodyInit, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${completedSbd.filename}"`
    }
  });
}
