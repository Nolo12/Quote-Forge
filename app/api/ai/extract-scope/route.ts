import { NextResponse } from "next/server";
import { extractScope } from "@/lib/ai";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json()) as { content?: string };
  if (!body.content) {
    return NextResponse.json({ error: "Provide RFQ scope content." }, { status: 400 });
  }
  try {
    const result = await extractScope({ content: body.content });
    return NextResponse.json({ ...result, reviewRequired: true });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Extraction failed.", manualFallback: true }, { status: 503 });
  }
}
