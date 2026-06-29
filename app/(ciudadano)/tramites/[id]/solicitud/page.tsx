"use client";

import { useState, useEffect, use } from "react";
import { useRouter } from "next/navigation";
import { DocumentUploader } from "@/components/ciudadano/DocumentUploader";
import { Button } from "@/components/ui/button";
import { Loader2, CheckCircle } from "lucide-react";
import type { TramiteCatalogo, DocumentoRequerido } from "@/types";

export default function SolicitudPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const [tramite, setTramite] = useState<TramiteCatalogo | null>(null);
  const [expedienteId, setExpedienteId] = useState<string | null>(null);
  const [folio, setFolio] = useState<string | null>(null);
  const [uploadedDocs, setUploadedDocs] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/tramites")
      .then((r) => r.json())
      .then((tramites: TramiteCatalogo[]) => {
        const t = tramites.find((t) => t.id === id);
        setTramite(t ?? null);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [id]);

  const crearExpediente = async () => {
    setCreating(true);
    setError(null);
    try {
      const res = await fetch("/api/expedientes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tramiteId: id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Error al crear expediente");
      setExpedienteId(data.id);
      setFolio(data.folio);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error desconocido");
    } finally {
      setCreating(false);
    }
  };

  const handleDocUploaded = (tipo: string) => {
    setUploadedDocs((prev) => new Set([...prev, tipo]));
  };

  const handleDocRemoved = (tipo: string) => {
    setUploadedDocs((prev) => {
      const next = new Set(prev);
      next.delete(tipo);
      return next;
    });
  };

  const obligatoriosDocs = tramite?.documentos_requeridos.filter((d) => d.obligatorio) ?? [];
  const allObligatoriosUploaded = obligatoriosDocs.every((d) =>
    uploadedDocs.has(d.tipo)
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  if (!tramite) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-8 text-center">
        <p className="text-gray-500">Trámite no encontrado.</p>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <h1 className="text-xl font-bold text-gray-900 mb-1">{tramite.nombre}</h1>
      <p className="text-gray-500 text-sm mb-6">Sube tus documentos para iniciar la solicitud</p>

      {/* Paso 1: Crear expediente */}
      {!expedienteId ? (
        <div className="bg-white rounded-2xl border shadow-sm p-6 text-center">
          <div className="text-5xl mb-4">📋</div>
          <h2 className="font-semibold text-gray-900 mb-2">Iniciar expediente</h2>
          <p className="text-sm text-gray-500 mb-6">
            Se creará un expediente digital con tu número de folio único. Luego podrás subir tus documentos.
          </p>
          {error && <p className="text-red-600 text-sm mb-4">{error}</p>}
          <Button onClick={crearExpediente} disabled={creating} size="lg">
            {creating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin mr-2" />
                Creando expediente...
              </>
            ) : (
              "Crear mi expediente"
            )}
          </Button>
        </div>
      ) : (
        <>
          {/* Folio */}
          <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 mb-6 flex items-center gap-3">
            <CheckCircle className="w-5 h-5 text-blue-600 shrink-0" />
            <div>
              <p className="text-xs text-blue-600 font-medium">Número de folio</p>
              <p className="text-xl font-bold text-blue-800 tracking-wider">{folio}</p>
              <p className="text-xs text-blue-500">Guarda este folio para consultar tu trámite</p>
            </div>
          </div>

          {/* Documentos */}
          <div className="space-y-4 mb-6">
            <h2 className="font-semibold text-gray-900">Sube tus documentos</h2>
            {tramite.documentos_requeridos.map((doc: DocumentoRequerido) => (
              <DocumentUploader
                key={doc.tipo}
                expedienteId={expedienteId}
                documento={doc}
                onUploaded={handleDocUploaded}
                onRemoved={handleDocRemoved}
              />
            ))}
          </div>

          {/* Progress */}
          <div className="bg-gray-50 rounded-xl p-4 mb-6">
            <div className="flex justify-between text-sm mb-2">
              <span className="text-gray-600">Progreso</span>
              <span className="font-medium text-gray-900">
                {uploadedDocs.size} / {tramite.documentos_requeridos.length} documentos
              </span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div
                className="bg-blue-600 h-2 rounded-full transition-all"
                style={{
                  width: `${(uploadedDocs.size / tramite.documentos_requeridos.length) * 100}%`,
                }}
              />
            </div>
          </div>

          {/* Ir a expediente */}
          <Button
            className="w-full"
            onClick={() => router.push(`/expediente/${folio}`)}
            disabled={!allObligatoriosUploaded}
          >
            Ver mi expediente
          </Button>
          {!allObligatoriosUploaded && (
            <p className="text-xs text-gray-400 text-center mt-2">
              Sube todos los documentos obligatorios (*) para continuar.
            </p>
          )}
        </>
      )}
    </div>
  );
}
