import { NextResponse } from "next/server";
import { extractLetterhead } from "@/lib/ai";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json()) as { content?: string; mimeType?: string };
  if (!body.content) {
    return NextResponse.json({ error: "Provide text or extracted file content." }, { status: 400 });
  }
  try {
    const result = await extractLetterhead({ content: body.content, mimeType: body.mimeType }, { supabase, userId: user.id });
    return NextResponse.json({ ...result, reviewRequired: true });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Extraction failed.", manualFallback: true }, { status: 503 });
  }
}
