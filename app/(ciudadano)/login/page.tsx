import { auth, signIn } from "@/lib/auth/auth";
import { redirect } from "next/navigation";
import { Shield, CheckCircle } from "lucide-react";

export const metadata = { title: "Iniciar sesión — Portal Apoyos" };

const BENEFICIOS = [
  "Autenticación segura con tu identidad digital oficial",
  "No necesitas crear una cuenta nueva",
  "Tus datos están protegidos por la LFPDPPP",
  "Mismo acceso que otros servicios del gobierno federal",
];

export default async function LoginPage() {
  const session = await auth();
  if (session?.user) redirect("/tramites");

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        {/* Card */}
        <div className="bg-white rounded-2xl shadow-lg border border-gray-100 overflow-hidden">
          {/* Header */}
          <div className="bg-gradient-to-r from-blue-800 to-blue-600 px-6 py-8 text-center text-white">
            <div className="text-5xl mb-3">🏛️</div>
            <h1 className="text-xl font-bold">Portal de Apoyos Municipales</h1>
            <p className="text-blue-200 text-sm mt-1">
              Accede con tu cuenta LlaveMX
            </p>
          </div>

          <div className="p-6">
            {/* Beneficios */}
            <ul className="space-y-2 mb-6">
              {BENEFICIOS.map((b) => (
                <li key={b} className="flex items-start gap-2 text-sm text-gray-600">
                  <CheckCircle className="w-4 h-4 text-green-500 mt-0.5 shrink-0" />
                  {b}
                </li>
              ))}
            </ul>

            {/* Sign in button */}
            <form
              action={async () => {
                "use server";
                await signIn("dev-login", { redirectTo: "/tramites" });
              }}
            >
              <button
                type="submit"
                className="w-full flex items-center justify-center gap-3 bg-[#1a3c6b] hover:bg-[#163260] text-white font-semibold rounded-xl px-6 py-4 transition-colors shadow-md"
              >
                <Shield className="w-5 h-5" />
                <span>Entrar (modo desarrollo)</span>
              </button>
            </form>

            <p className="text-xs text-gray-400 text-center mt-4">
              Al continuar, aceptas los términos del servicio municipal y la
              política de privacidad.
            </p>
          </div>
        </div>

        {/* Llave MX info */}
        <div className="mt-6 bg-blue-50 rounded-xl p-4 border border-blue-100">
          <p className="text-sm text-blue-800 font-medium mb-1">
            ¿Qué es Llave MX?
          </p>
          <p className="text-xs text-blue-700">
            Es la identidad digital del Gobierno de México. Con una sola cuenta
            puedes acceder a múltiples servicios gubernamentales de forma segura.
            Regístrate en{" "}
            <a
              href="https://www.llave.gob.mx"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-medium"
            >
              llave.gob.mx
            </a>
          </p>
        </div>
      </div>
    </div>
  );
}
