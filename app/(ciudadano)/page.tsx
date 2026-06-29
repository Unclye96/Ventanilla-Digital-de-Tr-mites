import Link from "next/link";
import { auth } from "@/lib/auth/auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Shield,
  Zap,
  Clock,
  FileCheck,
  Bell,
  MessageCircle,
  ChevronRight,
} from "lucide-react";

const FEATURES = [
  {
    icon: Shield,
    title: "Autenticación segura",
    desc: "Ingresa con tu cuenta LlaveMX. Sin crear nuevas contraseñas.",
    color: "text-blue-600",
    bg: "bg-blue-50",
  },
  {
    icon: Zap,
    title: "Validación instantánea",
    desc: "La IA extrae y valida tus documentos automáticamente en minutos.",
    color: "text-yellow-600",
    bg: "bg-yellow-50",
  },
  {
    icon: Clock,
    title: "Estado en tiempo real",
    desc: "Monitorea el avance de tu trámite en cada etapa del proceso.",
    color: "text-purple-600",
    bg: "bg-purple-50",
  },
  {
    icon: FileCheck,
    title: "Expediente digital",
    desc: "Todos tus documentos con validez legal en un solo lugar.",
    color: "text-green-600",
    bg: "bg-green-50",
  },
  {
    icon: Bell,
    title: "Notificaciones",
    desc: "Recibe alertas por SMS y correo en cada cambio de estado.",
    color: "text-red-600",
    bg: "bg-red-50",
  },
  {
    icon: MessageCircle,
    title: "Asistente 24/7",
    desc: "Resuelve dudas en cualquier momento con nuestro chatbot.",
    color: "text-teal-600",
    bg: "bg-teal-50",
  },
];

const TRAMITES = [
  {
    emoji: "🥗",
    nombre: "Apoyo Alimentario",
    desc: "Despensa mensual para familias en situación de vulnerabilidad.",
  },
  {
    emoji: "👴",
    nombre: "Apoyo Adultos Mayores",
    desc: "Pensión mensual para personas de 60 años o más.",
  },
  {
    emoji: "♿",
    nombre: "Apoyo Discapacidad",
    desc: "Subsidio para personas con discapacidad permanente.",
  },
  {
    emoji: "👩",
    nombre: "Apoyo Madres Solteras",
    desc: "Apoyo económico para madres jefas de familia.",
  },
];

export default async function HomePage() {
  const session = await auth();

  return (
    <div>
      {/* Hero */}
      <section className="bg-gradient-to-br from-blue-800 to-blue-600 text-white py-16 px-4">
        <div className="max-w-4xl mx-auto text-center">
          <div className="text-5xl mb-4">🏛️</div>
          <h1 className="text-3xl sm:text-4xl font-bold mb-4">
            Portal de Apoyos Gubernamentales
          </h1>
          <p className="text-blue-100 text-lg mb-8 max-w-2xl mx-auto">
            Solicita apoyos gubernamentales de forma rápida, segura y desde
            cualquier dispositivo. Sin filas, sin papeleos innecesarios.
          </p>

          {session?.user ? (
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Link href="/tramites">
                <Button size="lg" className="bg-white text-blue-800 hover:bg-blue-50 w-full sm:w-auto">
                  Iniciar un trámite
                  <ChevronRight className="w-5 h-5" />
                </Button>
              </Link>
              <Link href="/expediente">
                <Button size="lg" variant="outline" className="border-white text-white hover:bg-blue-700 w-full sm:w-auto">
                  Mis expedientes
                </Button>
              </Link>
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Link href="/login">
                <Button size="lg" className="bg-white text-blue-800 hover:bg-blue-50 w-full sm:w-auto">
                  Entrar con Llave MX
                  <ChevronRight className="w-5 h-5" />
                </Button>
              </Link>
              <Link href="/folio">
                <Button size="lg" variant="outline" className="border-white text-white hover:bg-blue-700 w-full sm:w-auto">
                  Consultar con folio
                </Button>
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* Trámites disponibles */}
      <section className="py-12 px-4 bg-white">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl font-bold text-gray-900 mb-2 text-center">
            Apoyos disponibles
          </h2>
          <p className="text-gray-500 text-center mb-8">
            Selecciona el apoyo que necesitas y sube tus documentos en minutos.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {TRAMITES.map((t) => (
              <Link key={t.nombre} href="/tramites">
                <Card className="hover:shadow-md transition-shadow cursor-pointer group">
                  <CardContent className="p-4 flex items-center gap-4">
                    <span className="text-3xl">{t.emoji}</span>
                    <div className="flex-1">
                      <p className="font-semibold text-gray-900 group-hover:text-blue-700 transition-colors">
                        {t.nombre}
                      </p>
                      <p className="text-sm text-gray-500 mt-0.5">{t.desc}</p>
                    </div>
                    <ChevronRight className="w-5 h-5 text-gray-300 group-hover:text-blue-600 transition-colors" />
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="py-12 px-4 bg-gray-50">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl font-bold text-gray-900 mb-8 text-center">
            ¿Cómo funciona?
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {FEATURES.map((f) => (
              <div
                key={f.title}
                className="bg-white rounded-xl p-5 border border-gray-100 shadow-sm"
              >
                <div className={`inline-flex p-2 rounded-lg ${f.bg} mb-3`}>
                  <f.icon className={`w-5 h-5 ${f.color}`} />
                </div>
                <h3 className="font-semibold text-gray-900 mb-1">{f.title}</h3>
                <p className="text-sm text-gray-500">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA consulta folio */}
      <section className="py-10 px-4 bg-blue-50">
        <div className="max-w-2xl mx-auto text-center">
          <p className="text-gray-600 mb-4">
            ¿Solo quieres saber el estado de tu trámite?
          </p>
          <Link href="/folio">
            <Button variant="outline">
              Consultar con número de folio (sin cuenta)
            </Button>
          </Link>
        </div>
      </section>
    </div>
  );
}
