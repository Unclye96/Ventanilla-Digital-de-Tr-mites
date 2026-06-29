-- ============================================================
-- PWA Apoyos Gubernamentales — Schema inicial
-- ============================================================

-- Extensiones
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- ============================================================
-- TABLAS
-- ============================================================

CREATE TABLE IF NOT EXISTS tramites_catalogo (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre VARCHAR(255) NOT NULL,
  descripcion TEXT,
  documentos_requeridos JSONB NOT NULL DEFAULT '[]',
  activo BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS usuarios (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  llave_mx_id VARCHAR(255) UNIQUE NOT NULL,
  curp VARCHAR(18) UNIQUE,
  nombre VARCHAR(255),
  apellido_paterno VARCHAR(255),
  apellido_materno VARCHAR(255),
  email VARCHAR(255),
  telefono VARCHAR(20),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS funcionarios (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) UNIQUE NOT NULL,
  nombre VARCHAR(255),
  rol VARCHAR(20) NOT NULL CHECK (rol IN ('admin', 'revisor', 'supervisor')) DEFAULT 'revisor',
  activo BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS expedientes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  folio VARCHAR(20) UNIQUE NOT NULL,
  usuario_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
  tramite_id UUID NOT NULL REFERENCES tramites_catalogo(id) ON DELETE RESTRICT,
  estado VARCHAR(30) NOT NULL DEFAULT 'recibido'
    CHECK (estado IN ('recibido','validacion_ia','revision_manual','resuelto','rechazado')),
  prioridad VARCHAR(10) NOT NULL DEFAULT 'media'
    CHECK (prioridad IN ('alta','media','baja')),
  score_autenticidad DECIMAL(5,2),
  notas_funcionario TEXT,
  funcionario_id UUID REFERENCES funcionarios(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS documentos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  expediente_id UUID NOT NULL REFERENCES expedientes(id) ON DELETE CASCADE,
  tipo_documento VARCHAR(100) NOT NULL,
  s3_key VARCHAR(500) NOT NULL,
  s3_url VARCHAR(1000),
  tamano_bytes INTEGER,
  estado_validacion VARCHAR(20) DEFAULT 'pendiente'
    CHECK (estado_validacion IN ('pendiente','valido','sospechoso','rechazado')),
  datos_extraidos JSONB,
  score_autenticidad DECIMAL(5,2),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS validaciones_ia (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  documento_id UUID NOT NULL REFERENCES documentos(id) ON DELETE CASCADE,
  modelo VARCHAR(100),
  resultado JSONB,
  precision DECIMAL(5,2),
  tiempo_procesamiento_ms INTEGER,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS historial_estados (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  expediente_id UUID NOT NULL REFERENCES expedientes(id) ON DELETE CASCADE,
  estado_anterior VARCHAR(30),
  estado_nuevo VARCHAR(30) NOT NULL,
  actor VARCHAR(20) NOT NULL CHECK (actor IN ('sistema','ia','funcionario')),
  notas TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS notificaciones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  expediente_id UUID REFERENCES expedientes(id) ON DELETE SET NULL,
  canal VARCHAR(10) NOT NULL CHECK (canal IN ('sms','email')),
  mensaje TEXT NOT NULL,
  estado VARCHAR(10) NOT NULL DEFAULT 'pendiente'
    CHECK (estado IN ('enviado','fallido','pendiente')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS conversaciones_chatbot (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id UUID REFERENCES usuarios(id) ON DELETE SET NULL,
  escalada_a_funcionario BOOLEAN DEFAULT false,
  satisfaccion INTEGER CHECK (satisfaccion BETWEEN 1 AND 5),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  ended_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS mensajes_chatbot (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversacion_id UUID NOT NULL REFERENCES conversaciones_chatbot(id) ON DELETE CASCADE,
  rol VARCHAR(10) NOT NULL CHECK (rol IN ('user','assistant')),
  contenido TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- ÍNDICES
-- ============================================================

CREATE INDEX IF NOT EXISTS idx_expedientes_usuario ON expedientes(usuario_id);
CREATE INDEX IF NOT EXISTS idx_expedientes_estado ON expedientes(estado);
CREATE INDEX IF NOT EXISTS idx_expedientes_folio ON expedientes(folio);
CREATE INDEX IF NOT EXISTS idx_expedientes_created ON expedientes(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_documentos_expediente ON documentos(expediente_id);
CREATE INDEX IF NOT EXISTS idx_historial_expediente ON historial_estados(expediente_id);
CREATE INDEX IF NOT EXISTS idx_notificaciones_usuario ON notificaciones(usuario_id);
CREATE INDEX IF NOT EXISTS idx_mensajes_conversacion ON mensajes_chatbot(conversacion_id);
CREATE INDEX IF NOT EXISTS idx_validaciones_documento ON validaciones_ia(documento_id);

-- ============================================================
-- TRIGGERS — auto-updated_at
-- ============================================================

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER usuarios_updated_at
  BEFORE UPDATE ON usuarios
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER expedientes_updated_at
  BEFORE UPDATE ON expedientes
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================

ALTER TABLE usuarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE expedientes ENABLE ROW LEVEL SECURITY;
ALTER TABLE documentos ENABLE ROW LEVEL SECURITY;
ALTER TABLE notificaciones ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversaciones_chatbot ENABLE ROW LEVEL SECURITY;
ALTER TABLE mensajes_chatbot ENABLE ROW LEVEL SECURITY;
ALTER TABLE historial_estados ENABLE ROW LEVEL SECURITY;
ALTER TABLE validaciones_ia ENABLE ROW LEVEL SECURITY;

-- Service role bypasses RLS (used by server-side API routes)
-- Anon / authenticated roles are restricted:

-- Usuarios: solo pueden ver su propio perfil
CREATE POLICY "usuarios_own" ON usuarios
  FOR ALL USING (auth.uid()::text = llave_mx_id);

-- Expedientes: ciudadano ve solo los suyos
CREATE POLICY "expedientes_own" ON expedientes
  FOR SELECT USING (
    usuario_id IN (SELECT id FROM usuarios WHERE llave_mx_id = auth.uid()::text)
  );

-- Documentos: ciudadano ve los de sus expedientes
CREATE POLICY "documentos_own" ON documentos
  FOR SELECT USING (
    expediente_id IN (
      SELECT e.id FROM expedientes e
      JOIN usuarios u ON u.id = e.usuario_id
      WHERE u.llave_mx_id = auth.uid()::text
    )
  );

-- Historial: ciudadano ve el de sus expedientes
CREATE POLICY "historial_own" ON historial_estados
  FOR SELECT USING (
    expediente_id IN (
      SELECT e.id FROM expedientes e
      JOIN usuarios u ON u.id = e.usuario_id
      WHERE u.llave_mx_id = auth.uid()::text
    )
  );

-- Notificaciones: usuario ve las suyas
CREATE POLICY "notificaciones_own" ON notificaciones
  FOR SELECT USING (
    usuario_id IN (SELECT id FROM usuarios WHERE llave_mx_id = auth.uid()::text)
  );

-- ============================================================
-- DATOS SEMILLA — Catálogo de trámites
-- ============================================================

INSERT INTO tramites_catalogo (nombre, descripcion, documentos_requeridos) VALUES
(
  'Apoyo Alimentario',
  'Despensa mensual para familias en situación de vulnerabilidad.',
  '[
    {"tipo":"ine","nombre":"INE/Credencial de elector","descripcion":"Identificación oficial vigente","obligatorio":true},
    {"tipo":"curp","nombre":"CURP","descripcion":"Clave Única de Registro de Población","obligatorio":true},
    {"tipo":"comprobante_domicilio","nombre":"Comprobante de domicilio","descripcion":"No mayor a 3 meses","obligatorio":true},
    {"tipo":"estudio_socioeconomico","nombre":"Estudio socioeconómico","descripcion":"Realizado por DIF o trabajador social","obligatorio":false}
  ]'
),
(
  'Apoyo para Adultos Mayores',
  'Pensión mensual para personas de 60 años o más.',
  '[
    {"tipo":"ine","nombre":"INE/Credencial de elector","descripcion":"Identificación oficial vigente","obligatorio":true},
    {"tipo":"acta_nacimiento","nombre":"Acta de nacimiento","descripcion":"Copia certificada","obligatorio":true},
    {"tipo":"curp","nombre":"CURP","descripcion":"Clave Única de Registro de Población","obligatorio":true},
    {"tipo":"comprobante_domicilio","nombre":"Comprobante de domicilio","descripcion":"No mayor a 3 meses","obligatorio":true}
  ]'
),
(
  'Apoyo para Personas con Discapacidad',
  'Subsidio mensual para personas con discapacidad permanente.',
  '[
    {"tipo":"ine","nombre":"INE/Credencial de elector","descripcion":"Identificación oficial vigente","obligatorio":true},
    {"tipo":"curp","nombre":"CURP","descripcion":"Clave Única de Registro de Población","obligatorio":true},
    {"tipo":"certificado_discapacidad","nombre":"Certificado de discapacidad","descripcion":"Emitido por institución médica oficial","obligatorio":true},
    {"tipo":"comprobante_domicilio","nombre":"Comprobante de domicilio","descripcion":"No mayor a 3 meses","obligatorio":true}
  ]'
),
(
  'Apoyo para Madres Solteras',
  'Apoyo económico mensual para madres jefas de familia.',
  '[
    {"tipo":"ine","nombre":"INE/Credencial de elector","descripcion":"Identificación oficial vigente","obligatorio":true},
    {"tipo":"curp","nombre":"CURP","descripcion":"Clave Única de Registro de Población","obligatorio":true},
    {"tipo":"acta_nacimiento_hijo","nombre":"Acta de nacimiento de hijo(s)","descripcion":"De los hijos dependientes menores de 18 años","obligatorio":true},
    {"tipo":"comprobante_domicilio","nombre":"Comprobante de domicilio","descripcion":"No mayor a 3 meses","obligatorio":true},
    {"tipo":"carta_declaracion","nombre":"Carta de declaración","descripcion":"Declaración bajo protesta de decir verdad de ser madre soltera","obligatorio":false}
  ]'
)
ON CONFLICT DO NOTHING;

-- Funcionario administrador por defecto (contraseña se gestiona en Supabase Auth)
INSERT INTO funcionarios (email, nombre, rol) VALUES
  ('admin@municipio.gob.mx', 'Administrador del Sistema', 'admin')
ON CONFLICT (email) DO NOTHING;
