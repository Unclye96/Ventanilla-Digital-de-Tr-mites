"use client";

import { cn } from "@/lib/utils";
import type { EstadoExpediente } from "@/types";

interface EstadoSemaforoProps {
  estado: EstadoExpediente;
  className?: string;
  showLabel?: boolean;
}

const ESTADOS = {
  recibido: {
    label: "Recibido",
    color: "bg-blue-500",
    textColor: "text-blue-700",
    bgLight: "bg-blue-50 border-blue-200",
    icon: "📥",
    desc: "Tu expediente ha sido recibido y está en cola de proceso.",
  },
  validacion_ia: {
    label: "Validación IA",
    color: "bg-yellow-500",
    textColor: "text-yellow-700",
    bgLight: "bg-yellow-50 border-yellow-200",
    icon: "🤖",
    desc: "Nuestro sistema de inteligencia artificial está revisando tus documentos.",
  },
  revision_manual: {
    label: "Revisión Manual",
    color: "bg-orange-500",
    textColor: "text-orange-700",
    bgLight: "bg-orange-50 border-orange-200",
    icon: "👤",
    desc: "Un funcionario está revisando tu expediente.",
  },
  resuelto: {
    label: "Aprobado",
    color: "bg-green-500",
    textColor: "text-green-700",
    bgLight: "bg-green-50 border-green-200",
    icon: "✅",
    desc: "¡Felicitaciones! Tu solicitud ha sido aprobada.",
  },
  rechazado: {
    label: "Rechazado",
    color: "bg-red-500",
    textColor: "text-red-700",
    bgLight: "bg-red-50 border-red-200",
    icon: "❌",
    desc: "Tu solicitud no pudo ser aprobada en esta ocasión.",
  },
};

const PASOS: EstadoExpediente[] = [
  "recibido",
  "validacion_ia",
  "revision_manual",
  "resuelto",
];

export function EstadoSemaforo({
  estado,
  className,
  showLabel = true,
}: EstadoSemaforoProps) {
  const info = ESTADOS[estado];
  const isRechazado = estado === "rechazado";
  const pasoActual = isRechazado ? -1 : PASOS.indexOf(estado);

  return (
    <div className={cn("w-full", className)}>
      {/* Semáforo de pasos */}
      {!isRechazado && (
        <div className="flex items-center justify-between mb-6">
          {PASOS.map((paso, idx) => {
            const pasInfo = ESTADOS[paso];
            const isActive = idx === pasoActual;
            const isDone = idx < pasoActual;
            return (
              <div key={paso} className="flex items-center flex-1">
                <div className="flex flex-col items-center">
                  <div
                    className={cn(
                      "w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold border-2 transition-all",
                      isActive
                        ? `${pasInfo.color} border-transparent text-white shadow-lg scale-110`
                        : isDone
                        ? "bg-green-500 border-green-500 text-white"
                        : "bg-gray-100 border-gray-300 text-gray-400"
                    )}
                  >
                    {isDone ? "✓" : pasInfo.icon}
                  </div>
                  {showLabel && (
                    <span
                      className={cn(
                        "text-xs mt-1 text-center w-20",
                        isActive ? pasInfo.textColor + " font-semibold" : "text-gray-400"
                      )}
                    >
                      {pasInfo.label}
                    </span>
                  )}
                </div>
                {idx < PASOS.length - 1 && (
                  <div
                    className={cn(
                      "flex-1 h-1 mx-1 rounded",
                      idx < pasoActual ? "bg-green-400" : "bg-gray-200"
                    )}
                  />
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Estado actual */}
      <div className={cn("rounded-lg border p-4", info.bgLight)}>
        <div className="flex items-center gap-3">
          <span className="text-2xl">{info.icon}</span>
          <div>
            <p className={cn("font-semibold", info.textColor)}>{info.label}</p>
            <p className="text-sm text-gray-600">{info.desc}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
