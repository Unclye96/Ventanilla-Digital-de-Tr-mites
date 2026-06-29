"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/utils";
import { Loader2, Brain, AlertTriangle, CheckCircle, Clock } from "lucide-react";

interface ValidacionSummary {
  id: string;
  documento_id: string;
  modelo: string;
  precision: number | null;
  tiempo_procesamiento_ms: number | null;
  created_at: string;
  resultado: {
    scoreAutenticidad: number;
    esSospechoso: boolean;
    observaciones: string[];
  };
  documentos?: {
    tipo_documento: string;
    estado_validacion: string;
    expediente_id: string;
    expedientes?: { folio: string };
  };
}

export default function ValidacionIA() {
  const [validaciones, setValidaciones] = useState<ValidacionSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [metricas, setMetricas] = useState({
    precisionPromedio: 0,
    tiempoPromedio: 0,
    sospechosos: 0,
    total: 0,
  });

  useEffect(() => {
    Promise.all([
      fetch("/api/admin/validacion-ia").then((r) => r.json()),
      fetch("/api/admin/metricas").then((r) => r.json()),
    ]).then(([validData, metricasData]) => {
      setValidaciones(validData ?? []);
      setMetricas({
        precisionPromedio: metricasData.ia?.precisionPromedio ?? 0,
        tiempoPromedio: Math.round(
          (metricasData.ia?.tiempoPromedioMs ?? 0) / 1000
        ),
        sospechosos: 0,
        total: metricasData.ia?.totalValidaciones ?? 0,
      });
      setLoading(false);
    });
  }, []);

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  const sospechosos = validaciones.filter(
    (v) => v.resultado?.esSospechoso
  ).length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Validación IA</h1>
        <p className="text-sm text-gray-500 mt-1">
          Resultados del motor OCR y análisis de autenticidad
        </p>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <Brain className="w-8 h-8 text-purple-500" />
            <div>
              <p className="text-2xl font-bold">{metricas.total}</p>
              <p className="text-xs text-gray-500">Total validaciones</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <CheckCircle className="w-8 h-8 text-green-500" />
            <div>
              <p className="text-2xl font-bold">{metricas.precisionPromedio}%</p>
              <p className="text-xs text-gray-500">Precisión promedio</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <Clock className="w-8 h-8 text-blue-500" />
            <div>
              <p className="text-2xl font-bold">{metricas.tiempoPromedio}s</p>
              <p className="text-xs text-gray-500">Tiempo promedio</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <AlertTriangle className="w-8 h-8 text-yellow-500" />
            <div>
              <p className="text-2xl font-bold">{sospechosos}</p>
              <p className="text-xs text-gray-500">Sospechosos detectados</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabla de validaciones */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Últimas validaciones</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Folio</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Tipo doc.</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Modelo</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Score</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Precisión</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Tiempo</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Estado</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Fecha</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {validaciones.map((v) => (
                  <tr key={v.id} className={v.resultado?.esSospechoso ? "bg-yellow-50" : ""}>
                    <td className="px-4 py-3 font-mono text-xs text-blue-600">
                      {v.documentos?.expedientes?.folio ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-gray-600 text-xs capitalize">
                      {v.documentos?.tipo_documento?.replace(/_/g, " ") ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-gray-500 text-xs">{v.modelo}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="w-16 bg-gray-200 rounded-full h-1.5">
                          <div
                            className={`h-1.5 rounded-full ${
                              (v.resultado?.scoreAutenticidad ?? 0) > 75
                                ? "bg-green-500"
                                : (v.resultado?.scoreAutenticidad ?? 0) > 50
                                ? "bg-yellow-500"
                                : "bg-red-500"
                            }`}
                            style={{
                              width: `${v.resultado?.scoreAutenticidad ?? 0}%`,
                            }}
                          />
                        </div>
                        <span className="text-xs text-gray-600">
                          {v.resultado?.scoreAutenticidad ?? "—"}%
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-600">
                      {v.precision ? `${Math.round(v.precision)}%` : "—"}
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-500">
                      {v.tiempo_procesamiento_ms
                        ? `${(v.tiempo_procesamiento_ms / 1000).toFixed(1)}s`
                        : "—"}
                    </td>
                    <td className="px-4 py-3">
                      {v.resultado?.esSospechoso ? (
                        <Badge variant="warning">
                          <AlertTriangle className="w-3 h-3 mr-1" />
                          Sospechoso
                        </Badge>
                      ) : (
                        <Badge variant="success">Válido</Badge>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-400">
                      {formatDate(v.created_at)}
                    </td>
                  </tr>
                ))}
                {validaciones.length === 0 && (
                  <tr>
                    <td colSpan={8} className="text-center py-8 text-gray-400">
                      Sin validaciones aún
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
