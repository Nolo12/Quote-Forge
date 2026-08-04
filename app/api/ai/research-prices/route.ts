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

function friendlyResearchError(error: unknown) {
  const message = error instanceof Error ? error.message : "";
  const lower = message.toLowerCase();
  if (lower.includes("configure browser use")) {
    return "Configure Browser Use in Settings to use market research.";
  }
  if (lower.includes("provider settings are not available") || lower.includes("apply the supabase migration") || lower.includes("browser_use_api_key")) {
    return "Browser Use is not ready yet. Apply the Supabase migration, then add your Browser Use key in Settings, or set BROWSER_USE_API_KEY locally.";
  }
  if (lower.includes("cannot be decrypted")) {
    return "Browser Use key cannot be decrypted. Check AI_SETTINGS_ENCRYPTION_KEY, then save a fresh Browser Use key in Settings.";
  }
  if (lower.includes("wrong format") || lower.includes("starts with bu_") || lower.includes("rejected this key")) {
    return "Browser Use rejected this key. Rotate it in Browser Use Cloud, save the fresh key in Settings, then test it.";
  }
  if (lower.includes("auth") || lower.includes("api key")) {
    return "Browser Use is not configured correctly. Check the API key in Settings.";
  }
  if (lower.includes("billing") || lower.includes("credit") || lower.includes("cost")) {
    return "Browser Use could not complete market research within the configured cost limit. Continue pricing manually or increase the cap in Settings.";
  }
  if (lower.includes("timed out") || lower.includes("fetch failed") || lower.includes("rate")) {
    return "Market research is temporarily unavailable. Continue pricing manually or try again later.";
  }
  return "Market research failed. Continue pricing manually.";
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
    return NextResponse.json({ error: friendlyResearchError(error), manualFallback: true }, { status: 503 });
  }
}
