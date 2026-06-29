"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { FileSpreadsheet, FileText, Download, Loader2 } from "lucide-react";

export default function Reportes() {
  const [loadingExcel, setLoadingExcel] = useState(false);
  const [loadingPdf, setLoadingPdf] = useState(false);

  const descargarExcel = async () => {
    setLoadingExcel(true);
    try {
      const res = await fetch("/api/reportes/excel");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `reporte-${new Date().toISOString().slice(0, 10)}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setLoadingExcel(false);
    }
  };

  const descargarPdf = async () => {
    setLoadingPdf(true);
    try {
      const res = await fetch("/api/reportes/pdf");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      window.open(url, "_blank");
    } finally {
      setLoadingPdf(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Reportes y Métricas</h1>
        <p className="text-sm text-gray-500 mt-1">
          Exporta datos del sistema para análisis y rendición de cuentas
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <FileSpreadsheet className="w-5 h-5 text-green-600" />
              Reporte Excel
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-gray-600">
              Exporta todos los expedientes con datos del ciudadano, estado,
              trámite, score de autenticidad y fechas. Formato compatible con
              Excel y Google Sheets.
            </p>
            <ul className="text-xs text-gray-500 space-y-1">
              <li>✓ Todos los expedientes registrados</li>
              <li>✓ Datos del ciudadano y trámite</li>
              <li>✓ Score de autenticidad IA</li>
              <li>✓ Fechas de creación y actualización</li>
            </ul>
            <Button
              onClick={descargarExcel}
              disabled={loadingExcel}
              className="w-full"
              variant="success"
            >
              {loadingExcel ? (
                <Loader2 className="w-4 h-4 animate-spin mr-2" />
              ) : (
                <Download className="w-4 h-4 mr-2" />
              )}
              Descargar Excel
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <FileText className="w-5 h-5 text-red-600" />
              Reporte PDF
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-gray-600">
              Genera un reporte ejecutivo en PDF con el resumen general del
              sistema, métricas de IA, distribución de trámites y comparativo
              de rendimiento.
            </p>
            <ul className="text-xs text-gray-500 space-y-1">
              <li>✓ Resumen ejecutivo del sistema</li>
              <li>✓ Métricas de validación IA</li>
              <li>✓ Estadísticas del chatbot</li>
              <li>✓ Listo para impresión y presentación</li>
            </ul>
            <Button
              onClick={descargarPdf}
              disabled={loadingPdf}
              className="w-full"
              variant="destructive"
            >
              {loadingPdf ? (
                <Loader2 className="w-4 h-4 animate-spin mr-2" />
              ) : (
                <Download className="w-4 h-4 mr-2" />
              )}
              Generar PDF
            </Button>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Información incluida en los reportes</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
            <div>
              <p className="font-medium text-gray-700 mb-2">Expedientes</p>
              <ul className="text-gray-500 space-y-1 text-xs">
                <li>Folio único</li>
                <li>Tipo de trámite</li>
                <li>Estado actual</li>
                <li>Prioridad</li>
                <li>Score IA</li>
                <li>Fechas</li>
              </ul>
            </div>
            <div>
              <p className="font-medium text-gray-700 mb-2">Validación IA</p>
              <ul className="text-gray-500 space-y-1 text-xs">
                <li>Total validaciones</li>
                <li>Precisión promedio</li>
                <li>Tiempo de proceso</li>
                <li>Documentos sospechosos</li>
                <li>Por tipo de documento</li>
              </ul>
            </div>
            <div>
              <p className="font-medium text-gray-700 mb-2">Chatbot</p>
              <ul className="text-gray-500 space-y-1 text-xs">
                <li>Total conversaciones</li>
                <li>Tasa de resolución</li>
                <li>Tasa de escalación</li>
                <li>Satisfacción ciudadana</li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
