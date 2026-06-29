import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth/auth";
import { devStore, isDevMode } from "@/lib/dev-store";
import { z } from "zod";
import { randomUUID } from "node:crypto";

const schema = z.object({
  expedienteId: z.string().min(1),
  tipoDocumento: z.string().min(2),
  s3Key: z.string().min(5),
  publicUrl: z.string().min(1),
  tamanoBytes: z.number().int().min(1).max(5 * 1024 * 1024),
  fileName: z.string().optional(),
  mimeType: z.string().optional(),
  imageWidth: z.number().int().positive().optional(),
  imageHeight: z.number().int().positive().optional(),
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
    const expediente = devStore.getExpediente(parsed.data.expedienteId);
    if (!expediente || expediente.usuario_id !== session.user.id) {
      return NextResponse.json(
        { error: "Expediente no encontrado" },
        { status: 404 }
      );
    }

    const documento = devStore.createDocumento({
      id: randomUUID(),
      expedienteId: parsed.data.expedienteId,
      tipoDocumento: parsed.data.tipoDocumento,
      s3Key: parsed.data.s3Key,
      publicUrl: parsed.data.publicUrl,
      tamanoBytes: parsed.data.tamanoBytes,
      datosExtraidos: {
        fileName: parsed.data.fileName,
        mimeType: parsed.data.mimeType,
        imageWidth: parsed.data.imageWidth,
        imageHeight: parsed.data.imageHeight,
      },
    });

    return NextResponse.json(documento, { status: 201 });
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

  const { data: expediente } = await supabase
    .from("expedientes")
    .select("id")
    .eq("id", parsed.data.expedienteId)
    .eq("usuario_id", usuario.id)
    .single();

  if (!expediente) {
    return NextResponse.json({ error: "Expediente no encontrado" }, { status: 404 });
  }

  const { data: documento, error } = await supabase
    .from("documentos")
    .insert({
      expediente_id: parsed.data.expedienteId,
      tipo_documento: parsed.data.tipoDocumento,
      s3_key: parsed.data.s3Key,
      s3_url: parsed.data.publicUrl,
      tamano_bytes: parsed.data.tamanoBytes,
      estado_validacion: "pendiente",
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: "Error al registrar documento" }, { status: 500 });
  }

  return NextResponse.json(documento, { status: 201 });
}
