import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth/auth";
import { checkAdmin } from "@/lib/auth/session";
import { devStore, isDevMode } from "@/lib/dev-store";

async function getCatalogo(req: NextRequest): Promise<Map<string, string>> {
  try {
    const res = await fetch(`${req.nextUrl.origin}/api/tramites`, {
      cache: "no-store",
    });
    if (!res.ok) return new Map();
    const tramites: Array<{ id: string; nombre: string }> = await res.json();
    return new Map(tramites.map((t) => [t.id, t.nombre]));
  } catch {
    return new Map();
  }
}

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!(await checkAdmin(session))) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  if (isDevMode) {
    const catalogo = await getCatalogo(req);
    const expedientes = devStore.listAllExpedientes();
    const documentos = devStore.listAllDocumentos();

    const estadoCount: Record<string, number> = {};
    const tramiteCount: Record<string, number> = {};
    let expedientesHoy = 0;
    const porHora: Record<number, number> = {};
    for (let h = 0; h < 24; h++) porHora[h] = 0;

    for (const exp of expedientes) {
      estadoCount[exp.estado] = (estadoCount[exp.estado] ?? 0) + 1;
      const nombre = catalogo.get(exp.tramite_id) ?? "Desconocido";
      tramiteCount[nombre] = (tramiteCount[nombre] ?? 0) + 1;
      const created = new Date(exp.created_at);
      if (created >= today) {
        expedientesHoy++;
        porHora[created.getHours()] = (porHora[created.getHours()] ?? 0) + 1;
      }
    }

    const validados = documentos.filter(
      (d) => d.estado_validacion !== "pendiente"
    );
    const scoresDocs = validados
      .map((d) => d.score_autenticidad)
      .filter((s): s is number => s !== null && s !== undefined);
    const precisionPromedio = scoresDocs.length
      ? Math.round(scoresDocs.reduce((a, b) => a + b, 0) / scoresDocs.length)
      : 0;

    return NextResponse.json({
      resumen: {
        totalExpedientes: expedientes.length,
        expedientesHoy,
        pendientesRevision: estadoCount["revision_manual"] ?? 0,
        resueltos: estadoCount["resuelto"] ?? 0,
      },
      porEstado: estadoCount,
      porTramite: tramiteCount,
      ia: {
        totalValidaciones: validados.length,
        precisionPromedio,
        tiempoPromedioMs: 120,
      },
      chatbot: {
        totalConversaciones: 0,
        tasaEscalacion: 0,
        satisfaccionPromedio: 0,
      },
      expedientesPorHora: Object.entries(porHora).map(([hora, count]) => ({
        hora: `${hora}:00`,
        count,
      })),
    });
  }

  const { createServiceClient } = await import("@/lib/supabase/server");
  const supabase = await createServiceClient();

  const [
    { count: totalCount },
    { count: todayCount },
    { data: porEstado },
    { data: porTramite },
    { data: validacionesIA },
    { data: chatbotStats },
    { data: expedientesUltimos7 },
  ] = await Promise.all([
    supabase.from("expedientes").select("id", { count: "exact" }),
    supabase
      .from("expedientes")
      .select("id", { count: "exact" })
      .gte("created_at", today.toISOString()),
    supabase.from("expedientes").select("estado"),
    supabase.from("expedientes").select("tramite_id, tramites_catalogo(nombre)"),
    supabase
      .from("validaciones_ia")
      .select("precision, tiempo_procesamiento_ms, created_at"),
    supabase
      .from("conversaciones_chatbot")
      .select("escalada_a_funcionario, satisfaccion, ended_at"),
    supabase
      .from("expedientes")
      .select("created_at, estado")
      .gte(
        "created_at",
        new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()
      ),
  ]);

  const estadoCount: Record<string, number> = {};
  (porEstado ?? []).forEach((e) => {
    estadoCount[e.estado] = (estadoCount[e.estado] ?? 0) + 1;
  });

  const tramiteCount: Record<string, number> = {};
  (porTramite ?? []).forEach((e) => {
    const tc = e.tramites_catalogo as unknown as { nombre: string } | null;
    const nombre = tc?.nombre ?? "Desconocido";
    tramiteCount[nombre] = (tramiteCount[nombre] ?? 0) + 1;
  });

  const precisions = (validacionesIA ?? [])
    .map((v) => v.precision ?? 0)
    .filter(Boolean);
  const tiempos = (validacionesIA ?? [])
    .map((v) => v.tiempo_procesamiento_ms ?? 0)
    .filter(Boolean);
  const precisionPromedio = precisions.length
    ? precisions.reduce((a, b) => a + b, 0) / precisions.length
    : 0;
  const tiempoPromedio = tiempos.length
    ? tiempos.reduce((a, b) => a + b, 0) / tiempos.length
    : 0;

  const totalConv = (chatbotStats ?? []).length;
  const escaladas = (chatbotStats ?? []).filter(
    (c) => c.escalada_a_funcionario
  ).length;
  const satisfacciones = (chatbotStats ?? [])
    .map((c) => c.satisfaccion)
    .filter(Boolean) as number[];
  const satisfaccionPromedio = satisfacciones.length
    ? satisfacciones.reduce((a, b) => a + b, 0) / satisfacciones.length
    : 0;

  const porHora: Record<number, number> = {};
  for (let h = 0; h < 24; h++) porHora[h] = 0;
  (expedientesUltimos7 ?? []).forEach((e) => {
    if (new Date(e.created_at) >= today) {
      const h = new Date(e.created_at).getHours();
      porHora[h] = (porHora[h] ?? 0) + 1;
    }
  });

  return NextResponse.json({
    resumen: {
      totalExpedientes: totalCount ?? 0,
      expedientesHoy: todayCount ?? 0,
      pendientesRevision: estadoCount["revision_manual"] ?? 0,
      resueltos: estadoCount["resuelto"] ?? 0,
    },
    porEstado: estadoCount,
    porTramite: tramiteCount,
    ia: {
      totalValidaciones: validacionesIA?.length ?? 0,
      precisionPromedio: Math.round(precisionPromedio),
      tiempoPromedioMs: Math.round(tiempoPromedio),
    },
    chatbot: {
      totalConversaciones: totalConv,
      tasaEscalacion: totalConv
        ? Math.round((escaladas / totalConv) * 100)
        : 0,
      satisfaccionPromedio: Math.round(satisfaccionPromedio * 10) / 10,
    },
    expedientesPorHora: Object.entries(porHora).map(([hora, count]) => ({
      hora: `${hora}:00`,
      count,
    })),
  });
}
