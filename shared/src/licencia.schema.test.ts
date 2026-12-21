import { describe, expect, it } from 'vitest';
import {
  PESO_MAXIMO_CERTIFICADO_BYTES,
  adjuntarCertificadoSchema,
  calcularPlazoCarga,
  crearLicenciaSchema,
  filtrosLicenciasSchema,
  obtenerEtiquetaEstado,
  respuestaPaginadaLicenciasSchema,
  validarConEsquema,
} from './index';

describe('Esquema compartido de licencias ABC', () => {
  it('acepta una licencia médica válida y normaliza espacios', () => {
    const resultado = validarConEsquema(crearLicenciaSchema, {
      escuela: '  E.E.S. N° 14 - La Plata  ',
      tipo: 'medica_propia',
      fechaInicio: '2026-12-18',
      fechaFin: '2026-12-20',
      observaciones: '  Reposo por cuadro gripal  ',
    });

    expect(resultado.exito).toBe(true);
    if (resultado.exito) {
      expect(resultado.datos.escuela).toBe('E.E.S. N° 14 - La Plata');
      expect(resultado.datos.observaciones).toBe('Reposo por cuadro gripal');
    }
  });

  it('devuelve los mismos mensajes exactos ante escuela corta y rango de fechas invertido', () => {
    const resultado = validarConEsquema(crearLicenciaSchema, {
      escuela: 'AB',
      tipo: 'medica_propia',
      fechaInicio: '2026-12-20',
      fechaFin: '2026-12-18',
    });

    expect(resultado.exito).toBe(false);
    if (!resultado.exito) {
      expect(resultado.errores).toEqual({
        escuela: 'La escuela debe tener al menos 3 caracteres',
        fechaFin: 'La fecha de fin no puede ser anterior a la fecha de inicio',
      });
    }
  });

  it('rechaza certificados que superen el tope de 2 MB del portal ABC', () => {
    const resultado = validarConEsquema(adjuntarCertificadoSchema, {
      nombreOriginal: 'foto_certificado.jpg',
      nombreOptimizado: 'certificado_abc.jpg',
      pesoOriginalBytes: 4_500_000,
      pesoOptimizadoBytes: PESO_MAXIMO_CERTIFICADO_BYTES + 1,
      mimeType: 'image/jpeg',
      dataUrl: 'data:image/jpeg;base64,AAAA',
    });

    expect(resultado.exito).toBe(false);
    if (!resultado.exito) {
      expect(resultado.errores.pesoOptimizadoBytes).toBe(
        'El certificado optimizado supera el máximo permitido de 2 MB para el portal ABC',
      );
    }
  });

  it('normaliza parámetros de filtro y paginación provenientes de la URL', () => {
    const filtros = filtrosLicenciasSchema.parse({
      estado: 'estado_inexistente',
      q: '  Primaria 8 ',
      page: '3',
    });

    expect(filtros).toEqual({
      estado: 'todos',
      q: 'Primaria 8',
      page: 3,
      pageSize: 5,
    });
  });

  it('calcula etiquetas exhaustivas y estado de plazo de carga', () => {
    expect(obtenerEtiquetaEstado('lista_para_subir')).toBe(
      'Lista para subir a ABC',
    );
    expect(obtenerEtiquetaEstado('rechazada')).toBe('Rechazada');

    const ahoraProximoAVencer = new Date('2026-12-19T20:00:00.000Z');
    const resumen = calcularPlazoCarga(
      '2026-12-18',
      'medica_propia',
      'en_preparacion',
      ahoraProximoAVencer,
    );

    expect(resumen.estadoPlazo).toBe('proximo_a_vencer');
    expect(resumen.horasRestantes).toBe(12);
  });

  it('valida la respuesta paginada de licencias en runtime con Zod', () => {
    const resultado = validarConEsquema(respuestaPaginadaLicenciasSchema, {
      items: [
        {
          id: 'lic-1',
          escuela: 'E.P. N° 8 - Morón',
          tipo: 'medica_propia',
          fechaInicio: '2026-12-20',
          fechaFin: '2026-12-22',
          estado: 'en_preparacion',
          observaciones: '',
          checklist: [
            {
              id: 'chk-1',
              etiqueta: 'Certificado legible',
              completado: false,
            },
          ],
          certificado: null,
          creadaEn: '2026-12-20T10:00:00.000Z',
          actualizadaEn: '2026-12-20T10:00:00.000Z',
        },
      ],
      total: 1,
      page: 1,
      pageSize: 5,
      totalPages: 1,
    });

    expect(resultado.exito).toBe(true);

    const invalido = validarConEsquema(respuestaPaginadaLicenciasSchema, {
      items: [{ id: 'lic-1' }],
      total: 1,
    });
    expect(invalido.exito).toBe(false);
  });
});
