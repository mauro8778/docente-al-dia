import { z } from 'zod';
import {
  ESTADOS_LICENCIA,
  PESO_MAXIMO_CERTIFICADO_BYTES,
  TIPOS_LICENCIA,
} from './reglas-abc';

const FECHA_ISO_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function esFechaCalendarioValida(valor: string): boolean {
  if (!FECHA_ISO_REGEX.test(valor)) {
    return false;
  }
  const fecha = new Date(`${valor}T00:00:00.000Z`);
  return !Number.isNaN(fecha.getTime()) && fecha.toISOString().startsWith(valor);
}

export function obtenerFechaHoyIsoArgentina(ahora: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Argentina/Buenos_Aires',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(ahora);
}

export function obtenerFechaMinimaCreacionIso(
  ahora: Date = new Date(),
): string {
  const hoyIso = obtenerFechaHoyIsoArgentina(ahora);
  const fecha = new Date(`${hoyIso}T12:00:00.000Z`);
  fecha.setUTCDate(fecha.getUTCDate() - 1);
  return fecha.toISOString().slice(0, 10);
}

const baseLicenciaCamposSchema = z.object({
  escuela: z
    .string({
      required_error: 'La escuela es obligatoria',
      invalid_type_error: 'La escuela debe ser un texto',
    })
    .trim()
    .min(3, 'La escuela debe tener al menos 3 caracteres')
    .max(120, 'La escuela no puede superar los 120 caracteres'),
  tipo: z.enum(TIPOS_LICENCIA, {
    errorMap: () => ({ message: 'Seleccioná un tipo de licencia válido' }),
  }),
  fechaInicio: z
    .string({
      required_error: 'La fecha de inicio es obligatoria',
      invalid_type_error: 'La fecha de inicio debe ser un texto',
    })
    .refine(esFechaCalendarioValida, {
      message: 'Ingresá una fecha de inicio válida (AAAA-MM-DD)',
    }),
  fechaFin: z
    .string({
      required_error: 'La fecha de fin es obligatoria',
      invalid_type_error: 'La fecha de fin debe ser un texto',
    })
    .refine(esFechaCalendarioValida, {
      message: 'Ingresá una fecha de fin válida (AAAA-MM-DD)',
    }),
  observaciones: z
    .string({
      invalid_type_error: 'Las observaciones deben ser un texto',
    })
    .trim()
    .max(500, 'Las observaciones no pueden superar los 500 caracteres')
    .optional()
    .default(''),
});

export const crearLicenciaSchema = baseLicenciaCamposSchema.superRefine(
  (datos, ctx) => {
    if (
      esFechaCalendarioValida(datos.fechaInicio) &&
      datos.fechaInicio < obtenerFechaMinimaCreacionIso()
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['fechaInicio'],
        message:
          'Solo podés cargar una licencia hasta 1 día hacia atrás (ventana de 48 hs del portal ABC)',
      });
    }

    if (
      esFechaCalendarioValida(datos.fechaInicio) &&
      esFechaCalendarioValida(datos.fechaFin) &&
      datos.fechaFin < datos.fechaInicio
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['fechaFin'],
        message: 'La fecha de fin no puede ser anterior a la fecha de inicio',
      });
    }
  },
);

export type CrearLicenciaInput = z.infer<typeof crearLicenciaSchema>;

export const editarLicenciaSchema = baseLicenciaCamposSchema.superRefine(
  (datos, ctx) => {
    if (
      esFechaCalendarioValida(datos.fechaInicio) &&
      esFechaCalendarioValida(datos.fechaFin) &&
      datos.fechaFin < datos.fechaInicio
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['fechaFin'],
        message: 'La fecha de fin no puede ser anterior a la fecha de inicio',
      });
    }
  },
);
export type EditarLicenciaInput = z.infer<typeof editarLicenciaSchema>;

export const actualizarEstadoLicenciaSchema = z.object({
  estado: z.enum(ESTADOS_LICENCIA, {
    errorMap: () => ({ message: 'Seleccioná un estado de licencia válido' }),
  }),
  numeroTramiteAbc: z
    .string({
      invalid_type_error: 'El número de trámite debe ser un texto',
    })
    .trim()
    .max(60, 'El número de trámite no puede superar los 60 caracteres')
    .optional(),
  motivoEstado: z
    .string({
      invalid_type_error: 'El motivo debe ser un texto',
    })
    .trim()
    .max(300, 'El motivo no puede superar los 300 caracteres')
    .optional(),
});

