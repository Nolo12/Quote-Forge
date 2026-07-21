import { NextResponse } from "next/server";
import { extractLetterhead } from "@/lib/ai";

export async function POST(request: Request) {
  const body = (await request.json()) as { content?: string; mimeType?: string };
  if (!body.content) {
    return NextResponse.json({ error: "Provide text or extracted file content." }, { status: 400 });
  }
  try {
    const result = await extractLetterhead({ content: body.content, mimeType: body.mimeType });
    return NextResponse.json({ ...result, reviewRequired: true });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Extraction failed.", manualFallback: true }, { status: 503 });
  }
}
