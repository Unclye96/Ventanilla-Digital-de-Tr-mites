"use client";

import { useState, useRef, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { formatBytes, MAX_FILE_SIZE } from "@/lib/utils";
import {
  Camera,
  Upload,
  X,
  CheckCircle,
  AlertCircle,
  AlertTriangle,
  Loader2,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface DocumentoRequerido {
  tipo: string;
  nombre: string;
  descripcion: string;
  obligatorio: boolean;
}

interface DocumentUploaderProps {
  expedienteId: string;
  documento: DocumentoRequerido;
  onUploaded: (tipo: string, documentoId: string) => void;
  onRemoved?: (tipo: string) => void;
}

type UploadStatus =
  | "idle"
  | "uploading"
  | "validating"
  | "done"
  | "error"
  | "deleting";

type EstadoValidacion = "valido" | "sospechoso" | "rechazado";

async function getImageDimensions(
  file: File
): Promise<{ width: number; height: number } | null> {
  if (!file.type.startsWith("image/")) return null;
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve({ width: img.naturalWidth, height: img.naturalHeight });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    img.src = url;
  });
}

export function DocumentUploader({
  expedienteId,
  documento,
  onUploaded,
  onRemoved,
}: DocumentUploaderProps) {
  const [status, setStatus] = useState<UploadStatus>("idle");
  const [preview, setPreview] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [score, setScore] = useState<number | null>(null);
  const [resultado, setResultado] = useState<EstadoValidacion | null>(null);
  const [motivos, setMotivos] = useState<string[]>([]);
  const [documentoId, setDocumentoId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const processFile = useCallback(
    async (file: File) => {
      setError(null);
      setMotivos([]);
      setResultado(null);
      setScore(null);

      if (file.size > MAX_FILE_SIZE) {
        setError(`El archivo excede el límite de 5 MB (${formatBytes(file.size)})`);
        return;
      }

      const allowedTypes = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
      if (!allowedTypes.includes(file.type)) {
        setError("Formato no soportado. Use JPG, PNG, WEBP o PDF.");
        return;
      }

      setFileName(file.name);

      if (file.type.startsWith("image/")) {
        const reader = new FileReader();
        reader.onload = (e) => setPreview(e.target?.result as string);
        reader.readAsDataURL(file);
      } else {
        setPreview(null);
      }

      const dimensions = await getImageDimensions(file);

      setStatus("uploading");

      try {
        const ext = file.name.split(".").pop()?.toLowerCase() ?? "jpg";

        const presignRes = await fetch("/api/documentos/presign", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            expedienteId,
            tipoDocumento: documento.tipo,
            contentType: file.type,
            fileSize: file.size,
            fileExtension: ext,
          }),
        });

        if (!presignRes.ok) {
          const err = await presignRes.json();
          throw new Error(err.error ?? "Error al obtener URL de carga");
        }

        const { uploadUrl, s3Key, publicUrl } = await presignRes.json();

        const uploadRes = await fetch(uploadUrl, {
          method: "PUT",
          body: file,
          headers: { "Content-Type": file.type },
        });

        if (!uploadRes.ok) throw new Error("Error al subir el archivo");

        const docRes = await fetch("/api/documentos", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            expedienteId,
            tipoDocumento: documento.tipo,
            s3Key,
            publicUrl,
            tamanoBytes: file.size,
            fileName: file.name,
            mimeType: file.type,
            imageWidth: dimensions?.width,
            imageHeight: dimensions?.height,
          }),
        });

        const docData = await docRes.json();
        if (!docRes.ok) {
          throw new Error(docData.error ?? "Error al registrar documento");
        }

        setStatus("validating");

        const validRes = await fetch("/api/documentos/validar", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            documentoId: docData.id,
            expedienteId,
          }),
        });

        const validData = await validRes.json();
        const estadoVal: EstadoValidacion =
          (validData.estadoValidacion as EstadoValidacion) ?? "valido";
        setScore(validData.scoreAutenticidad ?? null);
        setResultado(estadoVal);
        setMotivos(Array.isArray(validData.motivos) ? validData.motivos : []);
        setDocumentoId(docData.id);
        setStatus("done");

        // Solo cuenta como subido si NO fue rechazado.
        if (estadoVal !== "rechazado") {
          onUploaded(documento.tipo, docData.id);
        }
      } catch (err) {
        console.error(err);
        setError(err instanceof Error ? err.message : "Error al procesar el archivo");
        setStatus("error");
      }
    },
    [expedienteId, documento, onUploaded]
  );

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processFile(file);
  };

  const reset = () => {
    setStatus("idle");
    setPreview(null);
    setFileName(null);
    setError(null);
    setScore(null);
    setResultado(null);
    setMotivos([]);
    setDocumentoId(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
    if (cameraInputRef.current) cameraInputRef.current.value = "";
  };

  const handleDelete = async () => {
    if (!documentoId) {
      reset();
      onRemoved?.(documento.tipo);
      return;
    }
    setStatus("deleting");
    setError(null);
    try {
      const res = await fetch(`/api/documentos/${documentoId}`, {
        method: "DELETE",
      });
      if (!res.ok && res.status !== 404) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error ?? "No se pudo eliminar el documento");
      }
      // Solo notifica al padre si efectivamente estaba contado.
      if (resultado !== "rechazado") {
        onRemoved?.(documento.tipo);
      }
      reset();
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : "Error al eliminar");
      setStatus("done");
    }
  };

  const containerColor = (() => {
    if (status === "error") return "border-red-300 bg-red-50";
    if (status === "done") {
      if (resultado === "rechazado") return "border-red-300 bg-red-50";
      if (resultado === "sospechoso") return "border-yellow-300 bg-yellow-50";
      return "border-green-300 bg-green-50";
    }
    return "border-dashed border-gray-300 bg-gray-50";
  })();

  const scoreColor = (() => {
    if (resultado === "rechazado") return "text-red-700";
    if (resultado === "sospechoso") return "text-yellow-700";
    return "text-green-700";
  })();

  const resultadoLabel = (() => {
    if (resultado === "rechazado") return "Archivo rechazado";
    if (resultado === "sospechoso") return "Documento sospechoso";
    return "Validado";
  })();

  return (
    <div className={cn("rounded-xl border-2 p-4 transition-all", containerColor)}>
      <div className="flex items-start justify-between mb-3">
        <div>
          <p className="font-medium text-gray-900 text-sm">
            {documento.nombre}
            {documento.obligatorio && (
              <span className="text-red-500 ml-1">*</span>
            )}
          </p>
          <p className="text-xs text-gray-500 mt-0.5">{documento.descripcion}</p>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {status === "done" && resultado === "valido" && (
            <CheckCircle className="w-5 h-5 text-green-500" />
          )}
          {status === "done" && resultado === "sospechoso" && (
            <AlertTriangle className="w-5 h-5 text-yellow-500" />
          )}
          {status === "done" && resultado === "rechazado" && (
            <AlertCircle className="w-5 h-5 text-red-500" />
          )}
          {status === "done" && (
            <button
              type="button"
              onClick={handleDelete}
              aria-label="Eliminar documento"
              title="Eliminar documento"
              className="ml-1 p-1 rounded-full text-gray-400 hover:bg-red-100 hover:text-red-600 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          {status === "deleting" && (
            <Loader2 className="w-5 h-5 text-red-500 animate-spin" />
          )}
          {status === "error" && (
            <AlertCircle className="w-5 h-5 text-red-500" />
          )}
        </div>
      </div>

      {/* Preview */}
      {preview && (
        <div className="relative mb-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={preview}
            alt="Previsualización"
            className="w-full h-36 object-cover rounded-lg"
          />
          {status === "idle" && (
            <button
              onClick={reset}
              className="absolute top-1 right-1 bg-white rounded-full p-0.5 shadow"
            >
              <X className="w-4 h-4 text-gray-600" />
            </button>
          )}
        </div>
      )}

      {fileName && !preview && (
        <div className="flex items-center gap-2 mb-3 bg-white rounded-lg p-2 border">
          <Upload className="w-4 h-4 text-gray-400" />
          <span className="text-xs text-gray-600 truncate">{fileName}</span>
        </div>
      )}

      {/* Status */}
      {status === "uploading" && (
        <div className="flex items-center gap-2 text-blue-600 text-sm mb-3">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>Subiendo documento...</span>
        </div>
      )}
      {status === "validating" && (
        <div className="flex items-center gap-2 text-yellow-600 text-sm mb-3">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>La IA está validando el documento...</span>
        </div>
      )}
      {status === "done" && score !== null && (
        <div className={cn("text-sm font-medium mb-2", scoreColor)}>
          {resultadoLabel} — Autenticidad: {score}%
        </div>
      )}
      {status === "done" && motivos.length > 0 && (
        <ul className="text-xs text-gray-600 list-disc list-inside space-y-0.5 mb-3">
          {motivos.map((m, i) => (
            <li key={i}>{m}</li>
          ))}
        </ul>
      )}
      {status === "deleting" && (
        <div className="flex items-center gap-2 text-red-600 text-sm mb-3">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>Eliminando documento...</span>
        </div>
      )}
      {error && <p className="text-xs text-red-600 mb-3">{error}</p>}

      {status === "done" && resultado === "rechazado" && (
        <p className="text-xs text-red-700 mb-3">
          Borra este archivo con la X y sube uno que sí corresponda al documento solicitado.
        </p>
      )}

      {/* Actions */}
      {(status === "idle" || status === "error") && (
        <div className="flex gap-2">
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={handleFileChange}
          />
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,application/pdf"
            className="hidden"
            onChange={handleFileChange}
          />
          <Button
            variant="outline"
            size="sm"
            className="flex-1"
            onClick={() => cameraInputRef.current?.click()}
          >
            <Camera className="w-4 h-4 mr-1" />
            Cámara
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="flex-1"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload className="w-4 h-4 mr-1" />
            Archivo
          </Button>
          {status === "error" && (
            <Button variant="ghost" size="sm" onClick={reset}>
              <X className="w-4 h-4" />
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
