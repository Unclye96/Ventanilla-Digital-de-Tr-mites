import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/auth";
import { checkAdmin } from "@/lib/auth/session";
import { createServiceClient } from "@/lib/supabase/server";

export async function GET() {
  const session = await auth();
  if (!(await checkAdmin(session))) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const supabase = await createServiceClient();
  const { data } = await supabase
    .from("conversaciones_chatbot")
    .select("*, mensajes_chatbot(*)")
    .order("created_at", { ascending: false })
    .limit(50);

  return NextResponse.json(data ?? []);
}
