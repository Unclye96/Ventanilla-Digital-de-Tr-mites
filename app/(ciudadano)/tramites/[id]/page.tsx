import { auth } from "@/lib/auth/auth";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { CheckCircle, ChevronRight, FileText } from "lucide-react";
import type { TramiteCatalogo } from "@/types";

async function getTramite(id: string): Promise<TramiteCatalogo | null> {
  const baseUrl = process.env.NEXTAUTH_URL ?? "http://localhost:3000";
  const res = await fetch(`${baseUrl}/api/tramites`, { cache: "no-store" });
  if (!res.ok) return null;
  const tramites: TramiteCatalogo[] = await res.json();
  return tramites.find((t) => t.id === id) ?? null;
}

export default async function TramiteDetallePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user) redirect("/login");

  const tramite = await getTramite(id);
  if (!tramite) notFound();

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <Link
        href="/tramites"
        className="text-sm text-blue-600 hover:underline mb-6 inline-flex items-center gap-1"
      >
        ← Volver a trámites
      </Link>

      <div className="bg-white rounded-2xl border shadow-sm overflow-hidden">
        <div className="bg-gradient-to-r from-blue-700 to-blue-500 p-6 text-white">
          <h1 className="text-2xl font-bold">{tramite.nombre}</h1>
          <p className="text-blue-100 mt-1">{tramite.descripcion}</p>
        </div>

        <div className="p-6">
          <h2 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <FileText className="w-5 h-5 text-blue-600" />
            Documentos que necesitas
          </h2>

          <div className="space-y-3 mb-6">
            {tramite.documentos_requeridos.map((doc) => (
              <div
                key={doc.tipo}
                className="flex items-start gap-3 p-3 rounded-lg bg-gray-50 border"
              >
                <CheckCircle
                  className={`w-5 h-5 mt-0.5 shrink-0 ${
                    doc.obligatorio ? "text-blue-500" : "text-gray-300"
                  }`}
                />
                <div>
                  <p className="text-sm font-medium text-gray-900">
                    {doc.nombre}
                    {doc.obligatorio ? (
                      <span className="text-red-500 ml-1">*</span>
                    ) : (
                      <span className="text-gray-400 ml-1 text-xs">(Opcional)</span>
                    )}
                  </p>
                  <p className="text-xs text-gray-500 mt-0.5">{doc.descripcion}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="bg-blue-50 rounded-lg p-3 mb-6 text-sm text-blue-700">
            <p className="font-medium mb-1">💡 Consejos para tus documentos</p>
            <ul className="list-disc list-inside space-y-1 text-xs text-blue-600">
              <li>Fotografía en un lugar bien iluminado</li>
              <li>Asegúrate que el texto sea legible</li>
              <li>Tamaño máximo: 5 MB por archivo</li>
              <li>Formatos: JPG, PNG o PDF</li>
            </ul>
          </div>

          <Link href={`/tramites/${tramite.id}/solicitud`}>
            <Button size="lg" className="w-full">
              Iniciar solicitud
              <ChevronRight className="w-5 h-5" />
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
