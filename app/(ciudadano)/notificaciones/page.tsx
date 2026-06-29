import { auth } from "@/lib/auth/auth";
import { redirect } from "next/navigation";
import { formatDate } from "@/lib/utils";
import { Bell, Mail, MessageSquare } from "lucide-react";

export const metadata = { title: "Notificaciones — Portal Apoyos" };

async function getNotificaciones(baseUrl: string) {
  const res = await fetch(`${baseUrl}/api/notificaciones`, { cache: "no-store" });
  if (!res.ok) return [];
  return res.json();
}

export default async function NotificacionesPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const baseUrl = process.env.NEXTAUTH_URL ?? "http://localhost:3000";
  const notificaciones = await getNotificaciones(baseUrl);

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <div className="flex items-center gap-3 mb-6">
        <Bell className="w-6 h-6 text-blue-600" />
        <h1 className="text-2xl font-bold text-gray-900">Notificaciones</h1>
      </div>

      {notificaciones.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-2xl border">
          <Bell className="w-12 h-12 text-gray-200 mx-auto mb-3" />
          <p className="text-gray-400">Aún no tienes notificaciones</p>
        </div>
      ) : (
        <div className="space-y-3">
          {notificaciones.map(
            (n: {
              id: string;
              canal: string;
              mensaje: string;
              estado: string;
              created_at: string;
              expedientes?: { folio: string; tramites_catalogo?: { nombre: string } };
            }) => (
              <div
                key={n.id}
                className="bg-white rounded-xl border p-4 flex gap-3 items-start"
              >
                <div
                  className={`rounded-full p-2 shrink-0 ${
                    n.canal === "email"
                      ? "bg-blue-50 text-blue-600"
                      : "bg-green-50 text-green-600"
                  }`}
                >
                  {n.canal === "email" ? (
                    <Mail className="w-4 h-4" />
                  ) : (
                    <MessageSquare className="w-4 h-4" />
                  )}
                </div>
                <div className="flex-1">
                  <p className="text-sm text-gray-800">{n.mensaje}</p>
                  {n.expedientes?.folio && (
                    <p className="text-xs text-gray-400 mt-0.5">
                      Folio: <span className="font-mono">{n.expedientes.folio}</span>
                    </p>
                  )}
                  <p className="text-xs text-gray-400 mt-1">{formatDate(n.created_at)}</p>
                </div>
                <span
                  className={`text-xs px-2 py-0.5 rounded-full shrink-0 ${
                    n.estado === "enviado"
                      ? "bg-green-100 text-green-700"
                      : "bg-red-100 text-red-700"
                  }`}
                >
                  {n.estado}
                </span>
              </div>
            )
          )}
        </div>
      )}
    </div>
  );
}
