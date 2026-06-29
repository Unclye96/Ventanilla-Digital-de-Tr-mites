/**
 * Validador heurístico local para documentos subidos en modo desarrollo.
 *
 * Sustituye a OpenAI Vision cuando no hay `OPENAI_API_KEY`. No "lee" el
 * contenido del archivo: aplica reglas sobre la metadata (nombre, tamaño,
 * dimensiones, formato, aspect ratio) para inferir si el archivo subido
 * parece corresponder al tipo de documento que se pidió. Suficiente para
 * rechazar casos obvios (perro.jpg, capturas de pantalla, archivos
 * minúsculos, INE subido como PDF vertical, etc.) sin coste.
 */

export type EstadoValidacion = "valido" | "sospechoso" | "rechazado";

export interface OtroDocumento {
  tipoDocumento: string;
  fileName?: string;
}

export interface HeuristicInput {
  tipoDocumento: string;
  fileName: string;
  fileSize: number;
  mimeType?: string;
  imageWidth?: number;
  imageHeight?: number;
  otrosDocumentos?: OtroDocumento[];
}

export interface HeuristicResult {
  scoreAutenticidad: number;
  estadoValidacion: EstadoValidacion;
  esSospechoso: boolean;
  motivos: string[];
  camposExtraidos: Record<string, unknown>;
}

const PALABRAS_POR_TIPO: Record<string, string[]> = {
  curp: ["curp", "clave"],
  acta_nacimiento: ["acta", "nacimiento", "registro"],
  ine: ["ine", "ife", "credencial", "identificacion"],
  ine_tutor: ["ine", "ife", "credencial", "identificacion"],
  comprobante_domicilio: [
    "recibo",
    "cfe",
    "agua",
    "luz",
    "predial",
    "comprobante",
    "domicilio",
  ],
  comprobante_domicilio_negocio: [
    "recibo",
    "cfe",
    "agua",
    "luz",
    "predial",
    "comprobante",
    "domicilio",
    "local",
  ],
  pasaporte: ["pasaporte"],
  factura_vehiculo: ["factura", "vehiculo", "auto", "carro"],
  rfc: ["rfc", "sat", "fiscal", "situacion", "constancia"],
  comprobante_inscripcion: [
    "boleta",
    "inscripcion",
    "constancia",
    "escolar",
    "estudios",
  ],
  fotografia: ["foto", "photo", "selfie"],
  contrato_arrendamiento: ["contrato", "arrendamiento", "renta", "escritura"],
  uso_suelo: ["suelo", "uso", "constancia"],
  croquis: ["croquis", "plano", "mapa", "ubicacion"],
  proteccion_civil: ["proteccion", "civil", "visto", "bueno"],
  verificacion: ["verificacion", "constancia", "ambiental"],
  pago_tenencia: ["tenencia", "pago", "recibo"],
};

const PALABRAS_SOSPECHOSAS = [
  "screenshot",
  "captura",
  "snip",
  "untitled",
  "image",
  "img_",
  "photo_",
  "perro",
  "gato",
  "meme",
  "whatsapp",
];

type FormatoEsperado = "imagen" | "pdf" | "ambos";

/**
 * Formato preferente por tipo de documento. Cuando el archivo no respeta
 * el formato esperado, se rechaza directamente.
 */
const FORMATO_ESPERADO: Record<string, FormatoEsperado> = {
  ine: "imagen",
  ine_tutor: "imagen",
  fotografia: "imagen",
  pasaporte: "imagen",
  acta_nacimiento: "ambos",
  curp: "ambos",
  comprobante_domicilio: "ambos",
  comprobante_domicilio_negocio: "ambos",
  factura_vehiculo: "ambos",
  rfc: "ambos",
  comprobante_inscripcion: "ambos",
  contrato_arrendamiento: "pdf",
  uso_suelo: "pdf",
  proteccion_civil: "pdf",
  croquis: "ambos",
  verificacion: "ambos",
  pago_tenencia: "ambos",
};

/**
 * Aspect ratio esperado (width / height) cuando el documento es imagen.
 * Solo se aplica si el tipo lo exige.
 */
const ASPECT_RATIO_ESPERADO: Record<
  string,
  { min: number; max: number; descripcion: string }
> = {
  ine: { min: 1.3, max: 1.9, descripcion: "horizontal tipo tarjeta de crédito" },
  ine_tutor: {
    min: 1.3,
    max: 1.9,
    descripcion: "horizontal tipo tarjeta de crédito",
  },
  fotografia: { min: 0.55, max: 1.05, descripcion: "vertical tamaño pasaporte" },
};

