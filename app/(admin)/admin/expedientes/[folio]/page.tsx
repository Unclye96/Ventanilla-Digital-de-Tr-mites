"use client";

import { useState, useEffect, use, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate } from "@/lib/utils";
import {
  ArrowLeft,
  CheckCircle,
  XCircle,
  Clock,
  FileText,
  Loader2,
  AlertTriangle,
  AlertCircle,
  ExternalLink,
} from "lucide-react";

const ESTADO_BADGE: Record<
  string,
  "default" | "warning" | "orange" | "success" | "destructive" | "secondary"
> = {
  recibido: "default",
  validacion_ia: "warning",
  revision_manual: "orange",
  resuelto: "success",
  rechazado: "destructive",
};

const ESTADO_LABELS: Record<string, string> = {
  recibido: "Recibido",
  validacion_ia: "Validación IA",
  revision_manual: "Revisión Manual",
  resuelto: "Resuelto",
  rechazado: "Rechazado",
};

const DOC_BADGE_COLOR: Record<string, string> = {
  pendiente: "bg-gray-100 text-gray-700",
  valido: "bg-green-100 text-green-700",
  sospechoso: "bg-yellow-100 text-yellow-700",
  rechazado: "bg-red-100 text-red-700",
};

interface DocumentoVista {
  id: string;
  tipo_documento: string;
  estado_validacion: string;
  score_autenticidad: number | null;
  s3_url: string | null;
  datos_extraidos: Record<string, unknown> | null;
  tamano_bytes: number | null;
  created_at: string;
}

interface ExpedienteDetalle {
  id: string;
  folio: string;
  estado: string;
  prioridad: string;
  score_autenticidad: number | null;
  notas_funcionario: string | null;
  created_at: string;
  updated_at: string;
  tramites_catalogo: { id: string; nombre: string; descripcion?: string } | null;
  usuarios: {
    id: string;
    nombre: string | null;
    apellido_paterno: string | null;
    apellido_materno: string | null;
    email: string | null;
    telefono: string | null;
    curp: string | null;
  };
  documentos: DocumentoVista[];
  historial_estados: Array<{
    id: string;
    estado_anterior: string | null;
    estado_nuevo: string;
    actor: string;
    notas: string | null;
    created_at: string;
  }>;
}

