import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth/auth";
import { checkAdmin } from "@/lib/auth/session";
import { devStore, isDevMode } from "@/lib/dev-store";

async function getCatalogo(req: NextRequest): Promise<Map<string, { id: string; nombre: string; descripcion: string }>> {
  try {
    const res = await fetch(`${req.nextUrl.origin}/api/tramites`, {
      cache: "no-store",
    });
    if (!res.ok) return new Map();
    const tramites: Array<{ id: string; nombre: string; descripcion: string }> =
      await res.json();
    return new Map(tramites.map((t) => [t.id, t]));
  } catch {
    return new Map();
  }
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ folio: string }> }
) {
  const { folio } = await params;
  const session = await auth();
  if (!(await checkAdmin(session))) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  if (isDevMode) {
    const expediente = devStore.getExpedienteByFolio(folio);
    if (!expediente) {
      return NextResponse.json(
        { error: "Expediente no encontrado" },
        { status: 404 }
      );
    }

    const catalogo = await getCatalogo(req);
    const tramite = catalogo.get(expediente.tramite_id) ?? null;

    const documentos = devStore
      .listDocumentosByExpediente(expediente.id)
      .map((d) => ({
        ...d,
        // En modo dev s3_url ya apunta a /uploads/... (servido por Next).
        validaciones_ia: [],
      }));

    const historial = devStore.listHistorialByExpediente(expediente.id);

    return NextResponse.json({
      ...expediente,
      tramites_catalogo: tramite,
      usuarios: {
        id: expediente.usuario_id,
        nombre: "Ciudadano de Prueba",
        apellido_paterno: "Demo",
        apellido_materno: "",
        email: "dev@example.com",
        telefono: null,
        curp: "PRUE800101HDFXXX01",
      },
      documentos,
      historial_estados: historial,
    });
  }

  const [{ createServiceClient }, { generatePresignedDownload }] =
    await Promise.all([
      import("@/lib/supabase/server"),
      import("@/lib/s3/upload"),
    ]);
  const supabase = await createServiceClient();

  const { data: expediente, error } = await supabase
    .from("expedientes")
    .select(
      `*, tramites_catalogo(*), usuarios(*), documentos(*, validaciones_ia(*)), historial_estados(*)`
    )
    .eq("folio", folio.toUpperCase())
    .single();

  if (error || !expediente) {
    return NextResponse.json(
      { error: "Expediente no encontrado" },
      { status: 404 }
    );
  }

  if (expediente.documentos) {
    const docs = expediente.documentos as Array<{
      s3_key: string;
      [key: string]: unknown;
    }>;
    (expediente as Record<string, unknown>).documentos = await Promise.all(
      docs.map(async (doc) => ({
        ...doc,
        s3_url: await generatePresignedDownload(doc.s3_key),
      }))
    );
  }

  return NextResponse.json(expediente);
}