/**
 * Dimensiones mínimas (área en píxeles) esperadas cuando el documento es
 * imagen y requiere "tener foto" / detalle visible.
 */
const MIN_AREA_PX: Record<string, number> = {
  ine: 800 * 500,
  ine_tutor: 800 * 500,
  pasaporte: 800 * 600,
  fotografia: 400 * 500,
};

function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "");
}

/**
 * Extrae tokens significativos del nombre de archivo: separa por -, _, .,
 * espacios, y filtra tokens cortos o numéricos.
 */
function extractTokens(fileName: string): string[] {
  if (!fileName) return [];
  const base = fileName.replace(/\.[^.]+$/, "");
  return normalize(base)
    .split(/[\s\-_.()]+/)
    .filter((t) => t.length >= 4 && !/^\d+$/.test(t));
}

const CURP_RE = /[A-Z]{4}\d{6}[HM][A-Z]{5}[A-Z0-9]{2}/;

function extractCurp(fileName: string): string | null {
  const upper = (fileName ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  const m = upper.match(CURP_RE);
  return m ? m[0] : null;
}

function rechazoInmediato(
  motivo: string,
  scoreBase = 25
): HeuristicResult {
  const score = Math.max(0, Math.min(100, scoreBase + (Math.floor(Math.random() * 11) - 5)));
  return {
    scoreAutenticidad: score,
    estadoValidacion: "rechazado",
    esSospechoso: true,
    motivos: ["Archivo rechazado: no parece corresponder al documento solicitado.", motivo],
    camposExtraidos: { heuristica: true, rechazoInmediato: true },
  };
}

export function runHeuristicValidation(input: HeuristicInput): HeuristicResult {
  const nombre = normalize(input.fileName ?? "");
  const mime = input.mimeType ?? "";
  const esImagen = mime.startsWith("image/");
  const esPdf = mime.includes("pdf");

  // ----- Rechazos inmediatos por formato -----
  const formatoEsperado = FORMATO_ESPERADO[input.tipoDocumento] ?? "ambos";
  if (formatoEsperado === "imagen" && !esImagen) {
    return rechazoInmediato(
      `Se esperaba una imagen (JPG/PNG/WEBP) para este documento, pero recibiste ${esPdf ? "un PDF" : "otro formato"}.`
    );
  }
  if (formatoEsperado === "pdf" && !esPdf) {
    return rechazoInmediato(
      "Se esperaba un PDF para este documento, pero recibiste una imagen u otro formato."
    );
  }

  // ----- Rechazos inmediatos por aspect ratio (INE, fotografía, etc.) -----
  const aspectExpected = ASPECT_RATIO_ESPERADO[input.tipoDocumento];
  if (aspectExpected && esImagen && input.imageWidth && input.imageHeight) {
    const ratio = input.imageWidth / input.imageHeight;
    if (ratio < aspectExpected.min || ratio > aspectExpected.max) {
      return rechazoInmediato(
        `La imagen tiene proporción ${ratio.toFixed(
          2
        )}:1 y se esperaba ${aspectExpected.descripcion} (entre ${aspectExpected.min} y ${aspectExpected.max}).`
      );
    }
  }

  // ----- Rechazo si imagen demasiado pequeña para tipos que requieren foto -----
  const minArea = MIN_AREA_PX[input.tipoDocumento];
  if (minArea && esImagen && input.imageWidth && input.imageHeight) {
    const area = input.imageWidth * input.imageHeight;
    if (area < minArea / 2) {
      return rechazoInmediato(
        `La imagen es demasiado pequeña (${input.imageWidth}x${input.imageHeight}px); no se distinguirían los datos del documento.`
      );
    }
  }

  // ----- Cálculo del score con reglas suaves -----
  const motivos: string[] = [];
  let score = 60;

  const palabrasEsperadas = PALABRAS_POR_TIPO[input.tipoDocumento] ?? [];
  let coincidioPalabraClave = false;

  if (palabrasEsperadas.length > 0) {
    const coincidencia = palabrasEsperadas.find((p) => nombre.includes(p));
    if (coincidencia) {
      score += 25;
      coincidioPalabraClave = true;
      motivos.push(
        `El nombre contiene "${coincidencia}", coherente con el tipo solicitado.`
      );
    } else {
      score -= 18;
      motivos.push(
        `El nombre del archivo no contiene ninguna palabra esperada (${palabrasEsperadas
          .slice(0, 3)
          .join(", ")}...).`
      );
    }
  }

  const sospechosa = PALABRAS_SOSPECHOSAS.find((p) => nombre.includes(p));
  if (sospechosa) {
    score -= 22;
    motivos.push(
      `El nombre incluye "${sospechosa}", indicio de captura genérica.`
    );
  }

  if (esImagen) {
    if (input.fileSize >= 50 * 1024) {
      score += 10;
    } else if (input.fileSize < 20 * 1024) {
      score -= 25;
      motivos.push(
        "La imagen pesa menos de 20 KB; un documento escaneado real suele pesar más."
      );
    }
  } else if (esPdf) {
    if (input.fileSize >= 50 * 1024) {
      score += 10;
    } else if (input.fileSize < 30 * 1024) {
      score -= 20;
      motivos.push("El PDF pesa menos de 30 KB; sospechoso para un documento oficial.");
    }
  }

  if (esImagen && input.imageWidth && input.imageHeight) {
    const area = input.imageWidth * input.imageHeight;
    if (area >= 600 * 400) {
      score += 8;
    } else if (area < 400 * 300) {
      score -= 18;
      motivos.push(
        `La imagen mide ${input.imageWidth}x${input.imageHeight}px; demasiado pequeña para un documento legible.`
      );
    }
  }

  // ----- Cross-validación con otros documentos del expediente -----
  const otros = (input.otrosDocumentos ?? []).filter(
    (d) => d.fileName && d.tipoDocumento !== input.tipoDocumento
  );

  if (otros.length > 0) {
    const tokensActual = new Set(extractTokens(input.fileName));
    const curpActual = extractCurp(input.fileName);

    let coincidenciasTokens = 0;
    let coincidenciaCurp = false;
    let curpDistinto = false;

    for (const otro of otros) {
      const otrosTokens = extractTokens(otro.fileName ?? "");
      for (const t of otrosTokens) {
        if (tokensActual.has(t)) coincidenciasTokens++;
      }
      const otroCurp = extractCurp(otro.fileName ?? "");
      if (otroCurp && curpActual) {
        if (otroCurp === curpActual) coincidenciaCurp = true;
        else curpDistinto = true;
      }
    }

    if (coincidenciaCurp) {
      score += 12;
      motivos.push("La CURP detectada en el nombre coincide con otros documentos del expediente.");
    } else if (curpDistinto) {
      score -= 25;
      motivos.push(
        "La CURP detectada en el nombre no coincide con otros documentos del expediente."
      );
    }

    if (coincidenciasTokens >= 2) {
      score += 8;
      motivos.push("Los datos del nombre coinciden con otros documentos subidos.");
    } else if (
      coincidenciasTokens === 0 &&
      tokensActual.size >= 2 &&
      !coincidioPalabraClave
    ) {
      score -= 15;
      motivos.push(
        "El nombre del archivo no comparte datos con los otros documentos del expediente."
      );
    }
  }

  // Variación aleatoria pequeña
  score += Math.floor(Math.random() * 11) - 5;
  score = Math.max(0, Math.min(100, score));

  // ----- Regla extra de rechazo "duro" cuando hay señales fuertes en contra -----
  if (
    palabrasEsperadas.length > 0 &&
    !coincidioPalabraClave &&
    sospechosa
  ) {
    return rechazoInmediato(
      "El archivo no tiene relación con el tipo de documento solicitado (sin palabras clave y con palabra sospechosa).",
      Math.min(45, score)
    );
  }

  let estado: EstadoValidacion;
  if (score < 50) {
    estado = "rechazado";
    motivos.unshift("Archivo rechazado: no parece corresponder al documento solicitado.");
  } else if (score < 75) {
    estado = "sospechoso";
    motivos.unshift("Documento sospechoso, conviene revisar manualmente.");
  } else {
    estado = "valido";
    if (motivos.length === 0) {
      motivos.push("Metadata del archivo coherente con el tipo solicitado.");
    }
  }

  return {
    scoreAutenticidad: score,
    estadoValidacion: estado,
    esSospechoso: estado !== "valido",
    motivos,
    camposExtraidos: {
      heuristica: true,
      tipoDocumento: input.tipoDocumento,
      curpDetectada: extractCurp(input.fileName) ?? null,
    },
  };
}
