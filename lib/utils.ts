import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatFolio(folio: string) {
  return folio.toUpperCase();
}

export function generateFolio(): string {
  const year = new Date().getFullYear();
  const month = String(new Date().getMonth() + 1).padStart(2, "0");
  const random = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `${year}-${month}-${random}`;
}

export function formatDate(date: string | Date) {
  return new Intl.DateTimeFormat("es-MX", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(date));
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB

export const ESTADOS_EXPEDIENTE = {
  recibido: { label: "Recibido", color: "blue" },
  validacion_ia: { label: "Validación IA", color: "yellow" },
  revision_manual: { label: "Revisión Manual", color: "orange" },
  resuelto: { label: "Resuelto", color: "green" },
  rechazado: { label: "Rechazado", color: "red" },
} as const;

export type EstadoExpediente = keyof typeof ESTADOS_EXPEDIENTE;
