"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/utils";
import { Loader2, CheckCircle, XCircle, Clock, Filter, Eye } from "lucide-react";
import type { Expediente } from "@/types";

const SEMAFORO_PRIORIDAD = {
  alta: { color: "bg-red-500", label: "Alta" },
  media: { color: "bg-yellow-500", label: "Media" },
  baja: { color: "bg-green-500", label: "Baja" },
};

const ESTADO_BADGE: Record<string, "default" | "warning" | "orange" | "success" | "destructive" | "secondary"> = {
  recibido: "default",
  validacion_ia: "warning",
  revision_manual: "orange",
  resuelto: "success",
  rechazado: "destructive",
};

const ESTADO_LABELS: Record<string, string> = {
  recibido: "Recibido",
  validacion_ia: "Validación IA",
  revision_manual: "Rev. Manual",
  resuelto: "Resuelto",
  rechazado: "Rechazado",
};

interface ExpedienteData extends Expediente {
  tramites_catalogo?: { nombre: string };
  usuarios?: { nombre: string; apellido_paterno: string; email: string };
}

export default function AdminExpedientes() {
  const [expedientes, setExpedientes] = useState<ExpedienteData[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterEstado, setFilterEstado] = useState("");
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [notasModal, setNotasModal] = useState<{
    id: string;
    estado: string;
  } | null>(null);
  const [notas, setNotas] = useState("");
  const [total, setTotal] = useState(0);

  const fetchExpedientes = async () => {
    setLoading(true);
    const url = filterEstado
      ? `/api/admin/expedientes?estado=${filterEstado}`
      : "/api/admin/expedientes";
    const res = await fetch(url);
    const data = await res.json();
    setExpedientes(data.data ?? []);
    setTotal(data.total ?? 0);
    setLoading(false);
  };

  useEffect(() => {
    fetchExpedientes();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterEstado]);

  const cambiarEstado = async (id: string, estado: string, notasText?: string) => {
    setActionLoading(id);
    await fetch("/api/admin/expedientes", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ expedienteId: id, estado, notas: notasText }),
    });
    setActionLoading(null);
    setNotasModal(null);
    setNotas("");
    fetchExpedientes();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Gestión de expedientes</h1>
          <p className="text-sm text-gray-500 mt-0.5">{total} expedientes en total</p>
        </div>
      </div>

      {/* Filtros */}
      <div className="flex items-center gap-2 flex-wrap">
        <Filter className="w-4 h-4 text-gray-400" />
        {["", "recibido", "validacion_ia", "revision_manual", "resuelto", "rechazado"].map(
          (e) => (
            <button
              key={e}
              onClick={() => setFilterEstado(e)}
              className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                filterEstado === e
                  ? "bg-blue-700 text-white"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              {e ? ESTADO_LABELS[e] : "Todos"}
            </button>
          )
        )}
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
        </div>
      ) : (
        <div className="bg-white rounded-xl border overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b">
              <tr>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Prioridad</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Folio</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Trámite</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Ciudadano</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Estado</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Fecha</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {expedientes.map((exp) => {
                const semaforo =
                  SEMAFORO_PRIORIDAD[exp.prioridad as keyof typeof SEMAFORO_PRIORIDAD];
                const usuario = exp.usuarios;
                const tramite = exp.tramites_catalogo;

                return (
                  <tr key={exp.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div
                          className={`w-2.5 h-2.5 rounded-full ${semaforo.color}`}
                        />
                        <span className="text-xs text-gray-500">{semaforo.label}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        href={`/admin/expedientes/${exp.folio}`}
                        className="font-mono text-blue-600 hover:underline text-xs"
                      >
                        {exp.folio}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-gray-700 text-xs">
                      {tramite?.nombre ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-gray-700 text-xs">
                      {usuario
                        ? `${usuario.nombre ?? ""} ${usuario.apellido_paterno ?? ""}`
                        : "—"}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={ESTADO_BADGE[exp.estado] ?? "secondary"}>
                        {ESTADO_LABELS[exp.estado] ?? exp.estado}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-gray-500 text-xs">
                      {formatDate(exp.created_at)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        <Link
                          href={`/admin/expedientes/${exp.folio}`}
                          className="p-1 rounded hover:bg-blue-50 text-blue-600"
                          title="Ver detalle"
                        >
                          <Eye className="w-4 h-4" />
                        </Link>
                        {exp.estado !== "resuelto" &&
                          exp.estado !== "rechazado" && (
                            <>
                              <button
                                onClick={() => cambiarEstado(exp.id, "resuelto")}
                                disabled={actionLoading === exp.id}
                                className="p-1 rounded hover:bg-green-50 text-green-600"
                                title="Aprobar manualmente"
                              >
                                {actionLoading === exp.id ? (
                                  <Loader2 className="w-4 h-4 animate-spin" />
                                ) : (
                                  <CheckCircle className="w-4 h-4" />
                                )}
                              </button>
                              <button
                                onClick={() =>
                                  setNotasModal({
                                    id: exp.id,
                                    estado: "rechazado",
                                  })
                                }
                                className="p-1 rounded hover:bg-red-50 text-red-600"
                                title="Rechazar manualmente"
                              >
                                <XCircle className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() =>
                                  setNotasModal({
                                    id: exp.id,
                                    estado: "recibido",
                                  })
                                }
                                className="p-1 rounded hover:bg-orange-50 text-orange-600"
                                title="Solicitar documentación adicional"
                              >
                                <Clock className="w-4 h-4" />
                              </button>
                            </>
                          )}
                      </div>
                    </td>
                  </tr>
                );
              })}

              {expedientes.length === 0 && (
                <tr>
                  <td colSpan={7} className="text-center py-8 text-gray-400">
                    No hay expedientes
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal notas */}
      {notasModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full shadow-xl">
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
                variant={notasModal.estado === "rechazado" ? "destructive" : "default"}
                onClick={() => cambiarEstado(notasModal.id, notasModal.estado, notas)}
                className="flex-1"
                disabled={!notas.trim()}
              >
                Confirmar
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
