import { BadRequestException } from '@nestjs/common';
import { crearLicenciaSchema } from '@docente-al-dia/shared';
import { describe, expect, it } from 'vitest';
import { ZodValidationPipe } from './zod-validation.pipe';

describe('ZodValidationPipe (NestJS + esquema compartido)', () => {
  const pipe = new ZodValidationPipe(crearLicenciaSchema);

  it('retorna los datos saneados cuando el payload es válido', () => {
    const salida = pipe.transform({
      escuela: '  E.P. N° 8 - Quilmes ',
      tipo: 'atencion_familiar',
      fechaInicio: '2026-12-18',
      fechaFin: '2026-12-19',
      observaciones: 'Cuidado pediátrico',
    });

    expect(salida.escuela).toBe('E.P. N° 8 - Quilmes');
  });

  it('lanza BadRequestException con los mismos mensajes por campo que el formulario', () => {
    expect(() =>
      pipe.transform({
        escuela: 'E1',
        tipo: 'medica_propia',
        fechaInicio: '2026-12-22',
        fechaFin: '2026-12-18',
      }),
    ).toThrow(BadRequestException);

    try {
      pipe.transform({
        escuela: 'E1',
        tipo: 'medica_propia',
        fechaInicio: '2026-12-22',
        fechaFin: '2026-12-18',
      });
    } catch (err) {
      expect(err).toBeInstanceOf(BadRequestException);
      const respuesta = (err as BadRequestException).getResponse();
      expect(respuesta).toEqual({
        message: 'Error de validación en los datos enviados',
        fieldErrors: {
          escuela: 'La escuela debe tener al menos 3 caracteres',
          fechaFin: 'La fecha de fin no puede ser anterior a la fecha de inicio',
        },
      });
    }
  });
});
