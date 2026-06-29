import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth/auth";
import { devStore, isDevMode } from "@/lib/dev-store";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ folio: string }> }
) {
  const { folio } = await params;
  const session = await auth();

  if (isDevMode) {
    const expediente = devStore.getExpedienteByFolio(folio);
    if (!expediente) {
      return NextResponse.json({ error: "Expediente no encontrado" }, { status: 404 });
    }

    const origin = req.nextUrl.origin;
    let tramite: { id: string; nombre: string; descripcion: string } | null = null;
    try {
      const res = await fetch(`${origin}/api/tramites`, { cache: "no-store" });
      if (res.ok) {
        const tramites: Array<{ id: string; nombre: string; descripcion: string }> =
          await res.json();
        const found = tramites.find((t) => t.id === expediente.tramite_id);
        if (found)
          tramite = {
            id: found.id,
            nombre: found.nombre,
            descripcion: found.descripcion,
          };
      }
    } catch {
      // Catálogo no disponible: omitir el join.
    }

    if (!session?.user) {
      return NextResponse.json({
        folio: expediente.folio,
        estado: expediente.estado,
        tramite: tramite ? { nombre: tramite.nombre } : null,
        created_at: expediente.created_at,
        updated_at: expediente.updated_at,
      });
    }

    const documentos = devStore
      .listDocumentosByExpediente(expediente.id)
      .map((d) => ({ ...d, validaciones_ia: [] }));
    const historial = devStore.listHistorialByExpediente(expediente.id);

    return NextResponse.json({
      ...expediente,
      tramites_catalogo: tramite,
      documentos,
      historial_estados: historial,
    });
  }

  const [{ createServiceClient }, { generatePresignedDownload }] = await Promise.all([
    import("@/lib/supabase/server"),
    import("@/lib/s3/upload"),
  ]);
  const supabase = await createServiceClient();

  const { data: expediente, error } = await supabase
    .from("expedientes")
    .select(`
      *,
      tramites_catalogo(id, nombre, descripcion, documentos_requeridos),
      usuarios(id, nombre, apellido_paterno, apellido_materno, email, curp),
      documentos(*, validaciones_ia(*)),
      historial_estados(*)
    `)
    .eq("folio", folio.toUpperCase())
    .single();

  if (error || !expediente) {
    return NextResponse.json({ error: "Expediente no encontrado" }, { status: 404 });
  }

  if (!session?.user) {
    return NextResponse.json({
      folio: expediente.folio,
      estado: expediente.estado,
      tramite: { nombre: (expediente.tramites_catalogo as { nombre: string }).nombre },
      created_at: expediente.created_at,
      updated_at: expediente.updated_at,
    });
  }

  if (expediente.documentos) {
    expediente.documentos = await Promise.all(
      (expediente.documentos as Array<{ s3_key: string; s3_url?: string }>).map(async (doc) => ({
        ...doc,
        s3_url: await generatePresignedDownload(doc.s3_key),
      }))
    );
  }

  return NextResponse.json(expediente);
}
