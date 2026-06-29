import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/auth";
import { createServiceClient } from "@/lib/supabase/server";

export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const supabase = await createServiceClient();

  const { data: usuario } = await supabase
    .from("usuarios")
    .select("id")
    .eq("llave_mx_id", session.user.id)
    .single();

  if (!usuario) {
    return NextResponse.json([]);
  }

  const { data } = await supabase
    .from("notificaciones")
    .select("*, expedientes(folio, tramites_catalogo(nombre))")
    .eq("usuario_id", usuario.id)
    .order("created_at", { ascending: false })
    .limit(50);

  return NextResponse.json(data ?? []);
}
