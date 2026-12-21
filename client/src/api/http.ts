import { z } from 'zod';

const cuerpoErrorApiSchema = z.object({
  message: z.union([z.string(), z.array(z.string())]).optional(),
  fieldErrors: z.record(z.string(), z.string()).optional(),
});

export class ApiError extends Error {
  readonly status: number;
  readonly fieldErrors?: Record<string, string>;

  constructor(
    status: number,
    message: string,
    fieldErrors?: Record<string, string>,
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

function extraerMensajeError(cuerpo: unknown, status: number): {
  readonly message: string;
  readonly fieldErrors?: Record<string, string>;
} {
  const parsed = cuerpoErrorApiSchema.safeParse(cuerpo);
  if (!parsed.success) {
    return { message: `Error del servidor (HTTP ${status})` };
  }

  const { message, fieldErrors } = parsed.data;
  if (typeof message === 'string' && message.length > 0) {
    return { message, fieldErrors };
  }
  if (Array.isArray(message) && message.length > 0) {
    return { message: message.join('. '), fieldErrors };
  }
  return {
    message: `Error del servidor (HTTP ${status})`,
    fieldErrors,
  };
}

export async function pedirJson<T>(
  url: string,
  esquema: z.ZodType<T>,
  init?: RequestInit,
): Promise<T> {
  const response = await fetch(url, init);
  const texto = await response.text();

  let cuerpo: unknown = null;
  if (texto.length > 0) {
    try {
      cuerpo = JSON.parse(texto);
    } catch {
      cuerpo = null;
    }
  }

  if (!response.ok) {
    const { message, fieldErrors } = extraerMensajeError(cuerpo, response.status);
    throw new ApiError(response.status, message, fieldErrors);
  }

  const resultado = esquema.safeParse(cuerpo);
  if (!resultado.success) {
    throw new ApiError(
      response.status,
      'La respuesta del servidor no tiene el formato esperado',
    );
  }

  return resultado.data;
}
