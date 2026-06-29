import { auth } from "@/lib/auth/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { formatDate, ESTADOS_EXPEDIENTE } from "@/lib/utils";
import { ChevronRight, Plus } from "lucide-react";
import type { Expediente } from "@/types";

async function getExpedientes(baseUrl: string): Promise<Expediente[]> {
  const res = await fetch(`${baseUrl}/api/expedientes`, { cache: "no-store" });
  if (!res.ok) return [];
  return res.json();
}

const BADGE_VARIANTS: Record<string, "default" | "secondary" | "destructive" | "success" | "warning" | "orange"> = {
  recibido: "default",
  validacion_ia: "warning",
  revision_manual: "orange",
  resuelto: "success",
  rechazado: "destructive",
};

export default async function MisExpedientesPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const baseUrl = process.env.NEXTAUTH_URL ?? "http://localhost:3000";
  const expedientes = await getExpedientes(baseUrl);

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Mis expedientes</h1>
          <p className="text-gray-500 text-sm mt-1">
            Hola, {session.user.name ?? "Ciudadano"}
          </p>
        </div>
        <Link
          href="/tramites"
          className="inline-flex items-center gap-2 bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-800 transition-colors"
        >
          <Plus className="w-4 h-4" />
          Nuevo trámite
        </Link>
      </div>

      {expedientes.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-2xl border">
          <div className="text-5xl mb-4">📂</div>
          <h2 className="text-lg font-semibold text-gray-700 mb-2">
            Sin expedientes
          </h2>
          <p className="text-gray-400 text-sm mb-6">
            Aún no has iniciado ningún trámite.
          </p>
          <Link
            href="/tramites"
            className="inline-flex items-center gap-2 bg-blue-700 text-white px-6 py-2 rounded-lg text-sm font-medium hover:bg-blue-800"
          >
            Iniciar mi primer trámite
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {expedientes.map((exp) => {
            const estadoInfo = ESTADOS_EXPEDIENTE[exp.estado];
                    const tramite = exp.tramite ?? (exp as unknown as Record<string, unknown>).tramites_catalogo as { nombre: string } | undefined;
            return (
              <Link key={exp.id} href={`/expediente/${exp.folio}`}>
                <Card className="hover:shadow-md transition-all cursor-pointer group">
                  <CardContent className="p-4 flex items-center gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <p className="font-semibold text-gray-900 group-hover:text-blue-700 transition-colors">
                          {(tramite as { nombre: string } | undefined)?.nombre ?? "Trámite"}
                        </p>
                        <Badge variant={BADGE_VARIANTS[exp.estado] ?? "secondary"}>
                          {estadoInfo?.label ?? exp.estado}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-3 text-xs text-gray-400">
                        <span className="font-mono font-medium text-gray-600">
                          {exp.folio}
                        </span>
                        <span>·</span>
                        <span>{formatDate(exp.created_at)}</span>
                      </div>
                    </div>
                    {exp.score_autenticidad && (
                      <div className="text-center shrink-0">
                        <p className="text-lg font-bold text-gray-700">{exp.score_autenticidad}%</p>
                        <p className="text-xs text-gray-400">Autenticidad</p>
                      </div>
                    )}
                    <ChevronRight className="w-5 h-5 text-gray-300 group-hover:text-blue-600 shrink-0" />
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
