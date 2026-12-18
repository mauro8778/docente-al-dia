import { z } from 'zod';
import {
  ESTADOS_LICENCIA,
  PESO_MAXIMO_CERTIFICADO_BYTES,
  TIPOS_LICENCIA,
  type EstadoLicencia,
  type TipoLicencia,
} from './reglas-abc';

const FECHA_ISO_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function esFechaCalendarioValida(valor: string): boolean {
  if (!FECHA_ISO_REGEX.test(valor)) {
    return false;
  }
  const fecha = new Date(`${valor}T00:00:00.000Z`);
  return !Number.isNaN(fecha.getTime()) && fecha.toISOString().startsWith(valor);
}

export const crearLicenciaSchema = z
  .object({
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
  })
  .superRefine((datos, ctx) => {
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
  });

export type CrearLicenciaInput = z.infer<typeof crearLicenciaSchema>;

export const editarLicenciaSchema = crearLicenciaSchema;
export type EditarLicenciaInput = z.infer<typeof editarLicenciaSchema>;

export const actualizarEstadoLicenciaSchema = z.object({
  estado: z.enum(ESTADOS_LICENCIA, {
    errorMap: () => ({ message: 'Seleccioná un estado de licencia válido' }),
  }),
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

export const FILTROS_ESTADO_OPCIONES = ['todos', ...ESTADOS_LICENCIA] as const;
export type FiltroEstadoLicencia = (typeof FILTROS_ESTADO_OPCIONES)[number];

export const filtrosLicenciasSchema = z.object({
  estado: z.enum(FILTROS_ESTADO_OPCIONES).catch('todos').default('todos'),
  q: z.string().trim().max(100).catch('').default(''),
  page: z.coerce.number().int().min(1).catch(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).catch(5).default(5),
});

export type FiltrosLicencias = z.infer<typeof filtrosLicenciasSchema>;

export interface ChecklistItem {
  readonly id: string;
  readonly etiqueta: string;
  readonly completado: boolean;
}

export interface CertificadoMetadata {
  readonly nombreOriginal: string;
  readonly nombreOptimizado: string;
  readonly pesoOriginalBytes: number;
  readonly pesoOptimizadoBytes: number;
  readonly mimeType: 'image/jpeg' | 'image/webp' | 'application/pdf';
  readonly optimizadoEn: string;
}

export interface CertificadoDetalle extends CertificadoMetadata {
  readonly dataUrl: string;
}

export interface Licencia {
  readonly id: string;
  readonly escuela: string;
  readonly tipo: TipoLicencia;
  readonly fechaInicio: string;
  readonly fechaFin: string;
  readonly estado: EstadoLicencia;
  readonly observaciones: string;
  readonly checklist: readonly ChecklistItem[];
  readonly certificado: CertificadoMetadata | null;
  readonly creadaEn: string;
  readonly actualizadaEn: string;
}

export interface LicenciaDetalle extends Omit<Licencia, 'certificado'> {
  readonly certificado: CertificadoDetalle | null;
}

export interface RespuestaPaginadaLicencias {
  readonly items: readonly Licencia[];
  readonly total: number;
  readonly page: number;
  readonly pageSize: number;
  readonly totalPages: number;
}

export interface ErrorValidacionApi {
  readonly message: string;
  readonly fieldErrors: Record<string, string>;
}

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
