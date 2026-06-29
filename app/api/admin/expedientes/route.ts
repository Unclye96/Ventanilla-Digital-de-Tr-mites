import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth/auth";
import { checkAdmin } from "@/lib/auth/session";
import { devStore, isDevMode } from "@/lib/dev-store";
import { z } from "zod";
import { randomUUID } from "node:crypto";

const updateSchema = z.object({
  expedienteId: z.string().min(1),
  estado: z.enum(["recibido", "validacion_ia", "revision_manual", "resuelto", "rechazado"]),
  notas: z.string().optional(),
});

async function getCatalogo(req: NextRequest): Promise<Map<string, { nombre: string }>> {
  try {
    const res = await fetch(`${req.nextUrl.origin}/api/tramites`, {
      cache: "no-store",
    });
    if (!res.ok) return new Map();
    const tramites: Array<{ id: string; nombre: string }> = await res.json();
    return new Map(tramites.map((t) => [t.id, { nombre: t.nombre }]));
  } catch {
    return new Map();
  }
}

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!(await checkAdmin(session))) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const url = new URL(req.url);
  const estado = url.searchParams.get("estado");
  const tramiteId = url.searchParams.get("tramiteId");
  const page = parseInt(url.searchParams.get("page") ?? "1");
  const limit = 20;

  if (isDevMode) {
    const catalogo = await getCatalogo(req);
    let lista = devStore.listAllExpedientes();
    if (estado) lista = lista.filter((e) => e.estado === estado);
    if (tramiteId) lista = lista.filter((e) => e.tramite_id === tramiteId);

    const total = lista.length;
    const paginada = lista.slice((page - 1) * limit, page * limit);

    const data = paginada.map((exp) => {
      const documentos = devStore.listDocumentosByExpediente(exp.id);
      const tramite = catalogo.get(exp.tramite_id);
      return {
        ...exp,
        tramites_catalogo: tramite
          ? { id: exp.tramite_id, nombre: tramite.nombre }
          : null,
        usuarios: {
          id: exp.usuario_id,
          nombre: "Ciudadano de Prueba",
          apellido_paterno: "Demo",
          email: "dev@example.com",
          telefono: null,
        },
        documentos: documentos.map((d) => ({
          id: d.id,
          tipo_documento: d.tipo_documento,
          estado_validacion: d.estado_validacion,
          score_autenticidad: d.score_autenticidad,
        })),
      };
    });

    return NextResponse.json({ data, total, page, limit });
  }

  const { createServiceClient } = await import("@/lib/supabase/server");
  const supabase = await createServiceClient();

  let query = supabase
    .from("expedientes")
    .select(
      `*, tramites_catalogo(id, nombre), usuarios(id, nombre, apellido_paterno, email, telefono), documentos(id, tipo_documento, estado_validacion, score_autenticidad)`,
      { count: "exact" }
    )
    .order("created_at", { ascending: false })
    .range((page - 1) * limit, page * limit - 1);

  if (estado) query = query.eq("estado", estado);
  if (tramiteId) query = query.eq("tramite_id", tramiteId);

  const { data, error, count } = await query;

  if (error) {
    return NextResponse.json({ error: "Error al cargar expedientes" }, { status: 500 });
  }

  return NextResponse.json({ data, total: count, page, limit });
}

export async function PATCH(req: NextRequest) {
  const session = await auth();
  if (!(await checkAdmin(session))) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Datos inválidos" }, { status: 400 });
  }

  if (isDevMode) {
    const exp = devStore.getExpediente(parsed.data.expedienteId);
    if (!exp) {
      return NextResponse.json(
        { error: "Expediente no encontrado" },
        { status: 404 }
      );
    }

    const estadoAnterior = exp.estado;
    devStore.updateExpediente(parsed.data.expedienteId, {
      estado: parsed.data.estado,
      notas_funcionario: parsed.data.notas ?? null,
    });

    devStore.addHistorial({
      id: randomUUID(),
      expedienteId: parsed.data.expedienteId,
      estadoAnterior,
      estadoNuevo: parsed.data.estado,
      actor: "funcionario",
      notas: parsed.data.notas ?? null,
    });

    return NextResponse.json({ success: true });
  }

  const [{ createServiceClient }, { sendSMS, buildSMSMessage }, { sendEstadoEmail }] =
    await Promise.all([
      import("@/lib/supabase/server"),
      import("@/lib/twilio/sms"),
      import("@/lib/resend/email"),
    ]);

  const supabase = await createServiceClient();

  const { data: exp } = await supabase
    .from("expedientes")
    .select("estado, folio, tramites_catalogo(nombre), usuarios(nombre, email, telefono)")
    .eq("id", parsed.data.expedienteId)
    .single();

  if (!exp) {
    return NextResponse.json({ error: "Expediente no encontrado" }, { status: 404 });
  }

  await supabase
    .from("expedientes")
    .update({
      estado: parsed.data.estado,
      notas_funcionario: parsed.data.notas ?? null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", parsed.data.expedienteId);

  await supabase.from("historial_estados").insert({
    expediente_id: parsed.data.expedienteId,
    estado_anterior: exp.estado,
    estado_nuevo: parsed.data.estado,
    actor: "funcionario",
    notas: parsed.data.notas ?? null,
  });

  const tramite = exp.tramites_catalogo as unknown as { nombre: string } | null;
  const usuario = exp.usuarios as unknown as {
    nombre: string | null;
    email: string | null;
    telefono: string | null;
  } | null;
  const tramiteNombre = tramite?.nombre ?? "Apoyo";

  if (usuario?.telefono) {
    await sendSMS(usuario.telefono, buildSMSMessage(exp.folio, parsed.data.estado, tramiteNombre));
  }
  if (usuario?.email) {
    await sendEstadoEmail(
      usuario.email,
      usuario.nombre ?? "Ciudadano",
      exp.folio,
      parsed.data.estado,
      tramiteNombre,
      process.env.NEXTAUTH_URL ?? ""
    );
  }

  return NextResponse.json({ success: true });
}
