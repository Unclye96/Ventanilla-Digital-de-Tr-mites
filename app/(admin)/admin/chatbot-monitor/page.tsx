"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/utils";
import {
  Loader2,
  MessageSquare,
  Star,
  TrendingUp,
  AlertCircle,
} from "lucide-react";

interface Conversacion {
  id: string;
  usuario_id: string | null;
  escalada_a_funcionario: boolean;
  satisfaccion: number | null;
  created_at: string;
  ended_at: string | null;
  mensajes: Array<{ rol: string; contenido: string; created_at: string }>;
}

export default function ChatbotMonitor() {
  const [conversaciones, setConversaciones] = useState<Conversacion[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Conversacion | null>(null);

  useEffect(() => {
    fetch("/api/admin/chatbot")
      .then((r) => r.json())
      .then((d) => {
        setConversaciones(d ?? []);
        setLoading(false);
      });
  }, []);

  const total = conversaciones.length;
  const escaladas = conversaciones.filter((c) => c.escalada_a_funcionario).length;
  const satisfacciones = conversaciones
    .map((c) => c.satisfaccion)
    .filter(Boolean) as number[];
  const satisfaccionPromedio = satisfacciones.length
    ? satisfacciones.reduce((a, b) => a + b, 0) / satisfacciones.length
    : 0;
  const activas = conversaciones.filter((c) => !c.ended_at).length;

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Monitor del Chatbot</h1>
        <p className="text-sm text-gray-500 mt-1">Conversaciones y métricas de ApoBot</p>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <MessageSquare className="w-8 h-8 text-blue-500" />
            <div>
              <p className="text-2xl font-bold">{total}</p>
              <p className="text-xs text-gray-500">Total conversaciones</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-3 h-3 rounded-full bg-green-400 animate-pulse" />
            <div>
              <p className="text-2xl font-bold">{activas}</p>
              <p className="text-xs text-gray-500">Activas ahora</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <AlertCircle className="w-8 h-8 text-orange-500" />
            <div>
              <p className="text-2xl font-bold">
                {total ? Math.round((escaladas / total) * 100) : 0}%
              </p>
              <p className="text-xs text-gray-500">Tasa de escalación</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <Star className="w-8 h-8 text-yellow-500" />
            <div>
              <p className="text-2xl font-bold">
                {satisfaccionPromedio.toFixed(1)}
              </p>
              <p className="text-xs text-gray-500">Satisfacción promedio</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Lista conversaciones */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Conversaciones recientes</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y max-h-96 overflow-y-auto">
              {conversaciones.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setSelected(c)}
                  className={`w-full text-left px-4 py-3 hover:bg-gray-50 transition-colors ${
                    selected?.id === c.id ? "bg-blue-50" : ""
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-2">
                      {!c.ended_at && (
                        <div className="w-2 h-2 bg-green-400 rounded-full" />
                      )}
                      <span className="text-xs font-medium text-gray-700">
                        {c.usuario_id ? "Usuario autenticado" : "Anónimo"}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      {c.escalada_a_funcionario && (
                        <Badge variant="warning" className="text-xs">Escalada</Badge>
                      )}
                      {c.satisfaccion && (
                        <span className="text-xs text-yellow-500">
                          ⭐ {c.satisfaccion}
                        </span>
                      )}
                    </div>
                  </div>
                  <p className="text-xs text-gray-500">{formatDate(c.created_at)}</p>
                  <p className="text-xs text-gray-400 mt-0.5">
                    {c.mensajes?.length ?? 0} mensajes
                  </p>
                </button>
              ))}
              {conversaciones.length === 0 && (
                <div className="text-center py-8 text-gray-400 text-sm">
                  Sin conversaciones aún
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Detalle conversación */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {selected ? "Conversación seleccionada" : "Selecciona una conversación"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {!selected ? (
              <div className="text-center py-8 text-gray-400">
                <MessageSquare className="w-10 h-10 mx-auto mb-2 opacity-40" />
                <p className="text-sm">Haz clic en una conversación para verla</p>
              </div>
            ) : (
              <div className="space-y-3 max-h-80 overflow-y-auto">
                {(selected.mensajes ?? []).map((msg, i) => (
                  <div
                    key={i}
                    className={`flex ${
                      msg.rol === "user" ? "justify-end" : "justify-start"
                    }`}
                  >
                    <div
                      className={`max-w-[80%] rounded-xl px-3 py-2 text-xs ${
                        msg.rol === "user"
                          ? "bg-blue-600 text-white"
                          : "bg-gray-100 text-gray-700"
                      }`}
                    >
                      <p className="whitespace-pre-wrap">{msg.contenido}</p>
                      <p className={`text-xs mt-1 ${msg.rol === "user" ? "text-blue-200" : "text-gray-400"}`}>
                        {formatDate(msg.created_at)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
