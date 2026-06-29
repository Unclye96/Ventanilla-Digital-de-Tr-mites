import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth/auth";
import { createServiceClient } from "@/lib/supabase/server";
import { streamChatResponse } from "@/lib/openai/chatbot";
import { z } from "zod";

const schema = z.object({
  conversacionId: z.string().uuid().optional(),
  mensaje: z.string().min(1).max(1000),
  historial: z
    .array(
      z.object({
        rol: z.enum(["user", "assistant"]),
        contenido: z.string(),
      })
    )
    .max(20),
  folioExpediente: z.string().optional(),
});

export async function POST(req: NextRequest) {
  const session = await auth();
  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Datos inválidos" }, { status: 400 });
  }

  const supabase = await createServiceClient();

  let conversacionId = parsed.data.conversacionId;

  if (!conversacionId) {
    let usuarioId: string | null = null;
    if (session?.user?.id) {
      const { data: u } = await supabase
        .from("usuarios")
        .select("id")
        .eq("llave_mx_id", session.user.id)
        .single();
      usuarioId = u?.id ?? null;
    }

    const { data: conv } = await supabase
      .from("conversaciones_chatbot")
      .insert({ usuario_id: usuarioId })
      .select()
      .single();
    conversacionId = conv?.id;
  }

  if (conversacionId) {
    await supabase.from("mensajes_chatbot").insert({
      conversacion_id: conversacionId,
      rol: "user",
      contenido: parsed.data.mensaje,
    });
  }

  let contextoExpediente: string | undefined;
  if (parsed.data.folioExpediente) {
    const { data: exp } = await supabase
      .from("expedientes")
      .select(
        "folio, estado, tramites_catalogo(nombre), documentos(tipo_documento, estado_validacion)"
      )
      .eq("folio", parsed.data.folioExpediente.toUpperCase())
      .single();

    if (exp) {
      const tc = exp.tramites_catalogo as unknown as { nombre: string } | null;
      contextoExpediente = `Folio: ${exp.folio}, Estado: ${exp.estado}, Trámite: ${tc?.nombre ?? "N/A"}`;
    }
  }

  const encoder = new TextEncoder();
  let fullResponse = "";

  const historial = parsed.data.historial.map((m) => ({
    rol: m.rol,
    contenido: m.contenido,
  }));

  historial.push({ rol: "user", contenido: parsed.data.mensaje });

  const convIdForStream = conversacionId;

  const stream = new ReadableStream({
    async start(controller) {
      try {
        for await (const chunk of streamChatResponse(historial, contextoExpediente)) {
          fullResponse += chunk;
          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({ chunk, conversacionId: convIdForStream })}\n\n`
            )
          );
        }

        if (convIdForStream) {
          await supabase.from("mensajes_chatbot").insert({
            conversacion_id: convIdForStream,
            rol: "assistant",
            contenido: fullResponse,
          });
        }

        controller.enqueue(encoder.encode(`data: [DONE]\n\n`));
        controller.close();
      } catch (err) {
        controller.error(err);
      }
    },
  });

  return new NextResponse(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}
