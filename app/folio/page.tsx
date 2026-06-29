"use client";

import { useState } from "react";
import { EstadoSemaforo } from "@/components/ciudadano/EstadoSemaforo";
import { Button } from "@/components/ui/button";
import { Loader2, Search } from "lucide-react";
import type { EstadoExpediente } from "@/types";

interface FolioResult {
  folio: string;
  estado: EstadoExpediente;
  tramite: { nombre: string };
  created_at: string;
  updated_at: string;
}

export default function ConsultaFolioPage() {
  const [folio, setFolio] = useState("");
  const [result, setResult] = useState<FolioResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const buscar = async () => {
    if (!folio.trim()) return;
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const res = await fetch(`/api/expedientes/${folio.trim().toUpperCase()}`);
      if (res.status === 404) throw new Error("No encontramos un expediente con ese folio.");
      if (!res.ok) throw new Error("Error al consultar el folio.");
      const data = await res.json();
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error desconocido");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-lg">
        <div className="text-center mb-8">
          <div className="text-5xl mb-3">🔍</div>
          <h1 className="text-2xl font-bold text-gray-900">Consultar trámite</h1>
          <p className="text-gray-500 mt-1 text-sm">
            Ingresa tu número de folio para consultar el estado de tu trámite sin iniciar sesión.
          </p>
        </div>

        <div className="bg-white rounded-2xl border shadow-sm p-6">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Número de folio
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={folio}
              onChange={(e) => setFolio(e.target.value.toUpperCase())}
              onKeyDown={(e) => e.key === "Enter" && buscar()}
              placeholder="Ej: 2026-05-ABC123"
              className="flex-1 border rounded-lg px-3 py-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500 uppercase"
              maxLength={20}
            />
            <Button onClick={buscar} disabled={loading || !folio.trim()}>
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Search className="w-4 h-4" />
              )}
            </Button>
          </div>

          {error && (
            <p className="text-red-600 text-sm mt-3">{error}</p>
          )}

          {result && (
            <div className="mt-6 space-y-4">
              <div className="p-3 bg-gray-50 rounded-lg border">
                <p className="text-xs text-gray-500">Trámite</p>
                <p className="font-semibold text-gray-900">{result.tramite?.nombre}</p>
                <p className="font-mono text-sm text-blue-700 mt-1">{result.folio}</p>
              </div>
              <EstadoSemaforo estado={result.estado} />
            </div>
          )}
        </div>

        <div className="text-center mt-6">
          <p className="text-sm text-gray-400">
            ¿Tienes cuenta LlaveMX?{" "}
            <a href="/login" className="text-blue-600 hover:underline font-medium">
              Inicia sesión para ver más detalles
            </a>
          </p>
        </div>
      </div>
    </div>
  );
}
