"use client";

import { useEffect, useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2, FileText, CheckCircle, Clock, Brain } from "lucide-react";

interface Metricas {
  resumen: {
    totalExpedientes: number;
    expedientesHoy: number;
    pendientesRevision: number;
    resueltos: number;
  };
  porEstado: Record<string, number>;
  porTramite: Record<string, number>;
  ia: {
    totalValidaciones: number;
    precisionPromedio: number;
    tiempoPromedioMs: number;
  };
  chatbot: {
    totalConversaciones: number;
    tasaEscalacion: number;
    satisfaccionPromedio: number;
  };
  expedientesPorHora: { hora: string; count: number }[];
}

const ESTADO_COLORS: Record<string, string> = {
  recibido: "#3b82f6",
  validacion_ia: "#f59e0b",
  revision_manual: "#f97316",
  resuelto: "#22c55e",
  rechazado: "#ef4444",
};

const PIE_COLORS = ["#3b82f6", "#22c55e", "#f59e0b", "#f97316", "#8b5cf6"];

export default function AdminDashboard() {
  const [metricas, setMetricas] = useState<Metricas | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/admin/metricas")
      .then((r) => r.json())
      .then((d) => {
        setMetricas(d);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  if (!metricas) return <p className="text-red-500">Error al cargar métricas</p>;

  const STAT_CARDS = [
    {
      label: "Total expedientes",
      value: metricas.resumen.totalExpedientes,
      icon: FileText,
      color: "text-blue-600",
      bg: "bg-blue-50",
    },
    {
      label: "Expedientes hoy",
      value: metricas.resumen.expedientesHoy,
      icon: Clock,
      color: "text-yellow-600",
      bg: "bg-yellow-50",
    },
    {
      label: "En revisión manual",
      value: metricas.resumen.pendientesRevision,
      icon: Clock,
      color: "text-orange-600",
      bg: "bg-orange-50",
    },
    {
      label: "Resueltos",
      value: metricas.resumen.resueltos,
      icon: CheckCircle,
      color: "text-green-600",
      bg: "bg-green-50",
    },
  ];

  const tramiteData = Object.entries(metricas.porTramite).map(([name, value]) => ({
    name: name.replace("Apoyo ", ""),
    value,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Panel General</h1>
        <p className="text-gray-500 text-sm mt-1">Vista consolidada del sistema</p>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {STAT_CARDS.map((card) => (
          <Card key={card.label}>
            <CardContent className="p-4 flex items-center gap-3">
              <div className={`p-2 rounded-lg ${card.bg}`}>
                <card.icon className={`w-5 h-5 ${card.color}`} />
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900">{card.value}</p>
                <p className="text-xs text-gray-500">{card.label}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Expedientes por hora */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Expedientes por hora (hoy)</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={metricas.expedientesPorHora}>
                <XAxis dataKey="hora" tick={{ fontSize: 10 }} interval={3} />
                <YAxis tick={{ fontSize: 10 }} allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" fill="#3b82f6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Distribución por trámite */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Distribución por trámite</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie
                  data={tramiteData}
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={80}
                  dataKey="value"
                  nameKey="name"
                >
                  {tramiteData.map((_, index) => (
                    <Cell key={index} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend iconSize={10} />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* IA y Chatbot stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 rounded-lg bg-purple-50">
              <Brain className="w-5 h-5 text-purple-600" />
            </div>
            <div>
              <p className="text-xl font-bold">{metricas.ia.precisionPromedio}%</p>
              <p className="text-xs text-gray-500">Precisión IA promedio</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xl font-bold">{metricas.ia.totalValidaciones}</p>
            <p className="text-xs text-gray-500">Validaciones IA realizadas</p>
            <p className="text-xs text-gray-400 mt-1">
              {Math.round(metricas.ia.tiempoPromedioMs / 1000)}s promedio
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xl font-bold">{metricas.chatbot.totalConversaciones}</p>
            <p className="text-xs text-gray-500">Conversaciones chatbot</p>
            <p className="text-xs text-gray-400 mt-1">
              {metricas.chatbot.tasaEscalacion}% escaladas · ⭐{" "}
              {metricas.chatbot.satisfaccionPromedio}/5
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
