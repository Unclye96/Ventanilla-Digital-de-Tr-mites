import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth/auth";
import { devStore, isDevMode } from "@/lib/dev-store";
import path from "node:path";
import { unlink } from "node:fs/promises";

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  if (isDevMode) {
    const doc = devStore.getDocumento(id);
    if (!doc) {
      return NextResponse.json(
        { error: "Documento no encontrado" },
        { status: 404 }
      );
    }

    const expediente = devStore.getExpediente(doc.expediente_id);
    if (!expediente || expediente.usuario_id !== session.user.id) {
      return NextResponse.json({ error: "No autorizado" }, { status: 403 });
    }

    if (doc.s3_key && doc.s3_key.startsWith("uploads/")) {
      const localPath = path.join(process.cwd(), "public", doc.s3_key);
      try {
        await unlink(localPath);
      } catch {
        // El archivo puede no existir; ignoramos.
      }
    }

    devStore.deleteDocumento(id);
    return NextResponse.json({ ok: true });
  }

  const [{ createServiceClient }, { deleteS3Object }] = await Promise.all([
    import("@/lib/supabase/server"),
    import("@/lib/s3/upload"),
  ]);
  const supabase = await createServiceClient();

  const { data: usuario } = await supabase
    .from("usuarios")
    .select("id")
    .eq("llave_mx_id", session.user.id)
    .single();

  if (!usuario) {
    return NextResponse.json({ error: "Usuario no encontrado" }, { status: 404 });
  }

  const { data: doc } = await supabase
    .from("documentos")
    .select("id, s3_key, expediente_id, expedientes!inner(usuario_id)")
    .eq("id", id)
    .single();

  if (!doc) {
    return NextResponse.json({ error: "Documento no encontrado" }, { status: 404 });
  }

  const expediente = doc.expedientes as unknown as { usuario_id: string } | null;
  if (!expediente || expediente.usuario_id !== usuario.id) {
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  }

  try {
    await deleteS3Object(doc.s3_key as string);
  } catch (err) {
    console.error("Error eliminando archivo de S3:", err);
  }

  const { error } = await supabase.from("documentos").delete().eq("id", id);
  if (error) {
    return NextResponse.json(
      { error: "Error al eliminar documento" },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true });
}