export type ActualizarEstadoLicenciaInput = z.infer<
  typeof actualizarEstadoLicenciaSchema
>;

export const actualizarChecklistItemSchema = z.object({
  completado: z.boolean({
    required_error: 'Debés indicar si el requisito está completado',
    invalid_type_error: 'El estado del requisito debe ser verdadero o falso',
  }),
});

export type ActualizarChecklistItemInput = z.infer<
  typeof actualizarChecklistItemSchema
>;

export const adjuntarCertificadoSchema = z.object({
  nombreOriginal: z
    .string()
    .trim()
    .min(1, 'El nombre original del archivo es obligatorio')
    .max(180, 'El nombre del archivo es demasiado largo'),
  nombreOptimizado: z
    .string()
    .trim()
    .min(1, 'El nombre del archivo optimizado es obligatorio')
    .max(180, 'El nombre del archivo optimizado es demasiado largo'),
  pesoOriginalBytes: z
    .number()
    .int()
    .positive('El peso original del archivo debe ser mayor a 0'),
  pesoOptimizadoBytes: z
    .number()
    .int()
    .positive('El peso optimizado debe ser mayor a 0')
    .max(
      PESO_MAXIMO_CERTIFICADO_BYTES,
      'El certificado optimizado supera el máximo permitido de 2 MB para el portal ABC',
    ),
  mimeType: z.enum(['image/jpeg', 'image/webp', 'application/pdf'], {
    errorMap: () => ({
      message: 'Formato de certificado no admitido (usar JPEG, WebP o PDF)',
    }),
  }),
  dataUrl: z
    .string()
    .startsWith('data:', 'El contenido del certificado optimizado es inválido'),
});

export type AdjuntarCertificadoInput = z.infer<typeof adjuntarCertificadoSchema>;

export const adjuntarComprobanteAbcSchema = adjuntarCertificadoSchema.extend({
  numeroTramiteAbc: z
    .string({
      invalid_type_error: 'El número de trámite debe ser un texto',
    })
    .trim()
    .max(60, 'El número de trámite no puede superar los 60 caracteres')
    .optional(),
});

export type AdjuntarComprobanteAbcInput = z.infer<
  typeof adjuntarComprobanteAbcSchema
>;

export const TIPOS_EVENTO_LICENCIA = [
  'creada',
  'editada',
  'estado',
  'certificado',
  'comprobante',
] as const;

export const eventoLicenciaSchema = z.object({
  id: z.string(),
  tipo: z.enum(TIPOS_EVENTO_LICENCIA),
  descripcion: z.string(),
  nota: z.string(),
  creadoEn: z.string(),
});

export type TipoEventoLicencia = (typeof TIPOS_EVENTO_LICENCIA)[number];
export type EventoLicencia = z.infer<typeof eventoLicenciaSchema>;

export const analizarCertificadoSchema = z.object({
  dataUrl: z
    .string()
    .startsWith('data:', 'El contenido del certificado a analizar es inválido'),
  mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp', 'application/pdf'], {
    errorMap: () => ({
      message: 'Formato no admitido para análisis (usar JPG, PNG, WebP o PDF)',
    }),
  }),
  nombreOriginal: z.string().trim().max(180).optional(),
});

export type AnalizarCertificadoInput = z.infer<
  typeof analizarCertificadoSchema
>;

export const sugerenciaCertificadoIaSchema = z.object({
  esDocumentoValido: z.boolean(),
  motivoRechazo: z.string().nullable(),
  tieneFirmaOSello: z.boolean().nullable(),
  tipo: z.enum(TIPOS_LICENCIA).nullable(),
  escuela: z.string().nullable(),
  fechaInicio: z.string().nullable(),
  fechaFin: z.string().nullable(),
  observaciones: z.string().nullable(),
  resumen: z.string(),
  confianza: z.enum(['alta', 'media', 'baja']),
});

