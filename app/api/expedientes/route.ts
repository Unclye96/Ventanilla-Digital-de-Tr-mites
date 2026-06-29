import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth/auth";
import { devStore, isDevMode } from "@/lib/dev-store";
import { generateFolio } from "@/lib/utils";
import { z } from "zod";
import { randomUUID } from "node:crypto";

const createSchema = z.object({
  tramiteId: z.string().min(1),
});

async function getCatalogo(req: NextRequest): Promise<Map<string, { nombre: string; descripcion: string }>> {
  const origin = req.nextUrl.origin;
  const res = await fetch(`${origin}/api/tramites`, { cache: "no-store" });
  if (!res.ok) return new Map();
  const tramites: Array<{ id: string; nombre: string; descripcion: string }> =
    await res.json();
  return new Map(tramites.map((t) => [t.id, { nombre: t.nombre, descripcion: t.descripcion }]));
}

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  if (isDevMode) {
    const catalogo = await getCatalogo(req);
    const expedientes = devStore
      .listExpedientesByUser(session.user.id)
      .map((exp) => {
        const documentos = devStore.listDocumentosByExpediente(exp.id);
        const tramite = catalogo.get(exp.tramite_id);
        return {
          ...exp,
          tramites_catalogo: tramite
            ? { id: exp.tramite_id, nombre: tramite.nombre, descripcion: tramite.descripcion }
            : null,
          documentos: documentos.map((d) => ({
            id: d.id,
            tipo_documento: d.tipo_documento,
            estado_validacion: d.estado_validacion,
            score_autenticidad: d.score_autenticidad,
            created_at: d.created_at,
          })),
        };
      });
    return NextResponse.json(expedientes);
  }

  const { createServiceClient } = await import("@/lib/supabase/server");
  const supabase = await createServiceClient();

  const { data: usuario } = await supabase
    .from("usuarios")
    .select("id")
    .eq("llave_mx_id", session.user.id)
    .single();

  if (!usuario) {
    return NextResponse.json({ error: "Usuario no encontrado" }, { status: 404 });
  }

  const { data, error } = await supabase
    .from("expedientes")
    .select(`
      *,
      tramites_catalogo(id, nombre, descripcion),
      documentos(id, tipo_documento, estado_validacion, score_autenticidad, created_at)
    `)
    .eq("usuario_id", usuario.id)
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: "Error al cargar expedientes" }, { status: 500 });
  }

  return NextResponse.json(data);
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Datos inválidos" }, { status: 400 });
  }

  if (isDevMode) {
    const catalogo = await getCatalogo(req);
    if (!catalogo.has(parsed.data.tramiteId)) {
      return NextResponse.json({ error: "Trámite no encontrado" }, { status: 404 });
    }

    const expediente = devStore.createExpediente({
      id: randomUUID(),
      folio: generateFolio(),
      usuarioId: session.user.id,
      tramiteId: parsed.data.tramiteId,
    });

    devStore.addHistorial({
      id: randomUUID(),
      expedienteId: expediente.id,
      estadoAnterior: null,
      estadoNuevo: "recibido",
      actor: "sistema",
      notas: "Expediente creado por el ciudadano (modo desarrollo)",
    });

    return NextResponse.json(expediente, { status: 201 });
  }

  const { createServiceClient } = await import("@/lib/supabase/server");
  const supabase = await createServiceClient();

  const { data: usuario } = await supabase
    .from("usuarios")
    .select("id")
    .eq("llave_mx_id", session.user.id)
    .single();

  if (!usuario) {
    return NextResponse.json({ error: "Usuario no encontrado" }, { status: 404 });
  }

  const folio = generateFolio();

  const { data: expediente, error } = await supabase
    .from("expedientes")
    .insert({
      folio,
      usuario_id: usuario.id,
      tramite_id: parsed.data.tramiteId,
      estado: "recibido",
      prioridad: "media",
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: "Error al crear expediente" }, { status: 500 });
  }

  await supabase.from("historial_estados").insert({
    expediente_id: expediente.id,
    estado_anterior: null,
    estado_nuevo: "recibido",
    actor: "sistema",
    notas: "Expediente creado por el ciudadano",
  });

  return NextResponse.json(expediente, { status: 201 });
}
