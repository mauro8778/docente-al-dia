import {
  BadRequestException,
  Injectable,
  type PipeTransform,
} from '@nestjs/common';
import { validarConEsquema, type ErrorValidacionApi } from '@docente-al-dia/shared';
import type { ZodType } from 'zod';

@Injectable()
export class ZodValidationPipe<T> implements PipeTransform<unknown, T> {
  constructor(private readonly esquema: ZodType<T>) {}

  transform(valor: unknown): T {
    const resultado = validarConEsquema(this.esquema, valor);

    if (!resultado.exito) {
      const cuerpoError: ErrorValidacionApi = {
        message: 'Error de validación en los datos enviados',
        fieldErrors: resultado.errores,
      };
      throw new BadRequestException(cuerpoError);
    }

    return resultado.datos;
  }
}
