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

  const [
    { data: expedientes },
    { data: validaciones },
    { data: conversaciones },
  ] = await Promise.all([
    supabase
      .from("expedientes")
      .select("estado, created_at, score_autenticidad"),
    supabase
      .from("validaciones_ia")
      .select("precision, tiempo_procesamiento_ms"),
    supabase
      .from("conversaciones_chatbot")
      .select("escalada_a_funcionario, satisfaccion"),
  ]);

  const total = expedientes?.length ?? 0;
  const resueltos =
    expedientes?.filter((e) => e.estado === "resuelto").length ?? 0;
  const rechazados =
    expedientes?.filter((e) => e.estado === "rechazado").length ?? 0;
  const pendientes =
    expedientes?.filter(
      (e) => e.estado === "revision_manual" || e.estado === "recibido"
    ).length ?? 0;

  const scores = (expedientes ?? [])
    .map((e) => e.score_autenticidad)
    .filter((s): s is number => s !== null && s !== undefined);
  const scorePromedio = scores.length
    ? scores.reduce((a, b) => a + b, 0) / scores.length
    : 0;

  const precisions = (validaciones ?? [])
    .map((v) => v.precision)
    .filter((p): p is number => p !== null && p !== undefined);
  const precisionPromedio = precisions.length
    ? precisions.reduce((a, b) => a + b, 0) / precisions.length
    : 0;

  const totalConv = conversaciones?.length ?? 0;
  const escaladas =
    conversaciones?.filter((c) => c.escalada_a_funcionario).length ?? 0;

  const now = new Date().toLocaleString("es-MX");

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<title>Reporte Ejecutivo — Portal Apoyos</title>
<style>
  body { font-family: Arial, sans-serif; margin: 40px; color: #111827; }
  h1 { color: #1d4ed8; font-size: 24px; }
  h2 { color: #374151; font-size: 16px; border-bottom: 1px solid #e5e7eb; padding-bottom: 8px; margin-top: 24px; }
  .meta { color: #6b7280; font-size: 12px; margin-bottom: 24px; }
  .grid { display: grid; grid-template-columns: 1fr 1fr 1fr 1fr; gap: 16px; margin: 16px 0; }
  .stat { background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 8px; padding: 16px; text-align: center; }
  .stat-value { font-size: 32px; font-weight: bold; color: #1d4ed8; }
  .stat-label { font-size: 12px; color: #6b7280; margin-top: 4px; }
  table { width: 100%; border-collapse: collapse; margin-top: 12px; }
  th { background: #f3f4f6; text-align: left; padding: 8px 12px; font-size: 12px; color: #6b7280; }
  td { padding: 8px 12px; font-size: 13px; border-bottom: 1px solid #f3f4f6; }
</style>
</head>
<body>
  <h1>&#127963; Reporte Ejecutivo &mdash; Portal de Apoyos Municipales</h1>
  <p class="meta">Generado el ${now}</p>

  <h2>Resumen General</h2>
  <div class="grid">
    <div class="stat">
      <div class="stat-value">${total}</div>
      <div class="stat-label">Total Expedientes</div>
    </div>
    <div class="stat">
      <div class="stat-value" style="color:#22c55e">${resueltos}</div>
      <div class="stat-label">Aprobados</div>
    </div>
    <div class="stat">
      <div class="stat-value" style="color:#ef4444">${rechazados}</div>
      <div class="stat-label">Rechazados</div>
    </div>
    <div class="stat">
      <div class="stat-value" style="color:#f59e0b">${pendientes}</div>
      <div class="stat-label">Pendientes</div>
    </div>
  </div>

  <h2>Validaci&oacute;n IA</h2>
  <table>
    <tr><th>M&eacute;trica</th><th>Valor</th></tr>
    <tr><td>Total validaciones realizadas</td><td>${validaciones?.length ?? 0}</td></tr>
    <tr><td>Precisi&oacute;n promedio OCR</td><td>${Math.round(precisionPromedio)}%</td></tr>
    <tr><td>Score de autenticidad promedio</td><td>${Math.round(scorePromedio)}%</td></tr>
  </table>

  <h2>Chatbot ApoBot</h2>
  <table>
    <tr><th>M&eacute;trica</th><th>Valor</th></tr>
    <tr><td>Total conversaciones</td><td>${totalConv}</td></tr>
    <tr><td>Conversaciones escaladas a funcionario</td><td>${escaladas}</td></tr>
    <tr><td>Tasa de escalaci&oacute;n</td><td>${totalConv ? Math.round((escaladas / totalConv) * 100) : 0}%</td></tr>
  </table>

  <p style="margin-top:40px; font-size:11px; color:#9ca3af;">
    Este reporte es confidencial y de uso exclusivo del personal autorizado del Gobierno Municipal.
  </p>
  <script>window.onload = () => window.print();</script>
</body>
</html>`;

  return new NextResponse(html, {
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}
