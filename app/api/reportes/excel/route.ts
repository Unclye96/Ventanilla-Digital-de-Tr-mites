import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/auth";
import { checkAdmin } from "@/lib/auth/session";
import { createServiceClient } from "@/lib/supabase/server";
import ExcelJS from "exceljs";

export async function GET() {
  const session = await auth();
  if (!(await checkAdmin(session))) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const supabase = await createServiceClient();
  const { data: expedientes } = await supabase
    .from("expedientes")
    .select(
      `folio, estado, prioridad, score_autenticidad, created_at, updated_at, tramites_catalogo(nombre), usuarios(nombre, apellido_paterno, curp, email)`
    )
    .order("created_at", { ascending: false });

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Portal Apoyos Municipales";
  workbook.created = new Date();

  const sheet = workbook.addWorksheet("Expedientes", {
    pageSetup: { paperSize: 9, orientation: "landscape" },
  });

  sheet.columns = [
    { header: "Folio", key: "folio", width: 20 },
    { header: "Trámite", key: "tramite", width: 30 },
    { header: "Ciudadano", key: "ciudadano", width: 35 },
    { header: "CURP", key: "curp", width: 20 },
    { header: "Estado", key: "estado", width: 20 },
    { header: "Prioridad", key: "prioridad", width: 12 },
    { header: "Score IA (%)", key: "score", width: 14 },
    { header: "Fecha solicitud", key: "created_at", width: 22 },
    { header: "Última actualización", key: "updated_at", width: 22 },
  ];

  // Header styling
  sheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
  sheet.getRow(1).fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF1a3c6b" },
  };

  (expedientes ?? []).forEach((e) => {
    const tramite = e.tramites_catalogo as unknown as { nombre: string } | null;
    const usuario = e.usuarios as unknown as {
      nombre: string | null;
      apellido_paterno: string | null;
      curp: string | null;
    } | null;

    sheet.addRow({
      folio: e.folio,
      tramite: tramite?.nombre ?? "",
      ciudadano: [usuario?.nombre, usuario?.apellido_paterno]
        .filter(Boolean)
        .join(" "),
      curp: usuario?.curp ?? "",
      estado: e.estado,
      prioridad: e.prioridad,
      score: e.score_autenticidad ?? "",
      created_at: new Date(e.created_at).toLocaleString("es-MX"),
      updated_at: new Date(e.updated_at).toLocaleString("es-MX"),
    });
  });

  // Alternate row colors
  sheet.eachRow((row, rowNumber) => {
    if (rowNumber > 1 && rowNumber % 2 === 0) {
      row.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFF3F4F6" },
      };
    }
  });

  const buffer = await workbook.xlsx.writeBuffer();

  return new NextResponse(buffer as ArrayBuffer, {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="expedientes-${new Date().toISOString().slice(0, 10)}.xlsx"`,
    },
  });
}
