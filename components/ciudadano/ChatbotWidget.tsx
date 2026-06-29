"use client";

import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { MessageCircle, X, Send, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface Mensaje {
  rol: "user" | "assistant";
  contenido: string;
}

interface ChatbotWidgetProps {
  folioExpediente?: string;
}

export function ChatbotWidget({ folioExpediente }: ChatbotWidgetProps) {
  const [open, setOpen] = useState(false);
  const [mensajes, setMensajes] = useState<Mensaje[]>([
    {
      rol: "assistant",
      contenido:
        "¡Hola! Soy ApoBot, tu asistente de apoyos gubernamentales 🤖\n\n¿En qué puedo ayudarte? Puedo orientarte sobre documentos, trámites o el estado de tu expediente.",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [conversacionId, setConversacionId] = useState<string | undefined>();
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [mensajes]);

  const enviar = async () => {
    if (!input.trim() || loading) return;

    const userMsg = input.trim();
    setInput("");
    setMensajes((prev) => [...prev, { rol: "user", contenido: userMsg }]);
    setLoading(true);

    let assistantMsg = "";
    setMensajes((prev) => [...prev, { rol: "assistant", contenido: "" }]);

    try {
      const res = await fetch("/api/chatbot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversacionId,
          mensaje: userMsg,
          historial: mensajes.slice(-10),
          folioExpediente,
        }),
      });

      if (!res.body) throw new Error("Sin respuesta");

      const reader = res.body.getReader();
      const decoder = new TextDecoder();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const text = decoder.decode(value);
        const lines = text.split("\n").filter((l) => l.startsWith("data: "));

        for (const line of lines) {
          const data = line.replace("data: ", "");
          if (data === "[DONE]") break;

          try {
            const parsed = JSON.parse(data);
            if (parsed.chunk) {
              assistantMsg += parsed.chunk;
              setMensajes((prev) => {
                const updated = [...prev];
                updated[updated.length - 1] = {
                  rol: "assistant",
                  contenido: assistantMsg,
                };
                return updated;
              });
            }
            if (parsed.conversacionId && !conversacionId) {
              setConversacionId(parsed.conversacionId);
            }
          } catch {
            // Skip malformed chunks
          }
        }
      }
    } catch {
      setMensajes((prev) => {
        const updated = [...prev];
        updated[updated.length - 1] = {
          rol: "assistant",
          contenido: "Lo siento, ocurrió un error. Por favor intenta de nuevo.",
        };
        return updated;
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {/* FAB */}
      <button
        onClick={() => setOpen(!open)}
        className="fixed bottom-6 right-6 z-50 w-14 h-14 bg-blue-700 hover:bg-blue-800 text-white rounded-full shadow-lg flex items-center justify-center transition-all"
        aria-label="Abrir chatbot"
      >
        {open ? <X className="w-6 h-6" /> : <MessageCircle className="w-6 h-6" />}
      </button>

      {/* Chat window */}
      {open && (
        <div className="fixed bottom-24 right-6 z-50 w-[340px] sm:w-[380px] bg-white rounded-2xl shadow-2xl flex flex-col border border-gray-200 overflow-hidden">
          {/* Header */}
          <div className="bg-blue-700 text-white px-4 py-3 flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center text-lg">
              🤖
            </div>
            <div>
              <p className="font-semibold text-sm">ApoBot</p>
              <p className="text-xs text-blue-200">Asistente de apoyos municipales</p>
            </div>
            <div className="ml-auto w-2 h-2 bg-green-400 rounded-full" />
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 max-h-80">
            {mensajes.map((msg, i) => (
              <div
                key={i}
                className={cn(
                  "flex",
                  msg.rol === "user" ? "justify-end" : "justify-start"
                )}
              >
                <div
                  className={cn(
                    "max-w-[80%] rounded-2xl px-3 py-2 text-sm",
                    msg.rol === "user"
                      ? "bg-blue-700 text-white rounded-br-sm"
                      : "bg-gray-100 text-gray-800 rounded-bl-sm"
                  )}
                >
                  <p className="whitespace-pre-wrap">{msg.contenido}</p>
                </div>
              </div>
            ))}
            {loading && mensajes[mensajes.length - 1]?.contenido === "" && (
              <div className="flex justify-start">
                <div className="bg-gray-100 rounded-2xl rounded-bl-sm px-3 py-2">
                  <Loader2 className="w-4 h-4 animate-spin text-gray-400" />
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input */}
          <div className="border-t p-3 flex gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && enviar()}
              placeholder="Escribe tu pregunta..."
              className="flex-1 text-sm border rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              disabled={loading}
            />
            <Button
              size="icon"
              onClick={enviar}
              disabled={loading || !input.trim()}
              className="shrink-0"
            >
              <Send className="w-4 h-4" />
            </Button>
          </div>
        </div>
      )}
    </>
  );
}
