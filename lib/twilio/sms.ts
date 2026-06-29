import twilio from "twilio";

function getClient() {
  return twilio(
    process.env.TWILIO_ACCOUNT_SID,
    process.env.TWILIO_AUTH_TOKEN
  );
}

export interface SMSResult {
  success: boolean;
  sid?: string;
  error?: string;
}

/**
 * Sends an SMS notification to a Mexican phone number.
 */
export async function sendSMS(
  to: string,
  mensaje: string
): Promise<SMSResult> {
  try {
    // Normalize Mexican phone number
    const normalized = to.startsWith("+") ? to : `+52${to.replace(/\D/g, "").slice(-10)}`;
    const fromNumber = process.env.TWILIO_PHONE_NUMBER!;

    const message = await getClient().messages.create({
      body: mensaje,
      from: fromNumber,
      to: normalized,
    });

    return { success: true, sid: message.sid };
  } catch (err) {
    const error = err instanceof Error ? err.message : "Error desconocido";
    console.error("SMS error:", error);
    return { success: false, error };
  }
}

export function buildSMSMessage(
  folio: string,
  estado: string,
  nombreTramite: string
): string {
  const estados: Record<string, string> = {
    recibido: "ha sido recibido exitosamente",
    validacion_ia: "está siendo validado por nuestro sistema de IA",
    revision_manual: "está en revisión por un funcionario",
    resuelto: "ha sido APROBADO",
    rechazado: "ha sido rechazado. Consulte motivos en el portal",
  };

  const msg = estados[estado] ?? "ha cambiado de estado";
  return `Portal Apoyos Municipales: Su expediente ${folio} (${nombreTramite}) ${msg}. Consulte detalles en el portal o con su folio.`;
}
