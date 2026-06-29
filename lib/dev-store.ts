/**
 * Almacén en memoria para modo desarrollo.
 *
 * Se usa cuando no hay Supabase / S3 configurados, para que el flujo completo
 * (crear expediente, subir documento, validar) funcione end-to-end sin
 * dependencias externas. La data se pierde al reiniciar el servidor de Next,
 * pero sobrevive recargas en caliente (HMR) gracias al `globalThis`.
 */

import type {
  Documento,
  EstadoExpediente,
  Expediente,
  HistorialEstado,
} from "@/types";

export const hasSupabase = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.SUPABASE_SERVICE_ROLE_KEY
);

export const hasS3 = Boolean(
  process.env.AWS_ACCESS_KEY_ID &&
    process.env.AWS_SECRET_ACCESS_KEY &&
    process.env.AWS_S3_BUCKET
);

export const hasOpenAI = Boolean(process.env.OPENAI_API_KEY);

export const isDevMode = !hasSupabase || !hasS3;

interface DevStore {
  expedientes: Map<string, Expediente>;
  documentos: Map<string, Documento>;
  historial: HistorialEstado[];
}

const globalAny = globalThis as unknown as { __devStore?: DevStore };

function getStore(): DevStore {
  if (!globalAny.__devStore) {
    globalAny.__devStore = {
      expedientes: new Map(),
      documentos: new Map(),
      historial: [],
    };
  }
  return globalAny.__devStore;
}

export const devStore = {
  createExpediente(input: {
    id: string;
    folio: string;
    usuarioId: string;
    tramiteId: string;
  }): Expediente {
    const now = new Date().toISOString();
    const expediente: Expediente = {
      id: input.id,
      folio: input.folio,
      usuario_id: input.usuarioId,
      tramite_id: input.tramiteId,
      estado: "recibido",
      prioridad: "media",
      score_autenticidad: null,
      notas_funcionario: null,
      created_at: now,
      updated_at: now,
    };
    getStore().expedientes.set(expediente.id, expediente);
    return expediente;
  },

  getExpediente(id: string): Expediente | undefined {
    return getStore().expedientes.get(id);
  },

  getExpedienteByFolio(folio: string): Expediente | undefined {
    const target = folio.toUpperCase();
    for (const exp of getStore().expedientes.values()) {
      if (exp.folio.toUpperCase() === target) return exp;
    }
    return undefined;
  },

  listExpedientesByUser(usuarioId: string): Expediente[] {
    return [...getStore().expedientes.values()]
      .filter((e) => e.usuario_id === usuarioId)
      .sort((a, b) => (a.created_at > b.created_at ? -1 : 1));
  },

  listAllExpedientes(): Expediente[] {
    return [...getStore().expedientes.values()].sort((a, b) =>
      a.created_at > b.created_at ? -1 : 1
    );
  },

  listAllDocumentos(): Documento[] {
    return [...getStore().documentos.values()];
  },

  listAllHistorial(): HistorialEstado[] {
    return [...getStore().historial];
  },

  updateExpediente(
    id: string,
    patch: Partial<Pick<Expediente, "estado" | "score_autenticidad" | "notas_funcionario">>
  ): Expediente | undefined {
    const exp = getStore().expedientes.get(id);
    if (!exp) return undefined;
    const updated: Expediente = {
      ...exp,
      ...patch,
      updated_at: new Date().toISOString(),
    };
    getStore().expedientes.set(id, updated);
    return updated;
  },

  createDocumento(input: {
    id: string;
    expedienteId: string;
    tipoDocumento: string;
    s3Key: string;
    publicUrl: string;
    tamanoBytes: number;
    datosExtraidos?: Record<string, unknown> | null;
  }): Documento {
    const documento: Documento = {
      id: input.id,
      expediente_id: input.expedienteId,
      tipo_documento: input.tipoDocumento,
      s3_key: input.s3Key,
      s3_url: input.publicUrl,
      tamano_bytes: input.tamanoBytes,
      estado_validacion: "pendiente",
      datos_extraidos: input.datosExtraidos ?? null,
      score_autenticidad: null,
      created_at: new Date().toISOString(),
    };
    getStore().documentos.set(documento.id, documento);
    return documento;
  },

  getDocumento(id: string): Documento | undefined {
    return getStore().documentos.get(id);
  },

  listDocumentosByExpediente(expedienteId: string): Documento[] {
    return [...getStore().documentos.values()]
      .filter((d) => d.expediente_id === expedienteId)
      .sort((a, b) => (a.created_at < b.created_at ? -1 : 1));
  },

  updateDocumento(
    id: string,
    patch: Partial<
      Pick<
        Documento,
        "estado_validacion" | "score_autenticidad" | "datos_extraidos"
      >
    >
  ): Documento | undefined {
    const doc = getStore().documentos.get(id);
    if (!doc) return undefined;
    const updated: Documento = { ...doc, ...patch };
    getStore().documentos.set(id, updated);
    return updated;
  },

  deleteDocumento(id: string): Documento | undefined {
    const store = getStore();
    const doc = store.documentos.get(id);
    if (!doc) return undefined;
    store.documentos.delete(id);
    return doc;
  },

  addHistorial(input: {
    id: string;
    expedienteId: string;
    estadoAnterior: string | null;
    estadoNuevo: EstadoExpediente | string;
    actor: HistorialEstado["actor"];
    notas: string | null;
  }): HistorialEstado {
    const entry: HistorialEstado = {
      id: input.id,
      expediente_id: input.expedienteId,
      estado_anterior: input.estadoAnterior,
      estado_nuevo: input.estadoNuevo,
      actor: input.actor,
      notas: input.notas,
      created_at: new Date().toISOString(),
    };
    getStore().historial.push(entry);
    return entry;
  },

  listHistorialByExpediente(expedienteId: string): HistorialEstado[] {
    return getStore()
      .historial.filter((h) => h.expediente_id === expedienteId)
      .sort((a, b) => (a.created_at < b.created_at ? -1 : 1));
  },
};
