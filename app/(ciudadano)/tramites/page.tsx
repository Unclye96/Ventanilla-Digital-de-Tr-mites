import { auth } from "@/lib/auth/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { ChevronRight, Lock } from "lucide-react";
import type { TramiteCatalogo } from "@/types";

export const metadata = { title: "Trámites disponibles — Portal Apoyos" };

async function getTramites(): Promise<TramiteCatalogo[]> {
  const baseUrl = process.env.NEXTAUTH_URL ?? "http://localhost:3000";
  const res = await fetch(`${baseUrl}/api/tramites`, { cache: "no-store" });
  if (!res.ok) return [];
  return res.json();
}

const EMOJIS: Record<string, string> = {
  "Beca Rita Cetina": "🎓",
  "Acta de nacimiento": "📜",
  Pasaporte: "🛂",
  "Registro vehicular": "🚗",
  "Licencia de comercio": "🏪",
};

export default async function TramitesPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const tramites = await getTramites();

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">Trámites disponibles</h1>
        <p className="text-gray-500 mt-1">
          Selecciona el trámite que necesitas iniciar. El sistema te indicará
          exactamente qué documentos debes subir.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {tramites.map((t) => (
          <Link key={t.id} href={`/tramites/${t.id}`}>
            <Card className="hover:shadow-md transition-all cursor-pointer group border-2 hover:border-blue-200">
              <CardContent className="p-5">
                <div className="flex items-start gap-4">
                  <span className="text-4xl">{EMOJIS[t.nombre] ?? "📋"}</span>
                  <div className="flex-1">
                    <h2 className="font-semibold text-gray-900 group-hover:text-blue-700 transition-colors">
                      {t.nombre}
                    </h2>
                    <p className="text-sm text-gray-500 mt-1">{t.descripcion}</p>
                    <div className="flex items-center gap-2 mt-3">
                      <span className="text-xs text-gray-400">
                        {t.documentos_requeridos.length} documentos requeridos
                      </span>
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-gray-300 group-hover:text-blue-600 transition-colors mt-1 shrink-0" />
                </div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      {tramites.length === 0 && (
        <div className="text-center py-12">
          <p className="text-gray-400">No hay trámites disponibles en este momento.</p>
        </div>
      )}

      {/* Nota LlaveMX */}
      <div className="mt-8 bg-blue-50 rounded-xl p-4 border border-blue-100 flex gap-3">
        <Lock className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
        <div>
          <p className="text-sm font-medium text-blue-800">Sesión verificada con Llave MX</p>
          <p className="text-xs text-blue-600 mt-0.5">
            Tu identidad está protegida. Tus documentos se procesan de forma segura y confidencial.
          </p>
        </div>
      </div>
    </div>
  );
}
