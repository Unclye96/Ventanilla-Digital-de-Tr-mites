import { auth } from "@/lib/auth/auth";
import { checkAdmin } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import Link from "next/link";
import {
  BarChart3,
  FileText,
  Brain,
  MessageSquare,
  TrendingUp,
  LogOut,
  ChevronRight,
  Home,
} from "lucide-react";

const NAV_ITEMS = [
  { href: "/admin", label: "Panel general", icon: BarChart3 },
  { href: "/admin/expedientes", label: "Expedientes", icon: FileText },
  { href: "/admin/validacion-ia", label: "Validación IA", icon: Brain },
  { href: "/admin/chatbot-monitor", label: "Monitor Chatbot", icon: MessageSquare },
  { href: "/admin/reportes", label: "Reportes", icon: TrendingUp },
];

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  const isAdmin = await checkAdmin(session);

  if (!session?.user || !isAdmin) {
    redirect("/login");
  }

  return (
    <div className="min-h-screen flex">
      {/* Sidebar */}
      <aside className="w-56 bg-gray-900 text-white flex flex-col shrink-0">
        <div className="p-4 border-b border-gray-700">
          <p className="text-xs text-gray-400 uppercase tracking-wide mb-1">
            Portal Admin
          </p>
          <p className="font-semibold text-sm truncate">
            {session.user?.email}
          </p>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-gray-300 hover:bg-gray-800 hover:text-white transition-colors"
            >
              <item.icon className="w-4 h-4" />
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="p-3 border-t border-gray-700 space-y-1">
          <Link
            href="/tramites"
            className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-gray-400 hover:bg-gray-800 hover:text-white w-full transition-colors"
          >
            <Home className="w-4 h-4" />
            Portal ciudadano
          </Link>
          <form action="/api/auth/signout" method="POST">
            <button
              type="submit"
              className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-gray-400 hover:bg-gray-800 hover:text-white w-full transition-colors"
            >
              <LogOut className="w-4 h-4" />
              Cerrar sesión
            </button>
          </form>
        </div>
      </aside>

      {/* Content */}
      <div className="flex-1 flex flex-col min-h-screen bg-gray-50">
        <header className="bg-white border-b px-6 py-3 flex items-center gap-2 text-sm text-gray-500">
          <span className="text-gray-900 font-medium">Administración</span>
          <ChevronRight className="w-4 h-4" />
        </header>
        <main className="flex-1 p-6">{children}</main>
      </div>
    </div>
  );
}
