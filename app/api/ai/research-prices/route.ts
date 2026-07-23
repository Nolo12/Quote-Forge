import { NextResponse } from "next/server";
import { researchPrices } from "@/lib/ai";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json()) as { query?: string };
  if (!body.query) {
    return NextResponse.json({ error: "Search query is required." }, { status: 400 });
  }
  try {
    const result = await researchPrices({ query: body.query }, { supabase, userId: user.id });
    return NextResponse.json({
      ...result,
      notice: "Market research is provided for guidance. Confirm specifications, stock, delivery, VAT and final pricing directly with the supplier before submitting your quotation."
    });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Research failed.", manualFallback: true }, { status: 503 });
  }
}
