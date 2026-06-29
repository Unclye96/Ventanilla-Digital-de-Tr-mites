import { Resend } from "resend";

function getResend() {
  return new Resend(process.env.RESEND_API_KEY ?? "placeholder");
}

const FROM_EMAIL = () =>
  process.env.RESEND_FROM_EMAIL ?? "apoyos@municipio.gob.mx";

export interface EmailResult {
  success: boolean;
  id?: string;
  error?: string;
}

const ESTADO_LABELS: Record<string, { titulo: string; color: string; mensaje: string }> = {
  recibido: {
    titulo: "Expediente Recibido",
    color: "#2563eb",
    mensaje: "Hemos recibido su expediente correctamente. En breve iniciará la validación automática.",
  },
  validacion_ia: {
    titulo: "Validación en Proceso",
    color: "#d97706",
    mensaje: "Nuestro sistema de inteligencia artificial está validando sus documentos.",
  },
  revision_manual: {
    titulo: "En Revisión por Funcionario",
    color: "#ea580c",
    mensaje: "Un funcionario está revisando su expediente. Le notificaremos el resultado pronto.",
  },
  resuelto: {
    titulo: "¡Solicitud Aprobada!",
    color: "#16a34a",
    mensaje: "Su solicitud de apoyo ha sido aprobada. Pronto recibirá instrucciones sobre el siguiente paso.",
  },
  rechazado: {
    titulo: "Solicitud Rechazada",
    color: "#dc2626",
    mensaje: "Lamentamos informarle que su solicitud no pudo ser aprobada en esta ocasión. Ingrese al portal para ver los motivos detallados.",
  },
};

/**
 * Sends a status update email for an expediente.
 */
export async function sendEstadoEmail(
  to: string,
  nombre: string,
  folio: string,
  estado: string,
  nombreTramite: string,
  portalUrl: string
): Promise<EmailResult> {
  const info = ESTADO_LABELS[estado] ?? {
    titulo: "Actualización de Expediente",
    color: "#374151",
    mensaje: "El estado de su expediente ha cambiado.",
  };

  const html = `
<!DOCTYPE html>
<html lang="es">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="margin:0;padding:0;background:#f3f4f6;font-family:Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f3f4f6;padding:32px 0;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.1);">
        <tr><td style="background:${info.color};padding:24px 32px;text-align:center;">
          <h1 style="color:#fff;margin:0;font-size:22px;">${info.titulo}</h1>
        </td></tr>
        <tr><td style="padding:32px;">
          <p style="color:#374151;font-size:16px;margin-top:0;">Estimado/a <strong>${nombre}</strong>,</p>
          <p style="color:#374151;font-size:15px;">${info.mensaje}</p>
          <div style="background:#f9fafb;border-left:4px solid ${info.color};padding:16px;margin:24px 0;border-radius:0 8px 8px 0;">
            <p style="margin:0 0 8px;color:#6b7280;font-size:13px;">TRÁMITE</p>
            <p style="margin:0 0 16px;color:#111827;font-weight:bold;">${nombreTramite}</p>
            <p style="margin:0 0 8px;color:#6b7280;font-size:13px;">NÚMERO DE FOLIO</p>
            <p style="margin:0;color:#111827;font-weight:bold;font-size:20px;letter-spacing:2px;">${folio}</p>
          </div>
          <div style="text-align:center;margin:24px 0;">
            <a href="${portalUrl}/expediente/${folio}" style="display:inline-block;background:${info.color};color:#fff;padding:12px 32px;border-radius:8px;text-decoration:none;font-weight:bold;font-size:15px;">Ver mi Expediente</a>
          </div>
          <p style="color:#9ca3af;font-size:13px;text-align:center;margin-bottom:0;">
            También puede consultar el estado de su trámite con solo su número de folio en el portal, sin necesidad de iniciar sesión.
          </p>
        </td></tr>
        <tr><td style="background:#f9fafb;padding:16px 32px;text-align:center;border-top:1px solid #e5e7eb;">
          <p style="margin:0;color:#9ca3af;font-size:12px;">Portal de Apoyos Municipales — Gobierno Municipal</p>
          <p style="margin:4px 0 0;color:#9ca3af;font-size:12px;">Este es un correo automático, por favor no responda a este mensaje.</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

  try {
    const result = await getResend().emails.send({
      from: FROM_EMAIL(),
      to,
      subject: `${info.titulo} — Folio ${folio}`,
      html,
    });

    return { success: true, id: result.data?.id };
  } catch (err) {
    const error = err instanceof Error ? err.message : "Error desconocido";
    console.error("Email error:", error);
    return { success: false, error };
  }
}
