export const TIPOS_LICENCIA = [
  'medica_propia',
  'atencion_familiar',
  'examen_estudio',
  'administrativa',
] as const;

export type TipoLicencia = (typeof TIPOS_LICENCIA)[number];

export const ESTADOS_LICENCIA = [
  'en_preparacion',
  'lista_para_subir',
  'cargada_en_abc',
  'aprobada',
  'observada',
  'rechazada',
] as const;

export type EstadoLicencia = (typeof ESTADOS_LICENCIA)[number];

/** Peso máximo permitido por adjunto para carga en portal ABC (2 MB). */
export const PESO_MAXIMO_CERTIFICADO_BYTES = 2 * 1024 * 1024;

export interface ReglaTipoLicencia {
  readonly etiqueta: string;
  readonly encuadreEstatuto: string;
  readonly plazoCargaHoras: number;
  readonly requiereCertificado: boolean;
  readonly checklistBase: readonly string[];
}

export const REGLAS_POR_TIPO_LICENCIA: Record<TipoLicencia, ReglaTipoLicencia> = {
  medica_propia: {
    etiqueta: 'Médica propia',
    encuadreEstatuto: 'Ley 10.579 — Art. 114 inc. a.1',
    plazoCargaHoras: 48,
    requiereCertificado: true,
    checklistBase: [
      'Certificado con firma, sello y matrícula legible del profesional',
      'Diagnóstico o código CIE-10 y cantidad de días de reposo indicados',
      'Nombre completo y DNI del docente visibles en el certificado',
      'Archivo optimizado en peso menor a 2 MB listo para portal ABC',
    ],
  },
  atencion_familiar: {
    etiqueta: 'Atención de familiar enfermo',
    encuadreEstatuto: 'Ley 10.579 — Art. 114 inc. f',
    plazoCargaHoras: 48,
    requiereCertificado: true,
    checklistBase: [
      'Certificado médico del familiar indicando necesidad de cuidado directo',
      'Vínculo familiar declarado y actualizado en legajo ABC',
      'Firma, sello y matrícula del médico tratante legibles',
      'Archivo optimizado en peso menor a 2 MB listo para portal ABC',
    ],
  },
  examen_estudio: {
    etiqueta: 'Examen o pre-examen',
    encuadreEstatuto: 'Ley 10.579 — Art. 114 inc. ll',
    plazoCargaHoras: 72,
    requiereCertificado: true,
    checklistBase: [
      'Aviso previo comunicado al equipo directivo de la escuela',
      'Constancia oficial de mesa de examen con fecha, materia e institución',
      'Firma o validación digital de la institución educativa emisora',
      'Archivo optimizado en peso menor a 2 MB listo para portal ABC',
    ],
  },
  administrativa: {
    etiqueta: 'Causas particulares / administrativa',
    encuadreEstatuto: 'Ley 10.579 — Art. 114 inc. m',
    plazoCargaHoras: 24,
    requiereCertificado: false,
    checklistBase: [
      'Verificación de días disponibles en el cupo anual y mensual',
      'Aviso previo a dirección o secretaría del establecimiento',
      'Registro del número de comprobante o solicitud interna',
    ],
  },
};

export function assertNever(valor: never): never {
  throw new Error(`Caso no contemplado: ${String(valor)}`);
}

export function obtenerEtiquetaEstado(estado: EstadoLicencia): string {
  switch (estado) {
    case 'en_preparacion':
      return 'En preparación';
    case 'lista_para_subir':
      return 'Lista para subir a ABC';
    case 'cargada_en_abc':
      return 'Cargada en ABC';
    case 'aprobada':
      return 'Aprobada';
    case 'observada':
      return 'Observada';
    case 'rechazada':
      return 'Rechazada';
    default:
      return assertNever(estado);
  }
}

export function obtenerEtiquetaTipo(tipo: TipoLicencia): string {
  return REGLAS_POR_TIPO_LICENCIA[tipo].etiqueta;
}

export type EstadoPlazoCarga =
  | 'cumplido'
  | 'en_termino'
  | 'proximo_a_vencer'
  | 'vencido';

export interface ResumenPlazoCarga {
  readonly estadoPlazo: EstadoPlazoCarga;
  readonly fechaLimiteIso: string;
  readonly horasRestantes: number;
}

export function calcularPlazoCarga(
  fechaInicio: string,
  tipo: TipoLicencia,
  estado: EstadoLicencia,
  ahora: Date = new Date(),
): ResumenPlazoCarga {
  const { plazoCargaHoras } = REGLAS_POR_TIPO_LICENCIA[tipo];
  const inicioMs = new Date(`${fechaInicio}T08:00:00.000Z`).getTime();
  const limiteMs = inicioMs + plazoCargaHoras * 60 * 60 * 1000;
  const fechaLimiteIso = new Date(limiteMs).toISOString();
  const horasRestantes = Math.round((limiteMs - ahora.getTime()) / (60 * 60 * 1000));

  if (estado === 'cargada_en_abc' || estado === 'aprobada') {
    return {
      estadoPlazo: 'cumplido',
      fechaLimiteIso,
      horasRestantes,
    };
  }

  if (horasRestantes < 0) {
    return {
      estadoPlazo: 'vencido',
      fechaLimiteIso,
      horasRestantes,
    };
  }

  if (horasRestantes <= 18) {
    return {
      estadoPlazo: 'proximo_a_vencer',
      fechaLimiteIso,
      horasRestantes,
    };
  }

  return {
    estadoPlazo: 'en_termino',
    fechaLimiteIso,
    horasRestantes,
  };
}