export type SugerenciaCertificadoIa = z.infer<
  typeof sugerenciaCertificadoIaSchema
>;

export const FILTROS_ESTADO_OPCIONES = ['todos', ...ESTADOS_LICENCIA] as const;
export type FiltroEstadoLicencia = (typeof FILTROS_ESTADO_OPCIONES)[number];

export const filtrosLicenciasSchema = z.object({
  estado: z.enum(FILTROS_ESTADO_OPCIONES).catch('todos').default('todos'),
  q: z.string().trim().max(100).catch('').default(''),
  page: z.coerce.number().int().min(1).catch(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).catch(5).default(5),
});

export type FiltrosLicencias = z.infer<typeof filtrosLicenciasSchema>;

export const checklistItemSchema = z.object({
  id: z.string(),
  etiqueta: z.string(),
  completado: z.boolean(),
});

export type ChecklistItem = z.infer<typeof checklistItemSchema>;

export const certificadoMetadataSchema = z.object({
  nombreOriginal: z.string(),
  nombreOptimizado: z.string(),
  pesoOriginalBytes: z.number(),
  pesoOptimizadoBytes: z.number(),
  mimeType: z.enum(['image/jpeg', 'image/webp', 'application/pdf']),
  optimizadoEn: z.string(),
});

export type CertificadoMetadata = z.infer<typeof certificadoMetadataSchema>;

export const certificadoDetalleSchema = certificadoMetadataSchema.extend({
  dataUrl: z.string(),
});

export type CertificadoDetalle = z.infer<typeof certificadoDetalleSchema>;

export const licenciaSchema = z.object({
  id: z.string(),
  escuela: z.string(),
  tipo: z.enum(TIPOS_LICENCIA),
  fechaInicio: z.string(),
  fechaFin: z.string(),
  estado: z.enum(ESTADOS_LICENCIA),
  observaciones: z.string(),
  numeroTramiteAbc: z.string().nullable(),
  motivoEstado: z.string().nullable(),
  fechaCargaAbc: z.string().nullable(),
  checklist: z.array(checklistItemSchema),
  certificado: certificadoMetadataSchema.nullable(),
  comprobanteAbc: certificadoMetadataSchema.nullable(),
  creadaEn: z.string(),
  actualizadaEn: z.string(),
});

export type Licencia = z.infer<typeof licenciaSchema>;

export const licenciaDetalleSchema = licenciaSchema.extend({
  certificado: certificadoDetalleSchema.nullable(),
  comprobanteAbc: certificadoDetalleSchema.nullable(),
  historial: z.array(eventoLicenciaSchema),
});

export type LicenciaDetalle = z.infer<typeof licenciaDetalleSchema>;

export const respuestaPaginadaLicenciasSchema = z.object({
  items: z.array(licenciaSchema),
  total: z.number().int().nonnegative(),
  page: z.number().int().min(1),
  pageSize: z.number().int().min(1),
  totalPages: z.number().int().nonnegative(),
});

export type RespuestaPaginadaLicencias = z.infer<
  typeof respuestaPaginadaLicenciasSchema
>;

export const errorValidacionApiSchema = z.object({
  message: z.string(),
  fieldErrors: z.record(z.string(), z.string()),
});

export type ErrorValidacionApi = z.infer<typeof errorValidacionApiSchema>;

export function formatearErroresZod(error: z.ZodError): Record<string, string> {
  const erroresPorCampo: Record<string, string> = {};

  for (const issue of error.issues) {
    const clave = issue.path.length > 0 ? issue.path.join('.') : '_form';
    if (!erroresPorCampo[clave]) {
      erroresPorCampo[clave] = issue.message;
    }
  }

  return erroresPorCampo;
}

export type ResultadoValidacion<T> =
  | { readonly exito: true; readonly datos: T }
  | { readonly exito: false; readonly errores: Record<string, string> };

export function validarConEsquema<T>(
  esquema: z.ZodType<T>,
  entrada: unknown,
): ResultadoValidacion<T> {
  const resultado = esquema.safeParse(entrada);
  if (resultado.success) {
    return { exito: true, datos: resultado.data };
  }
  return {
    exito: false,
    errores: formatearErroresZod(resultado.error),
  };
}
