import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth/auth";
import { devStore, isDevMode, hasOpenAI } from "@/lib/dev-store";
import { runHeuristicValidation } from "@/lib/validation/heuristic";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { readFile } from "node:fs/promises";

const schema = z.object({
  documentoId: z.string().min(1),
  expedienteId: z.string().min(1),
});

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Datos inválidos" }, { status: 400 });
  }

  if (isDevMode) {
    const startTime = Date.now();
    const doc = devStore.getDocumento(parsed.data.documentoId);
    if (!doc || doc.expediente_id !== parsed.data.expedienteId) {
      return NextResponse.json(
        { error: "Documento no encontrado" },
        { status: 404 }
      );
    }

    const meta = (doc.datos_extraidos ?? {}) as {
      fileName?: string;
      mimeType?: string;
      imageWidth?: number;
      imageHeight?: number;
    };

    let scoreAutenticidad: number;
    let estadoValidacion: "valido" | "sospechoso" | "rechazado";
    let esSospechoso: boolean;
    let motivos: string[] = [];
    let camposExtraidos: Record<string, unknown> = {};
    let modoUsado: "openai" | "heuristica" = "heuristica";

    if (hasOpenAI) {
      try {
        const { extractDocumentData } = await import("@/lib/openai/ocr");
        const localPath = path.join(process.cwd(), "public", doc.s3_key);
        const buffer = await readFile(localPath);
        const base64 = buffer.toString("base64");
        const mime = meta.mimeType ?? "image/jpeg";
        const ocr = await extractDocumentData(base64, doc.tipo_documento, mime);
        scoreAutenticidad = ocr.scoreAutenticidad;
        esSospechoso = ocr.esSospechoso;
        estadoValidacion = ocr.esSospechoso ? "sospechoso" : "valido";
        camposExtraidos = ocr.camposExtraidos as unknown as Record<
          string,
          unknown
        >;
        modoUsado = "openai";
      } catch (err) {
        console.error(
          "OpenAI Vision falló, usando heurística local como respaldo:",
          err
        );
        const fallback = runHeuristicValidation({
          tipoDocumento: doc.tipo_documento,
          fileName: meta.fileName ?? doc.s3_key,
          fileSize: doc.tamano_bytes ?? 0,
          mimeType: meta.mimeType,
          imageWidth: meta.imageWidth,
          imageHeight: meta.imageHeight,
        });
        scoreAutenticidad = fallback.scoreAutenticidad;
        estadoValidacion = fallback.estadoValidacion;
        esSospechoso = fallback.esSospechoso;
        motivos = fallback.motivos;
        camposExtraidos = fallback.camposExtraidos;
      }
    } else {
      // Recoge los otros documentos del expediente (ya validados, no
      // rechazados, distinto tipo) para hacer cross-validacion por nombre.
      const otrosDocumentos = devStore
        .listDocumentosByExpediente(parsed.data.expedienteId)
        .filter(
          (d) =>
            d.id !== doc.id &&
            d.estado_validacion !== "rechazado"
        )
        .map((d) => {
          const otraMeta = (d.datos_extraidos ?? {}) as { fileName?: string };
          return {
            tipoDocumento: d.tipo_documento,
            fileName: otraMeta.fileName ?? d.s3_key,
          };
        });

      const heur = runHeuristicValidation({
        tipoDocumento: doc.tipo_documento,
        fileName: meta.fileName ?? doc.s3_key,
        fileSize: doc.tamano_bytes ?? 0,
        mimeType: meta.mimeType,
        imageWidth: meta.imageWidth,
        imageHeight: meta.imageHeight,
        otrosDocumentos,
      });
      scoreAutenticidad = heur.scoreAutenticidad;
      estadoValidacion = heur.estadoValidacion;
      esSospechoso = heur.esSospechoso;
      motivos = heur.motivos;
      camposExtraidos = heur.camposExtraidos;
    }

    devStore.updateDocumento(doc.id, {
      estado_validacion: estadoValidacion,
      score_autenticidad: scoreAutenticidad,
      datos_extraidos: {
        ...meta,
        ...camposExtraidos,
        motivos,
        modo: modoUsado,
      },
    });

    const allDocs = devStore.listDocumentosByExpediente(
      parsed.data.expedienteId
    );
    const scores = allDocs
      .map((d) => d.score_autenticidad)
      .filter((s): s is number => s !== null && s !== undefined);
    const avgScore =
      scores.length > 0
        ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
        : scoreAutenticidad;

    const estadoAnterior =
      devStore.getExpediente(parsed.data.expedienteId)?.estado ?? "recibido";

    devStore.updateExpediente(parsed.data.expedienteId, {
      estado: "validacion_ia",
      score_autenticidad: avgScore,
    });

    devStore.addHistorial({
      id: randomUUID(),
      expedienteId: parsed.data.expedienteId,
      estadoAnterior,
      estadoNuevo: "validacion_ia",
      actor: "ia",
      notas: `Validación ${modoUsado}. Score: ${scoreAutenticidad}. Estado: ${estadoValidacion}.`,
    });

    return NextResponse.json({
      success: true,
      estadoValidacion,
      scoreAutenticidad,
      esSospechoso,
      motivos,
      tiempoMs: Date.now() - startTime,
      modo: modoUsado,
      dev: true,
    });
  }

  // Modo producción: usa Supabase + OpenAI + S3 + Twilio + Resend.
  const [{ createServiceClient }, { extractDocumentData, imageUrlToBase64 }, { generatePresignedDownload }, { sendSMS, buildSMSMessage }, { sendEstadoEmail }] = await Promise.all([
    import("@/lib/supabase/server"),
    import("@/lib/openai/ocr"),
    import("@/lib/s3/upload"),
    import("@/lib/twilio/sms"),
    import("@/lib/resend/email"),
  ]);

  const supabase = await createServiceClient();
  const startTime = Date.now();

  const { data: doc, error: docError } = await supabase
    .from("documentos")
    .select("*")
    .eq("id", parsed.data.documentoId)
    .eq("expediente_id", parsed.data.expedienteId)
    .single();

  if (docError || !doc) {
    return NextResponse.json({ error: "Documento no encontrado" }, { status: 404 });
  }

  try {
    await supabase
      .from("expedientes")
      .update({ estado: "validacion_ia", updated_at: new Date().toISOString() })
      .eq("id", parsed.data.expedienteId);

    const downloadUrl = await generatePresignedDownload(doc.s3_key as string, 300);
    const imageBase64 = await imageUrlToBase64(downloadUrl);
    const mimeType = (doc.s3_key as string).endsWith(".pdf")
      ? "application/pdf"
      : "image/jpeg";

    const ocrResult = await extractDocumentData(
      imageBase64,
      doc.tipo_documento as string,
      mimeType
    );

    const elapsed = Date.now() - startTime;

    const confianzaValues = Object.values(ocrResult.confianzaPorCampo) as number[];
    const precisionPromedio =
      confianzaValues.length > 0
        ? confianzaValues.reduce((a, b) => a + b, 0) / confianzaValues.length
        : null;

    await supabase.from("validaciones_ia").insert({
      documento_id: doc.id,
      modelo: "gpt-4o",
      resultado: ocrResult as unknown as Record<string, unknown>,
      precision: precisionPromedio,
      tiempo_procesamiento_ms: elapsed,
    });

    const estadoValidacion = ocrResult.esSospechoso ? "sospechoso" : "valido";

    await supabase
      .from("documentos")
      .update({
        estado_validacion: estadoValidacion,
        datos_extraidos: ocrResult.camposExtraidos as unknown as Record<string, unknown>,
        score_autenticidad: ocrResult.scoreAutenticidad,
      })
      .eq("id", doc.id);

    const { data: allDocs } = await supabase
      .from("documentos")
      .select("estado_validacion, score_autenticidad")
      .eq("expediente_id", parsed.data.expedienteId);

    const allValidated = (allDocs ?? []).every(
      (d) => d.estado_validacion !== "pendiente"
    );
    const hasSuspicious = (allDocs ?? []).some(
      (d) => d.estado_validacion === "sospechoso"
    );

    const scores = (allDocs ?? [])
      .map((d) => d.score_autenticidad)
      .filter((s): s is number => s !== null && s !== undefined);
    const avgScore =
      scores.length > 0
        ? scores.reduce((a, b) => a + b, 0) / scores.length
        : ocrResult.scoreAutenticidad;

    const nuevoEstado = allValidated
      ? hasSuspicious
        ? "revision_manual"
        : "revision_manual"
      : "validacion_ia";

    await supabase
      .from("expedientes")
      .update({
        estado: nuevoEstado,
        score_autenticidad: Math.round(avgScore),
        updated_at: new Date().toISOString(),
      })
      .eq("id", parsed.data.expedienteId);

    await supabase.from("historial_estados").insert({
      expediente_id: parsed.data.expedienteId,
      estado_anterior: "validacion_ia",
      estado_nuevo: nuevoEstado,
      actor: "ia",
      notas: `Score autenticidad: ${ocrResult.scoreAutenticidad}. Sospechoso: ${ocrResult.esSospechoso}`,
    });

    if (allValidated) {
      const { data: expediente } = await supabase
        .from("expedientes")
        .select("folio, tramites_catalogo(nombre), usuarios(nombre, email, telefono)")
        .eq("id", parsed.data.expedienteId)
        .single();

      if (expediente) {
        const tramite = expediente.tramites_catalogo as unknown as { nombre: string } | null;
        const usuario = expediente.usuarios as unknown as {
          nombre: string | null;
          email: string | null;
          telefono: string | null;
        } | null;
        const tramiteNombre = tramite?.nombre ?? "Apoyo";

        if (usuario?.telefono) {
          await sendSMS(
            usuario.telefono,
            buildSMSMessage(expediente.folio, nuevoEstado, tramiteNombre)
          );
        }
        if (usuario?.email) {
          await sendEstadoEmail(
            usuario.email,
            usuario.nombre ?? "Ciudadano",
            expediente.folio,
            nuevoEstado,
            tramiteNombre,
            process.env.NEXTAUTH_URL ?? "https://apoyos.municipio.gob.mx"
          );
        }
      }
    }

    return NextResponse.json({
      success: true,
      estadoValidacion,
      scoreAutenticidad: ocrResult.scoreAutenticidad,
      esSospechoso: ocrResult.esSospechoso,
      tiempoMs: elapsed,
    });
  } catch (err) {
    console.error("Error en validación IA:", err);
    await supabase
      .from("documentos")
      .update({ estado_validacion: "sospechoso" })
      .eq("id", doc.id);
    return NextResponse.json(
      { error: "Error en el proceso de validación" },
      { status: 500 }
    );
  }
}
