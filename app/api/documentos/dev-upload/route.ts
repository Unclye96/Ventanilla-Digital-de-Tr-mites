import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth/auth";
import path from "node:path";
import { mkdir, writeFile } from "node:fs/promises";

/**
 * Endpoint local que sustituye al PUT presignado de S3 en modo desarrollo.
 *
 * Recibe el archivo crudo en el body (igual que S3) y lo escribe en
 * `public/uploads/<expedienteId>/<tipoDocumento>/<filename>`, de modo que
 * quede accesible vía `/uploads/...`.
 */
export async function PUT(req: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const expedienteId = searchParams.get("expedienteId");
  const tipoDocumento = searchParams.get("tipoDocumento");
  const filename = searchParams.get("filename");

  if (!expedienteId || !tipoDocumento || !filename) {
    return NextResponse.json(
      { error: "Faltan parámetros (expedienteId, tipoDocumento, filename)" },
      { status: 400 }
    );
  }

  if (filename.includes("/") || filename.includes("\\") || filename.includes("..")) {
    return NextResponse.json({ error: "Nombre de archivo inválido" }, { status: 400 });
  }

  const buffer = Buffer.from(await req.arrayBuffer());
  if (buffer.byteLength === 0) {
    return NextResponse.json({ error: "Archivo vacío" }, { status: 400 });
  }

  const dir = path.join(
    process.cwd(),
    "public",
    "uploads",
    expedienteId,
    tipoDocumento
  );
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, filename), buffer);

  return NextResponse.json({
    ok: true,
    size: buffer.byteLength,
    path: `/uploads/${expedienteId}/${tipoDocumento}/${filename}`,
  });
}
