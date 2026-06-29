"use client";

import { useState, useEffect, use } from "react";
import { EstadoSemaforo } from "@/components/ciudadano/EstadoSemaforo";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/utils";
import { Loader2, FileText, Download, Clock } from "lucide-react";
import type { Expediente, EstadoExpediente } from "@/types";

export default function ExpedienteDetallePage({
  params,
}: {
  params: Promise<{ folio: string }>;
}) {
  const { folio } = use(params);
  const [expediente, setExpediente] = useState<Expediente | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchExpediente = async () => {
    try {
      const res = await fetch(`/api/expedientes/${folio.toUpperCase()}`);
      if (!res.ok) throw new Error("No encontrado");
      const data = await res.json();
      setExpediente(data);
    } catch {
      setError("Expediente no encontrado");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchExpediente();
    // Poll every 15s while in AI validation
    const interval = setInterval(() => {
      if (expediente?.estado === "validacion_ia" || expediente?.estado === "recibido") {
        fetchExpediente();
      }
    }, 15000);
    return () => clearInterval(interval);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [folio, expediente?.estado]);

  const DOC_ESTADO_COLORS: Record<string, string> = {
    pendiente: "bg-gray-100 text-gray-600",
    valido: "bg-green-100 text-green-700",
    sospechoso: "bg-yellow-100 text-yellow-700",
    rechazado: "bg-red-100 text-red-700",
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  if (error || !expediente) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-12 text-center">
        <p className="text-red-500 font-medium">{error ?? "Error al cargar expediente"}</p>
      </div>
    );
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const expedienteAny = expediente as any;
  const tramite =
    (expedienteAny.tramites_catalogo as { nombre: string } | undefined) ??
    expediente.tramite;
  const historial = ((expedienteAny.historial_estados as unknown[]) ?? []) as Array<{
    id: string;
    estado_nuevo: string;
    actor: string;
    notas: string | null;
    created_at: string;
  }>;

  return (
    <div className="max-w-2xl mx-auto px-4 py-8 space-y-6">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2 mb-1">
          <h1 className="text-xl font-bold text-gray-900">
            {(tramite as { nombre: string } | undefined)?.nombre ?? "Expediente"}
          </h1>
        </div>
        <p className="font-mono text-gray-500 text-sm">{expediente.folio}</p>
        <p className="text-xs text-gray-400 mt-0.5">
          Iniciado el {formatDate(expediente.created_at)}
        </p>
      </div>

      {/* Estado semáforo */}
      <div className="bg-white rounded-2xl border p-6 shadow-sm">
        <h2 className="font-semibold text-gray-900 mb-4">Estado del trámite</h2>
        <EstadoSemaforo estado={expediente.estado as EstadoExpediente} />

        {expediente.score_autenticidad !== null && (
          <div className="mt-4 p-3 bg-gray-50 rounded-lg flex items-center gap-3">
            <div>
              <p className="text-xs text-gray-500">Score de autenticidad IA</p>
              <p className="text-2xl font-bold text-gray-800">{expediente.score_autenticidad}%</p>
            </div>
            <div
              className="w-2 h-12 rounded-full ml-auto"
              style={{
                background:
                  (expediente.score_autenticidad ?? 0) > 75
                    ? "#22c55e"
                    : (expediente.score_autenticidad ?? 0) > 50
                    ? "#f59e0b"
                    : "#ef4444",
              }}
            />
          </div>
        )}

        {expediente.notas_funcionario && (
          <div className="mt-4 p-3 bg-orange-50 border border-orange-200 rounded-lg">
            <p className="text-xs text-orange-600 font-medium mb-1">Nota del funcionario</p>
            <p className="text-sm text-orange-800">{expediente.notas_funcionario}</p>
          </div>
        )}
      </div>

      {/* Documentos */}
      {expediente.documentos && expediente.documentos.length > 0 && (
        <div className="bg-white rounded-2xl border p-6 shadow-sm">
          <h2 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <FileText className="w-5 h-5 text-blue-600" />
            Documentos del expediente
          </h2>
          <div className="space-y-3">
            {expediente.documentos.map((doc) => (
              <div key={doc.id} className="flex items-center gap-3 p-3 rounded-lg border">
                <FileText className="w-5 h-5 text-gray-400 shrink-0" />
                <div className="flex-1">
                  <p className="text-sm font-medium text-gray-800 capitalize">
                    {doc.tipo_documento.replace(/_/g, " ")}
                  </p>
                  <span
                    className={`text-xs px-2 py-0.5 rounded-full ${
                      DOC_ESTADO_COLORS[doc.estado_validacion] ?? "bg-gray-100 text-gray-600"
                    }`}
                  >
                    {doc.estado_validacion}
                  </span>
                </div>
                {doc.score_autenticidad !== null && (
                  <span className="text-xs text-gray-500">{doc.score_autenticidad}%</span>
                )}
                {doc.s3_url && (
                  <a
                    href={doc.s3_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-blue-600 hover:text-blue-800"
                  >
                    <Download className="w-4 h-4" />
                  </a>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Historial */}
      {historial.length > 0 && (
        <div className="bg-white rounded-2xl border p-6 shadow-sm">
          <h2 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <Clock className="w-5 h-5 text-blue-600" />
            Historial del trámite
          </h2>
          <div className="relative pl-4 space-y-4">
            <div className="absolute left-0 top-0 bottom-0 w-px bg-gray-200" />
            {[...historial].reverse().map((h) => (
              <div key={h.id} className="relative pl-4">
                <div className="absolute -left-1.5 top-1.5 w-3 h-3 rounded-full bg-blue-500" />
                <p className="text-sm font-medium text-gray-800 capitalize">
                  {h.estado_nuevo.replace(/_/g, " ")}
                </p>
                <p className="text-xs text-gray-400">
                  {h.actor} · {formatDate(h.created_at)}
                </p>
                {h.notas && (
                  <p className="text-xs text-gray-500 mt-0.5">{h.notas}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
