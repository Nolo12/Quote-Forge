import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { extractScope, extractScopeDocument } from "@/lib/ai";
import { createClient } from "@/lib/supabase/server";
import { isMissingStorageBucket, missingBucketMessage } from "@/lib/supabase/storage-errors";

const maxPdfBytes = 15 * 1024 * 1024;

function isUploadedFile(value: FormDataEntryValue | null): value is File {
  return (
    typeof value === "object" &&
    value !== null &&
    "arrayBuffer" in value &&
    "size" in value &&
    "type" in value &&
    typeof value.arrayBuffer === "function" &&
    typeof value.size === "number" &&
    typeof value.type === "string"
  );
}

async function verifyTemplate(supabase: Awaited<ReturnType<typeof createClient>>, templateId: string, userId: string) {
  const { data } = await supabase.from("letterhead_templates").select("id").eq("id", templateId).eq("user_id", userId).single();
  return Boolean(data);
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const contentType = request.headers.get("content-type") ?? "";

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const templateId = String(formData.get("templateId") ?? "");
      const scopeText = String(formData.get("scopeText") ?? "").trim();
      const scopeFile = formData.get("scopeFile");

      if (!templateId) {
        return NextResponse.json({ error: "Select a letterhead before extracting a scope." }, { status: 400 });
      }
      if (!(await verifyTemplate(supabase, templateId, user.id))) {
        return NextResponse.json({ error: "Selected letterhead was not found." }, { status: 404 });
      }

      if (isUploadedFile(scopeFile) && scopeFile.size > 0) {
        if (scopeFile.type !== "application/pdf") {
          return NextResponse.json({ error: "Upload a PDF scope document." }, { status: 400 });
        }
        if (scopeFile.size > maxPdfBytes) {
          return NextResponse.json({ error: "PDF scope documents must be 15MB or smaller." }, { status: 400 });
        }

        const arrayBuffer = await scopeFile.arrayBuffer();
        const base64 = Buffer.from(arrayBuffer).toString("base64");
        const rfqFilePath = `${user.id}/rfq/${randomUUID()}.pdf`;
        const { error: uploadError } = await supabase.storage.from("rfq-documents").upload(rfqFilePath, arrayBuffer, {
          contentType: "application/pdf",
          upsert: false
        });
        if (uploadError) {
          const message = isMissingStorageBucket(uploadError)
            ? missingBucketMessage("rfq-documents", "0001_initial_schema.sql")
            : "Could not save the uploaded PDF scope.";
          return NextResponse.json({ error: message }, { status: 502 });
        }

        try {
          const result = await extractScopeDocument({ mimeType: "application/pdf", base64 }, { supabase, userId: user.id });
          return NextResponse.json({ ...result, rfqFilePath, reviewRequired: true });
        } catch (error) {
          await supabase.storage.from("rfq-documents").remove([rfqFilePath]);
          throw error;
        }
      }

      if (!scopeText) {
        return NextResponse.json({ error: "Upload a PDF scope or paste scope text." }, { status: 400 });
      }

      const result = await extractScope({ content: scopeText }, { supabase, userId: user.id });
      return NextResponse.json({ ...result, reviewRequired: true });
    }

    const body = (await request.json()) as { content?: string; templateId?: string };
    if (!body.templateId) {
      return NextResponse.json({ error: "Select a letterhead before extracting a scope." }, { status: 400 });
    }
    if (!(await verifyTemplate(supabase, body.templateId, user.id))) {
      return NextResponse.json({ error: "Selected letterhead was not found." }, { status: 404 });
    }
    if (!body.content) {
      return NextResponse.json({ error: "Provide RFQ scope content." }, { status: 400 });
    }

    const result = await extractScope({ content: body.content }, { supabase, userId: user.id });
    return NextResponse.json({ ...result, reviewRequired: true });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Extraction failed.", manualFallback: true }, { status: 503 });
  }
}
