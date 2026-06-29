import OpenAI from "openai";

function getOpenAI() {
  return new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
}

export interface OCRResult {
  camposExtraidos: Record<string, string | null>;
  scoreAutenticidad: number;
  observaciones: string[];
  esSospechoso: boolean;
  confianzaPorCampo: Record<string, number>;
}

const PROMPTS_POR_TIPO: Record<string, string> = {
  ine: `Analiza esta imagen de una credencial INE/IFE mexicana. Extrae los siguientes campos en JSON:
- nombre_completo: nombre completo del titular
- clave_elector: clave de elector (18 caracteres alfanuméricos)
- curp: CURP (18 caracteres)
- fecha_nacimiento: fecha de nacimiento (DD/MM/YYYY)
- fecha_vencimiento: fecha de vencimiento
- estado_emision: estado donde se emitió
- seccion: sección electoral
- numero_emision: número de emisión
- vigente: true/false si la credencial está vigente
Además evalúa la autenticidad (scoreAutenticidad del 0-100) revisando: hologramas, tipografía oficial, bordes, foto, datos coherentes.`,

  curp: `Analiza esta imagen de una CURP mexicana oficial. Extrae:
- curp: clave CURP (18 caracteres)
- nombre: nombre(s)
- primer_apellido: primer apellido
- segundo_apellido: segundo apellido
- fecha_nacimiento: fecha de nacimiento
- sexo: H o M
- entidad_nacimiento: entidad federativa de nacimiento
- numero_acta: número de acta (si visible)
Evalúa si el documento viene de RENAPO (scoreAutenticidad 0-100).`,

  comprobante_domicilio: `Analiza esta imagen de un comprobante de domicilio mexicano. Extrae:
- tipo_documento: tipo (recibo de luz, agua, telefono, estado de cuenta, etc.)
- emisor: empresa que emite el comprobante
- nombre_titular: nombre del titular
- domicilio_completo: dirección completa
- colonia: colonia o fraccionamiento
- municipio: municipio o delegación
- estado: estado
- codigo_postal: CP
- fecha_emision: fecha de emisión del recibo
- periodo: periodo que cubre
Verifica que sea de menos de 3 meses. scoreAutenticidad 0-100.`,

  acta_nacimiento: `Analiza esta imagen de un acta de nacimiento mexicana. Extrae:
- nombre_completo: nombre completo del registrado
- fecha_nacimiento: fecha de nacimiento
- lugar_nacimiento: municipio y estado
- nombre_padre: nombre del padre (si aplica)
- nombre_madre: nombre de la madre
- numero_acta: número de acta
- oficialía: número de oficialía del Registro Civil
- estado_registro: estado donde se registró
- fecha_registro: fecha del registro
Evalúa autenticidad: sello, firmas, papel oficial. scoreAutenticidad 0-100.`,

  certificado_discapacidad: `Analiza esta imagen de un certificado de discapacidad. Extrae:
- nombre_paciente: nombre del paciente
- tipo_discapacidad: tipo o diagnóstico
- grado_discapacidad: grado (leve/moderado/severo)
- institucion_emisora: institución que lo emite (IMSS, ISSSTE, SSa, etc.)
- medico_firma: nombre del médico firmante
- cedula_profesional: cédula profesional del médico
- fecha_emision: fecha de emisión
- numero_folio: folio del certificado
scoreAutenticidad 0-100 según sellos oficiales, membrete, firma.`,
};

const DEFAULT_PROMPT = `Analiza este documento oficial mexicano. Extrae todos los campos de texto visibles como pares clave-valor. 
Evalúa la autenticidad general del documento en una escala de 0 a 100 considerando: 
sellos oficiales, firmas, papel membretado, coherencia de datos, ausencia de alteraciones evidentes.`;

/**
 * Extracts structured data from a document image using GPT-4o Vision.
 */
export async function extractDocumentData(
  imageBase64: string,
  tipoDocumento: string,
  mimeType = "image/jpeg"
): Promise<OCRResult> {
  const startTime = Date.now();
  const promptBase = PROMPTS_POR_TIPO[tipoDocumento] ?? DEFAULT_PROMPT;

  const systemPrompt = `Eres un sistema experto en análisis de documentos oficiales mexicanos para validación gubernamental. 
Siempre respondes en JSON válido con esta estructura exacta:
{
  "camposExtraidos": { /* campo: valor extraído o null si no visible */ },
  "scoreAutenticidad": <número 0-100>,
  "observaciones": ["observación 1", "observación 2"],
  "esSospechoso": <boolean>,
  "confianzaPorCampo": { /* campo: porcentaje de confianza 0-100 */ }
}
Si el documento parece alterado, ilegible o incompleto, marcarlo como sospechoso y bajar el score.`;

  const response = await getOpenAI().chat.completions.create({
    model: "gpt-4o",
    max_tokens: 1500,
    messages: [
      { role: "system", content: systemPrompt },
      {
        role: "user",
        content: [
          { type: "text", text: promptBase },
          {
            type: "image_url",
            image_url: {
              url: `data:${mimeType};base64,${imageBase64}`,
              detail: "high",
            },
          },
        ],
      },
    ],
    response_format: { type: "json_object" },
  });

  const elapsed = Date.now() - startTime;
  const content = response.choices[0]?.message?.content ?? "{}";

  try {
    const parsed = JSON.parse(content) as OCRResult;
    console.log(`OCR completado en ${elapsed}ms para tipo: ${tipoDocumento}`);
    return parsed;
  } catch {
    return {
      camposExtraidos: {},
      scoreAutenticidad: 0,
      observaciones: ["Error al parsear respuesta de IA"],
      esSospechoso: true,
      confianzaPorCampo: {},
    };
  }
}

/**
 * Fetches an image from S3 and converts it to base64 for OCR processing.
 */
export async function imageUrlToBase64(url: string): Promise<string> {
  const response = await fetch(url);
  const buffer = await response.arrayBuffer();
  return Buffer.from(buffer).toString("base64");
}
