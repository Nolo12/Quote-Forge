import { NextResponse } from "next/server";
import { researchPrices } from "@/lib/ai";
import { createClient } from "@/lib/supabase/server";

type ResearchItem = {
  id?: string;
  description?: string;
  quantity?: number;
  unit?: string;
};

function itemsQuery(items: ResearchItem[]) {
  return items
    .filter((item) => item.description?.trim())
    .slice(0, 25)
    .map((item, index) => `${index + 1}. itemId: ${item.id ?? ""}; description: ${item.description}; quantity: ${item.quantity ?? 1}; unit: ${item.unit ?? "each"}`)
    .join("\n");
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json()) as { query?: string; items?: ResearchItem[] };
  const query = Array.isArray(body.items) && body.items.some((item) => item.description?.trim()) ? itemsQuery(body.items) : body.query?.trim();

  if (!query) {
    return NextResponse.json({ error: "Search query is required." }, { status: 400 });
  }
  try {
    const result = await researchPrices({ query }, { supabase, userId: user.id });
    return NextResponse.json({
      ...result,
      notice: "Market research is provided for guidance. Confirm specifications, stock, delivery, VAT and final pricing directly with the supplier before submitting your quotation."
    });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Research failed.", manualFallback: true }, { status: 503 });
  }
}
