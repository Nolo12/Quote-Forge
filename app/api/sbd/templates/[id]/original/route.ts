import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(_request: Request, { params }: { params: { id: string } }) {
  const supabase = await createClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: template } = await supabase
    .from("sbd_templates")
    .select("name,storage_path")
    .eq("id", params.id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!template) {
    return NextResponse.json({ error: "SBD document not found." }, { status: 404 });
  }

  const { data, error } = await supabase.storage.from("sbd-templates").download(template.storage_path);
  if (error || !data) {
    return NextResponse.json({ error: "Could not download the SBD document." }, { status: 404 });
  }

  return new Response(await data.arrayBuffer(), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${template.name}.pdf"`
    }
  });
}
