import OpenAI from "openai";

function getOpenAI() {
  return new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
}

export interface ChatMessage {
  rol: "user" | "assistant";
  contenido: string;
}

const SYSTEM_PROMPT = `Eres un asistente virtual del portal de apoyos gubernamentales municipales. 
Tu nombre es "ApoBot" y ayudas a ciudadanos mexicanos a:
- Conocer qué documentos necesitan para cada tipo de apoyo gubernamental
- Entender el estado de su trámite
- Resolver dudas sobre el proceso de solicitud
- Orientar sobre cómo fotografiar correctamente sus documentos
- Informar sobre el proceso de validación IA

Trámites disponibles:
1. Apoyo Alimentario - requiere INE, CURP, comprobante de domicilio
2. Apoyo para Adultos Mayores (60+ años) - requiere INE, acta de nacimiento, CURP, comprobante de domicilio
3. Apoyo para Personas con Discapacidad - requiere INE, CURP, certificado de discapacidad, comprobante de domicilio
4. Apoyo para Madres Solteras - requiere INE, CURP, actas de nacimiento de hijos, comprobante de domicilio

Proceso del trámite:
1. El ciudadano sube sus documentos
2. La IA extrae y valida los datos automáticamente (aprox. 2-5 minutos)
3. Un funcionario revisa si hay dudas
4. Se notifica el resultado por SMS y correo

Responde siempre en español mexicano, de forma amable, clara y concisa.
Si el usuario pregunta por el estado de un trámite específico, pídele su número de folio.
Si no puedes resolver la duda, indica que puede llamar al 079 (LlaveMX) o acudir a ventanilla.
Mantén respuestas cortas (máximo 3 párrafos).`;

/**
 * Streams a chatbot response using GPT-4o.
 * Returns an async iterable of text chunks.
 */
export async function* streamChatResponse(
  historial: ChatMessage[],
  contextoExpediente?: string
): AsyncIterable<string> {
  const systemContent =
    contextoExpediente
      ? `${SYSTEM_PROMPT}\n\nContexto del expediente del usuario:\n${contextoExpediente}`
      : SYSTEM_PROMPT;

  const messages: OpenAI.Chat.ChatCompletionMessageParam[] = [
    { role: "system", content: systemContent },
    ...historial.map((m) => ({
      role: m.rol as "user" | "assistant",
      content: m.contenido,
    })),
  ];

  const stream = await getOpenAI().chat.completions.create({
    model: "gpt-4o",
    max_tokens: 500,
    stream: true,
    messages,
  });

  for await (const chunk of stream) {
    const delta = chunk.choices[0]?.delta?.content;
    if (delta) yield delta;
  }
}
