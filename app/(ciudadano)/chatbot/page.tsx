import { Metadata } from "next";
import { MessageCircle } from "lucide-react";

export const metadata: Metadata = {
  title: "Chatbot de Ayuda — Portal Apoyos",
};

export default function ChatbotPage() {
  return (
    <div className="max-w-2xl mx-auto px-4 py-12 text-center">
      <MessageCircle className="w-16 h-16 text-blue-600 mx-auto mb-4" />
      <h1 className="text-2xl font-bold text-gray-900 mb-2">Asistente Virtual</h1>
      <p className="text-gray-500 mb-6">
        ApoBot está disponible 24/7 para ayudarte. Haz clic en el botón de chat en la esquina inferior derecha para iniciar una conversación.
      </p>
      <div className="bg-blue-50 rounded-xl p-6 text-left space-y-3">
        <p className="font-medium text-blue-800">Puedo ayudarte con:</p>
        <ul className="space-y-2 text-sm text-blue-700">
          {[
            "¿Qué documentos necesito para solicitar apoyo?",
            "¿Cómo fotografío correctamente mis documentos?",
            "¿Cuál es el estado de mi trámite?",
            "¿Cuánto tarda la validación?",
            "¿Qué hacer si mi solicitud fue rechazada?",
          ].map((q) => (
            <li key={q} className="flex items-start gap-2">
              <span className="text-blue-400">💬</span>
              {q}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
