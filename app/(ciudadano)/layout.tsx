import Link from "next/link";
import { auth } from "@/lib/auth/auth";
import { checkAdmin } from "@/lib/auth/session";
import { ChatbotWidget } from "@/components/ciudadano/ChatbotWidget";
import { Bell, FileText, LogOut, Shield } from "lucide-react";

export default async function CiudadanoLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  const isAdmin = await checkAdmin(session);

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top nav */}
      <header className="bg-blue-800 text-white shadow-sm sticky top-0 z-40 safe-top">
        <div className="max-w-4xl mx-auto px-4 h-14 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 font-semibold text-sm">
            <span className="text-2xl">🏛️</span>
            <span className="hidden sm:block">Portal Apoyos Municipales</span>
            <span className="sm:hidden">Apoyos</span>
          </Link>

          <nav className="flex items-center gap-1">
            {session?.user ? (
              <>
                <Link
                  href="/expediente"
                  className="flex items-center gap-1 px-3 py-1.5 rounded-lg hover:bg-blue-700 text-sm"
                >
                  <FileText className="w-4 h-4" />
                  <span className="hidden sm:inline">Mis trámites</span>
                </Link>
                <Link
                  href="/notificaciones"
                  className="flex items-center gap-1 px-3 py-1.5 rounded-lg hover:bg-blue-700 text-sm"
                >
                  <Bell className="w-4 h-4" />
                </Link>
                {isAdmin && (
                  <Link
                    href="/admin"
                    className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-yellow-400 text-blue-900 hover:bg-yellow-300 text-sm font-medium"
                    title="Panel de administración"
                  >
                    <Shield className="w-4 h-4" />
                    <span className="hidden sm:inline">Admin</span>
                  </Link>
                )}
                <form action="/api/auth/signout" method="POST">
                  <button
                    type="submit"
                    className="flex items-center gap-1 px-3 py-1.5 rounded-lg hover:bg-blue-700 text-sm"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </form>
              </>
            ) : (
              <Link
                href="/login"
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white text-blue-800 hover:bg-blue-50 text-sm font-medium"
              >
                Iniciar sesión
              </Link>
            )}
          </nav>
        </div>
      </header>

      {/* Main */}
      <main className="flex-1">{children}</main>

      {/* Footer */}
      <footer className="bg-gray-800 text-gray-300 py-8 mt-auto">
        <div className="max-w-4xl mx-auto px-4 text-center text-sm">
          <p className="font-semibold text-white mb-1">Gobierno Municipal</p>
          <p>Portal de Apoyos Gubernamentales</p>
          <p className="mt-2 text-gray-500 text-xs">
            Autenticación segura con{" "}
            <a
              href="https://www.llave.gob.mx"
              target="_blank"
              rel="noopener noreferrer"
              className="underline hover:text-white"
            >
              Llave MX
            </a>
          </p>
        </div>
      </footer>

      {/* Chatbot flotante */}
      <ChatbotWidget />
    </div>
  );
}