export default function AdminExpedienteDetalle({
  params,
}: {
  params: Promise<{ folio: string }>;
}) {
  const { folio } = use(params);
  const router = useRouter();
  const [exp, setExp] = useState<ExpedienteDetalle | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [notasModal, setNotasModal] = useState<{ estado: string } | null>(null);
  const [notas, setNotas] = useState("");

  const fetchExp = useCallback(async () => {
    setLoading(true);
    const res = await fetch(`/api/admin/expedientes/${folio}`);
    if (res.ok) setExp(await res.json());
    setLoading(false);
  }, [folio]);

  useEffect(() => {
    fetchExp();
  }, [fetchExp]);

  const cambiarEstado = async (estado: string, notasText?: string) => {
    if (!exp) return;
    setActionLoading(true);
    await fetch("/api/admin/expedientes", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        expedienteId: exp.id,
        estado,
        notas: notasText,
      }),
    });
    setActionLoading(false);
    setNotasModal(null);
    setNotas("");
    fetchExp();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  if (!exp) {
    return (
      <div>
        <Link
          href="/admin/expedientes"
          className="text-sm text-blue-600 hover:underline inline-flex items-center gap-1"
        >
          <ArrowLeft className="w-4 h-4" />
          Volver
        </Link>
        <p className="mt-6 text-red-500">Expediente no encontrado.</p>
      </div>
    );
  }

  const usuario = exp.usuarios;
  const tramite = exp.tramites_catalogo;
  const esFinal = exp.estado === "resuelto" || exp.estado === "rechazado";

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Link
          href="/admin/expedientes"
          className="text-sm text-blue-600 hover:underline inline-flex items-center gap-1"
        >
          <ArrowLeft className="w-4 h-4" />
          Volver a expedientes
        </Link>
        <Badge variant={ESTADO_BADGE[exp.estado] ?? "secondary"}>
          {ESTADO_LABELS[exp.estado] ?? exp.estado}
        </Badge>
      </div>

      <div>
        <p className="text-xs text-gray-400 font-mono mb-1">{exp.folio}</p>
        <h1 className="text-2xl font-bold text-gray-900">
          {tramite?.nombre ?? "Trámite"}
        </h1>
        <p className="text-sm text-gray-500 mt-0.5">
          {tramite?.descripcion ?? ""}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Documentos */}
        <div className="lg:col-span-2 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <FileText className="w-5 h-5 text-blue-600" />
                Documentos del expediente ({exp.documentos.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {exp.documentos.length === 0 && (
                <p className="text-sm text-gray-400">
                  El ciudadano aún no ha subido documentos.
                </p>
              )}
              {exp.documentos.map((doc) => {
                const motivos =
                  (doc.datos_extraidos?.motivos as string[] | undefined) ?? [];
                const isImg =
                  doc.s3_url?.endsWith(".jpg") ||
                  doc.s3_url?.endsWith(".jpeg") ||
                  doc.s3_url?.endsWith(".png") ||
                  doc.s3_url?.endsWith(".webp");
                return (
                  <div
                    key={doc.id}
                    className="border rounded-lg p-3 bg-white space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1">
                        <p className="text-sm font-medium text-gray-900 capitalize">
                          {doc.tipo_documento.replace(/_/g, " ")}
                        </p>
                        <div className="flex items-center gap-2 mt-1 flex-wrap">
                          <span
                            className={`text-xs px-2 py-0.5 rounded-full ${
                              DOC_BADGE_COLOR[doc.estado_validacion] ??
                              "bg-gray-100 text-gray-600"
                            }`}
                          >
                            {doc.estado_validacion === "valido" && (
                              <CheckCircle className="inline w-3 h-3 mr-1" />
                            )}
                            {doc.estado_validacion === "sospechoso" && (
                              <AlertTriangle className="inline w-3 h-3 mr-1" />
                            )}
                            {doc.estado_validacion === "rechazado" && (
                              <AlertCircle className="inline w-3 h-3 mr-1" />
                            )}
                            {doc.estado_validacion}
                          </span>
                          {doc.score_autenticidad !== null && (
                            <span className="text-xs text-gray-500">
                              {doc.score_autenticidad}%
                            </span>
                          )}
                          {doc.tamano_bytes && (
                            <span className="text-xs text-gray-400">
                              {Math.round(doc.tamano_bytes / 1024)} KB
                            </span>
                          )}
                        </div>
                      </div>
                      {doc.s3_url && (
                        <a
                          href={doc.s3_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-600 hover:text-blue-800 text-xs inline-flex items-center gap-1"
                        >
                          Abrir
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                    {isImg && doc.s3_url && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={doc.s3_url}
                        alt={doc.tipo_documento}
                        className="w-full max-h-64 object-contain rounded border bg-gray-50"
                      />
                    )}
                    {motivos.length > 0 && (
                      <ul className="text-xs text-gray-600 list-disc list-inside space-y-0.5 pl-1">
                        {motivos.map((m, i) => (
                          <li key={i}>{m}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })}
            </CardContent>
          </Card>

          {/* Historial */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Clock className="w-5 h-5 text-blue-600" />
                Historial
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {exp.historial_estados.length === 0 && (
                  <p className="text-sm text-gray-400">Sin historial.</p>
                )}
                {[...exp.historial_estados].reverse().map((h) => (
                  <div key={h.id} className="text-sm border-l-2 border-blue-200 pl-3">
                    <p className="font-medium text-gray-800 capitalize">
                      {h.estado_nuevo.replace(/_/g, " ")}
                    </p>
                    <p className="text-xs text-gray-400">
                      {h.actor} · {formatDate(h.created_at)}
                    </p>
                    {h.notas && (
                      <p className="text-xs text-gray-600 mt-0.5">{h.notas}</p>
                    )}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Panel lateral: ciudadano + acciones */}
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Ciudadano</CardTitle>
            </CardHeader>
            <CardContent className="text-sm space-y-1">
              <p className="font-medium text-gray-900">
                {usuario.nombre} {usuario.apellido_paterno} {usuario.apellido_materno}
              </p>
              {usuario.curp && (
                <p className="text-xs text-gray-500 font-mono">
                  CURP: {usuario.curp}
                </p>
              )}
              {usuario.email && (
                <p className="text-xs text-gray-500">{usuario.email}</p>
              )}
              {usuario.telefono && (
                <p className="text-xs text-gray-500">{usuario.telefono}</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Score IA</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold text-gray-800">
                {exp.score_autenticidad ?? "—"}
                {exp.score_autenticidad !== null && (
                  <span className="text-base text-gray-400">%</span>
                )}
              </p>
              <p className="text-xs text-gray-500 mt-1">
                Promedio entre documentos validados
              </p>
            </CardContent>
          </Card>

          {exp.notas_funcionario && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Notas previas</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-gray-700">{exp.notas_funcionario}</p>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Acciones manuales</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {esFinal ? (
                <p className="text-xs text-gray-500">
                  Este expediente ya está en un estado final. Puedes reabrirlo
                  pidiendo más documentación.
                </p>
              ) : (
                <p className="text-xs text-gray-500">
                  El admin puede aprobar o rechazar manualmente sin importar el
                  resultado de la IA.
                </p>
              )}
              <Button
                variant="default"
                className="w-full bg-green-600 hover:bg-green-700"
                onClick={() => cambiarEstado("resuelto")}
                disabled={actionLoading}
              >
                {actionLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin mr-2" />
                ) : (
                  <CheckCircle className="w-4 h-4 mr-2" />
                )}
                Aprobar manualmente
              </Button>
              <Button
                variant="destructive"
                className="w-full"
                onClick={() => setNotasModal({ estado: "rechazado" })}
                disabled={actionLoading}
              >
                <XCircle className="w-4 h-4 mr-2" />
                Rechazar
              </Button>
              <Button
                variant="outline"
                className="w-full"
                onClick={() => setNotasModal({ estado: "recibido" })}
                disabled={actionLoading}
              >
                <Clock className="w-4 h-4 mr-2" />
                Pedir más documentos
              </Button>
              {exp.estado !== "revision_manual" && (
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => cambiarEstado("revision_manual")}
                  disabled={actionLoading}
                >
                  Marcar para revisión
                </Button>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Modal notas */}
      {notasModal && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
          onClick={() => setNotasModal(null)}
        >
          <div
            className="bg-white rounded-2xl p-6 max-w-md w-full shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="font-semibold text-gray-900 mb-4">
              {notasModal.estado === "rechazado"
                ? "Rechazar expediente"
                : "Solicitar documentación adicional"}
            </h2>
            <textarea
              className="w-full border rounded-lg p-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              rows={4}
              placeholder="Motivo o instrucciones para el ciudadano..."
              value={notas}
              onChange={(e) => setNotas(e.target.value)}
              autoFocus
            />
            <div className="flex gap-2 mt-4">
              <Button
                variant="outline"
                onClick={() => setNotasModal(null)}
                className="flex-1"
              >
                Cancelar
              </Button>
              <Button
                variant={
                  notasModal.estado === "rechazado" ? "destructive" : "default"
                }
                onClick={() => cambiarEstado(notasModal.estado, notas)}
                className="flex-1"
                disabled={!notas.trim() || actionLoading}
              >
                {actionLoading && (
                  <Loader2 className="w-4 h-4 animate-spin mr-2" />
                )}
                Confirmar
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
