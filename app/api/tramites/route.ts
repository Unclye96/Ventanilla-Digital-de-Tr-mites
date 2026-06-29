import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import type { TramiteCatalogo } from "@/types";

const hasSupabase = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.SUPABASE_SERVICE_ROLE_KEY
);

const CATALOGO_FALLBACK: TramiteCatalogo[] = [
  {
    id: "beca-rita-cetina",
    nombre: "Beca Rita Cetina",
    descripcion:
      "Apoyo económico federal para estudiantes de educación básica en hogares con jefatura femenina o de bajos ingresos.",
    activo: true,
    created_at: new Date(0).toISOString(),
    documentos_requeridos: [
      {
        tipo: "curp",
        nombre: "CURP del estudiante",
        descripcion: "Documento vigente impreso o digital.",
        obligatorio: true,
      },
      {
        tipo: "acta_nacimiento",
        nombre: "Acta de nacimiento",
        descripcion: "Copia certificada del estudiante.",
        obligatorio: true,
      },
      {
        tipo: "comprobante_inscripcion",
        nombre: "Comprobante de inscripción escolar",
        descripcion: "Boleta o constancia del ciclo escolar vigente.",
        obligatorio: true,
      },
      {
        tipo: "ine_tutor",
        nombre: "Identificación oficial del tutor",
        descripcion: "INE o pasaporte vigente del padre, madre o tutor.",
        obligatorio: true,
      },
      {
        tipo: "comprobante_domicilio",
        nombre: "Comprobante de domicilio",
        descripcion: "Recibo de luz, agua o predial no mayor a 3 meses.",
        obligatorio: false,
      },
    ],
  },
  {
    id: "acta-nacimiento",
    nombre: "Acta de nacimiento",
    descripcion:
      "Solicitud de copia certificada del acta de nacimiento ante el Registro Civil.",
    activo: true,
    created_at: new Date(0).toISOString(),
    documentos_requeridos: [
      {
        tipo: "curp",
        nombre: "CURP",
        descripcion: "Clave Única de Registro de Población del solicitante.",
        obligatorio: true,
      },
      {
        tipo: "ine",
        nombre: "Identificación oficial",
        descripcion: "INE, pasaporte o cédula profesional vigente.",
        obligatorio: true,
      },
      {
        tipo: "comprobante_domicilio",
        nombre: "Comprobante de domicilio",
        descripcion: "Recibo de luz, agua o predial no mayor a 3 meses.",
        obligatorio: false,
      },
    ],
  },
  {
    id: "pasaporte",
    nombre: "Pasaporte",
    descripcion:
      "Trámite de expedición o renovación de pasaporte mexicano ante la SRE.",
    activo: true,
    created_at: new Date(0).toISOString(),
    documentos_requeridos: [
      {
        tipo: "acta_nacimiento",
        nombre: "Acta de nacimiento certificada",
        descripcion: "Original y copia.",
        obligatorio: true,
      },
      {
        tipo: "ine",
        nombre: "Identificación oficial (INE)",
        descripcion: "Vigente, con fotografía y firma.",
        obligatorio: true,
      },
      {
        tipo: "curp",
        nombre: "CURP",
        descripcion: "Documento vigente impreso o digital.",
        obligatorio: true,
      },
      {
        tipo: "comprobante_domicilio",
        nombre: "Comprobante de domicilio",
        descripcion: "Recibo no mayor a 3 meses.",
        obligatorio: true,
      },
      {
        tipo: "fotografia",
        nombre: "Fotografía reciente",
        descripcion: "Tamaño pasaporte, fondo blanco, sin lentes.",
        obligatorio: false,
      },
    ],
  },
  {
    id: "registro-vehicular",
    nombre: "Registro vehicular",
    descripcion:
      "Alta o emplacamiento de vehículo ante la oficina de control vehicular del estado.",
    activo: true,
    created_at: new Date(0).toISOString(),
    documentos_requeridos: [
      {
        tipo: "factura_vehiculo",
        nombre: "Factura del vehículo",
        descripcion: "Original y endosos si aplica.",
        obligatorio: true,
      },
      {
        tipo: "ine",
        nombre: "Identificación oficial del propietario",
        descripcion: "INE vigente.",
        obligatorio: true,
      },
      {
        tipo: "comprobante_domicilio",
        nombre: "Comprobante de domicilio",
        descripcion: "Recibo no mayor a 3 meses.",
        obligatorio: true,
      },
      {
        tipo: "verificacion",
        nombre: "Constancia de verificación",
        descripcion: "Si el vehículo proviene de otra entidad federativa.",
        obligatorio: false,
      },
      {
        tipo: "pago_tenencia",
        nombre: "Comprobante de pago de tenencia",
        descripcion: "Del ejercicio fiscal vigente.",
        obligatorio: false,
      },
    ],
  },
  {
    id: "licencia-comercio",
    nombre: "Licencia de comercio",
    descripcion:
      "Permiso municipal para abrir y operar un establecimiento comercial, industrial o de servicios.",
    activo: true,
    created_at: new Date(0).toISOString(),
    documentos_requeridos: [
      {
        tipo: "ine",
        nombre: "Identificación oficial del propietario",
        descripcion: "INE, pasaporte o cédula profesional vigente.",
        obligatorio: true,
      },
      {
        tipo: "curp",
        nombre: "CURP",
        descripcion: "Clave Única de Registro de Población del propietario.",
        obligatorio: true,
      },
      {
        tipo: "rfc",
        nombre: "RFC con constancia de situación fiscal",
        descripcion: "Emitida por el SAT, no mayor a 3 meses.",
        obligatorio: true,
      },
      {
        tipo: "comprobante_domicilio_negocio",
        nombre: "Comprobante de domicilio del negocio",
        descripcion: "Recibo de luz, agua o predial del local comercial.",
        obligatorio: true,
      },
      {
        tipo: "contrato_arrendamiento",
        nombre: "Contrato de arrendamiento o escrituras",
        descripcion: "Que acredite la posesión legal del local.",
        obligatorio: true,
      },
      {
        tipo: "uso_suelo",
        nombre: "Constancia de uso de suelo",
        descripcion: "Compatible con la actividad comercial a desarrollar.",
        obligatorio: true,
      },
      {
        tipo: "croquis",
        nombre: "Croquis de ubicación",
        descripcion: "Plano simple con calles y referencias del local.",
        obligatorio: false,
      },
      {
        tipo: "proteccion_civil",
        nombre: "Visto bueno de Protección Civil",
        descripcion:
          "Obligatorio para giros de alto riesgo (gasolineras, bares, etc.).",
        obligatorio: false,
      },
    ],
  },
];

export async function GET() {
  if (!hasSupabase) {
    return NextResponse.json(CATALOGO_FALLBACK);
  }

  try {
    const supabase = await createServiceClient();
    const { data, error } = await supabase
      .from("tramites_catalogo")
      .select("*")
      .eq("activo", true)
      .order("nombre");

    if (error || !data || data.length === 0) {
      return NextResponse.json(CATALOGO_FALLBACK);
    }

    return NextResponse.json(data);
  } catch {
    return NextResponse.json(CATALOGO_FALLBACK);
  }
}
