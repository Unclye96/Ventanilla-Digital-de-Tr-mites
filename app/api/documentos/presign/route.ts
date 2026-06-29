import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth/auth";
import { MAX_FILE_SIZE_BYTES } from "@/lib/s3/upload";
import { isDevMode, hasS3 } from "@/lib/dev-store";
import { z } from "zod";

const schema = z.object({
  expedienteId: z.string().min(1),
  tipoDocumento: z.string().min(2).max(50),
  contentType: z.string().regex(/^(image\/(jpeg|png|webp)|application\/pdf)$/),
  fileSize: z.number().int().min(1).max(MAX_FILE_SIZE_BYTES),
  fileExtension: z.string().regex(/^(jpg|jpeg|png|webp|pdf)$/),
});

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Datos inválidos", detalle: parsed.error.flatten() },
      { status: 400 }
    );
  }

  if (parsed.data.fileSize > MAX_FILE_SIZE_BYTES) {
    return NextResponse.json(
      { error: "El archivo excede el límite de 5 MB" },
      { status: 413 }
    );
  }

  const timestamp = Date.now();
  const filename = `${timestamp}.${parsed.data.fileExtension}`;
  const s3Key = `uploads/${parsed.data.expedienteId}/${parsed.data.tipoDocumento}/${filename}`;

  if (isDevMode || !hasS3) {
    const uploadUrl = `/api/documentos/dev-upload?expedienteId=${encodeURIComponent(
      parsed.data.expedienteId
    )}&tipoDocumento=${encodeURIComponent(
      parsed.data.tipoDocumento
    )}&filename=${encodeURIComponent(filename)}`;

    return NextResponse.json({
      uploadUrl,
      s3Key,
      publicUrl: `/uploads/${parsed.data.expedienteId}/${parsed.data.tipoDocumento}/${filename}`,
      dev: true,
    });
  }

  const { generatePresignedUpload } = await import("@/lib/s3/upload");
  const result = await generatePresignedUpload(
    parsed.data.expedienteId,
    parsed.data.tipoDocumento,
    parsed.data.contentType,
    parsed.data.fileExtension
  );

  return NextResponse.json(result);
}
