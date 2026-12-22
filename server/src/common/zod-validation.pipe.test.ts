import { BadRequestException } from '@nestjs/common';
import {
  crearLicenciaSchema,
  obtenerFechaHoyIsoArgentina,
} from '@docente-al-dia/shared';
import { describe, expect, it } from 'vitest';
import { ZodValidationPipe } from './zod-validation.pipe';

function desplazarFechaIso(dias: number): string {
  const fecha = new Date(`${obtenerFechaHoyIsoArgentina()}T12:00:00.000Z`);
  fecha.setUTCDate(fecha.getUTCDate() + dias);
  return fecha.toISOString().slice(0, 10);
}

describe('ZodValidationPipe (NestJS + esquema compartido)', () => {
  const pipe = new ZodValidationPipe(crearLicenciaSchema);

  it('retorna los datos saneados cuando el payload es válido', () => {
    const salida = pipe.transform({
      escuela: '  E.P. N° 8 - Quilmes ',
      tipo: 'atencion_familiar',
      fechaInicio: desplazarFechaIso(0),
      fechaFin: desplazarFechaIso(1),
      observaciones: 'Cuidado pediátrico',
    });

    expect(salida.escuela).toBe('E.P. N° 8 - Quilmes');
  });

  it('lanza BadRequestException con los mismos mensajes por campo que el formulario', () => {
    const payloadInvalido = {
      escuela: 'E1',
      tipo: 'medica_propia',
      fechaInicio: desplazarFechaIso(2),
      fechaFin: desplazarFechaIso(0),
    };

    expect(() => pipe.transform(payloadInvalido)).toThrow(BadRequestException);

    try {
      pipe.transform(payloadInvalido);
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
