export interface Usuario {
  id: string;
  llave_mx_id: string;
  curp: string | null;
  nombre: string | null;
  apellido_paterno: string | null;
  apellido_materno: string | null;
  email: string | null;
  telefono: string | null;
  created_at: string;
  updated_at: string;
}

export interface TramiteCatalogo {
  id: string;
  nombre: string;
  descripcion: string;
  documentos_requeridos: DocumentoRequerido[];
  activo: boolean;
  created_at: string;
}

export interface DocumentoRequerido {
  tipo: string;
  nombre: string;
  descripcion: string;
  obligatorio: boolean;
}

export interface Expediente {
  id: string;
  folio: string;
  usuario_id: string;
  tramite_id: string;
  estado: EstadoExpediente;
  prioridad: "alta" | "media" | "baja";
  score_autenticidad: number | null;
  notas_funcionario: string | null;
  created_at: string;
  updated_at: string;
  tramite?: TramiteCatalogo;
  usuario?: Usuario;
  documentos?: Documento[];
}

export type EstadoExpediente =
  | "recibido"
  | "validacion_ia"
  | "revision_manual"
  | "resuelto"
  | "rechazado";

export interface Documento {
  id: string;
  expediente_id: string;
  tipo_documento: string;
  s3_key: string;
  s3_url: string | null;
  tamano_bytes: number | null;
  estado_validacion: "pendiente" | "valido" | "sospechoso" | "rechazado";
  datos_extraidos: Record<string, unknown> | null;
  score_autenticidad: number | null;
  created_at: string;
}

export interface ValidacionIA {
  id: string;
  documento_id: string;
  modelo: string;
  resultado: Record<string, unknown>;
  precision: number | null;
  tiempo_procesamiento_ms: number | null;
  created_at: string;
}

export interface HistorialEstado {
  id: string;
  expediente_id: string;
  estado_anterior: string | null;
  estado_nuevo: string;
  actor: "sistema" | "ia" | "funcionario";
  notas: string | null;
  created_at: string;
}

export interface Notificacion {
  id: string;
  usuario_id: string;
  expediente_id: string;
  canal: "sms" | "email";
  mensaje: string;
  estado: "enviado" | "fallido" | "pendiente";
  created_at: string;
}

export interface ConversacionChatbot {
  id: string;
  usuario_id: string | null;
  escalada_a_funcionario: boolean;
  satisfaccion: number | null;
  created_at: string;
  ended_at: string | null;
  mensajes?: MensajeChatbot[];
}

export interface MensajeChatbot {
  id: string;
  conversacion_id: string;
  rol: "user" | "assistant";
  contenido: string;
  created_at: string;
}

export interface Funcionario {
  id: string;
  email: string;
  nombre: string | null;
  rol: "admin" | "revisor" | "supervisor";
  activo: boolean;
  created_at: string;
}
