import 'reflect-metadata';
import { Test } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import {
  REGLAS_POR_TIPO_LICENCIA,
  crearLicenciaSchema,
  obtenerFechaHoyIsoArgentina,
  validarConEsquema,
  type ErrorValidacionApi,
  type LicenciaDetalle,
  type RespuestaPaginadaLicencias,
} from '@docente-al-dia/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../app.module';
import { SQLITE_PATH_TOKEN } from '../database/database.service';

function desplazarFechaIso(dias: number): string {
  const fecha = new Date(`${obtenerFechaHoyIsoArgentina()}T12:00:00.000Z`);
  fecha.setUTCDate(fecha.getUTCDate() + dias);
  return fecha.toISOString().slice(0, 10);
}

describe('API Licencias (NestJS + SQLite :memory:)', () => {
  let app: NestExpressApplication;
  let baseUrl: string;

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(SQLITE_PATH_TOKEN)
      .useValue(':memory:')
      .compile();

    app = modulo.createNestApplication<NestExpressApplication>();
    app.useBodyParser('json', { limit: '5mb' });
    app.setGlobalPrefix('api');
    await app.listen(0);

    const direccion = app.getHttpServer().address();
    if (!direccion || typeof direccion === 'string') {
      throw new Error('No se pudo obtener el puerto de prueba');
    }
    baseUrl = `http://127.0.0.1:${direccion.port}/api`;
  });

  afterAll(async () => {
    await app.close();
  });

  it('carga el seed inicial de 7 licencias y pagina con pageSize=5', async () => {
    const resPagina1 = await fetch(`${baseUrl}/licencias`);
    expect(resPagina1.status).toBe(200);
    const pagina1 = (await resPagina1.json()) as RespuestaPaginadaLicencias;

    expect(pagina1.total).toBe(7);
    expect(pagina1.page).toBe(1);
    expect(pagina1.pageSize).toBe(5);
    expect(pagina1.totalPages).toBe(2);
    expect(pagina1.items).toHaveLength(5);

    const resPagina2 = await fetch(`${baseUrl}/licencias?page=2&pageSize=5`);
    expect(resPagina2.status).toBe(200);
    const pagina2 = (await resPagina2.json()) as RespuestaPaginadaLicencias;

    expect(pagina2.items).toHaveLength(2);
  });

  it('filtra por estado y búsqueda de texto en escuela, observaciones o tipo', async () => {
    const resEstado = await fetch(`${baseUrl}/licencias?estado=observada`);
    expect(resEstado.status).toBe(200);
    const filtradaEstado =
      (await resEstado.json()) as RespuestaPaginadaLicencias;

    expect(filtradaEstado.total).toBe(1);
    expect(filtradaEstado.items[0]?.escuela).toContain('Avellaneda');

    const resBusqueda = await fetch(`${baseUrl}/licencias?q=Quilmes`);
    expect(resBusqueda.status).toBe(200);
    const filtradaTexto =
      (await resBusqueda.json()) as RespuestaPaginadaLicencias;

    expect(filtradaTexto.total).toBe(1);
    expect(filtradaTexto.items[0]?.id).toBe('lic-002');
  });

  it('rechaza payloads inválidos con los mismos mensajes por campo que el esquema compartido', async () => {
    const payloadInvalido = {
      escuela: 'AB',
      tipo: 'medica_propia',
      fechaInicio: desplazarFechaIso(-3),
      fechaFin: desplazarFechaIso(-5),
    };

    const validacionCliente = validarConEsquema(
      crearLicenciaSchema,
      payloadInvalido,
    );
    expect(validacionCliente.exito).toBe(false);

    const res = await fetch(`${baseUrl}/licencias`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payloadInvalido),
    });

    expect(res.status).toBe(400);
    const errorApi = (await res.json()) as ErrorValidacionApi;

    if (!validacionCliente.exito) {
      expect(errorApi.fieldErrors).toEqual(validacionCliente.errores);
    }
  });

  it('crea, edita, actualiza checklist/estado y devuelve 404 para IDs inexistentes', async () => {
    const fechaInicio = desplazarFechaIso(0);
    const fechaFin = desplazarFechaIso(2);
    const fechaFinExtendida = desplazarFechaIso(3);

    const resCrear = await fetch(`${baseUrl}/licencias`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        escuela: '  E.E.S. N° 99 - Tandil  ',
        tipo: 'medica_propia',
        fechaInicio,
        fechaFin,
        observaciones: '  Control clínico inicial  ',
      }),
    });

    expect(resCrear.status).toBe(201);
    const creada = (await resCrear.json()) as LicenciaDetalle;

    expect(creada.escuela).toBe('E.E.S. N° 99 - Tandil');
    expect(creada.estado).toBe('en_preparacion');
    expect(creada.checklist).toHaveLength(
      REGLAS_POR_TIPO_LICENCIA.medica_propia.checklistBase.length,
    );
    expect(creada.checklist.every((item) => !item.completado)).toBe(true);

    const primerItem = creada.checklist[0];
    expect(primerItem).toBeDefined();
    if (!primerItem) {
      throw new Error('La licencia creada debe incluir ítems de checklist');
    }

    const resChecklist = await fetch(
      `${baseUrl}/licencias/${creada.id}/checklist/${primerItem.id}`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ completado: true }),
      },
    );
    expect(resChecklist.status).toBe(200);
    const conChecklist = (await resChecklist.json()) as LicenciaDetalle;
    expect(conChecklist.checklist[0]?.completado).toBe(true);

    const resEstado = await fetch(`${baseUrl}/licencias/${creada.id}/estado`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ estado: 'lista_para_subir' }),
    });
    expect(resEstado.status).toBe(200);
    const conEstado = (await resEstado.json()) as LicenciaDetalle;
    expect(conEstado.estado).toBe('lista_para_subir');

    const resEditar = await fetch(`${baseUrl}/licencias/${creada.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        escuela: 'E.E.S. N° 99 - Tandil (Sede Centro)',
        tipo: 'medica_propia',
        fechaInicio,
        fechaFin: fechaFinExtendida,
        observaciones: 'Se extendió un día de reposo',
      }),
    });
    expect(resEditar.status).toBe(200);
    const editada = (await resEditar.json()) as LicenciaDetalle;
    expect(editada.escuela).toBe('E.E.S. N° 99 - Tandil (Sede Centro)');
    expect(editada.checklist[0]?.completado).toBe(true);

    const resInexistente = await fetch(`${baseUrl}/licencias/no-existe`);
    expect(resInexistente.status).toBe(404);
  });

  it('devuelve 500 cuando recibe x-simular-error: true o simularError=true sin mutar SQLite', async () => {
    const resListarError = await fetch(`${baseUrl}/licencias?simularError=true`);
    expect(resListarError.status).toBe(500);

    const resDetallePrevio = await fetch(`${baseUrl}/licencias/lic-001`);
    const previo = (await resDetallePrevio.json()) as LicenciaDetalle;
    const itemId = previo.checklist[0]?.id;
    expect(itemId).toBeDefined();

    const resEstadoError = await fetch(
      `${baseUrl}/licencias/lic-001/estado`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-simular-error': 'true',
        },
        body: JSON.stringify({ estado: 'aprobada' }),
      },
    );
    expect(resEstadoError.status).toBe(500);

    const resChecklistError = await fetch(
      `${baseUrl}/licencias/lic-001/checklist/${itemId}`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-simular-error': 'true',
        },
        body: JSON.stringify({ completado: false }),
      },
    );
    expect(resChecklistError.status).toBe(500);

    const resDetalleDespues = await fetch(`${baseUrl}/licencias/lic-001`);
    const despues = (await resDetalleDespues.json()) as LicenciaDetalle;
    expect(despues.estado).toBe(previo.estado);
    expect(despues.checklist[0]?.completado).toBe(
      previo.checklist[0]?.completado,
    );
  });

  it('admite certificados optimizados mayores a 100 KB (límite 5 MB) y los retorna en el detalle', async () => {
    const cargaBase64 = 'A'.repeat(300_000);
    const dataUrl = `data:image/jpeg;base64,${cargaBase64}`;

    const resPut = await fetch(`${baseUrl}/licencias/lic-001/certificado`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nombreOriginal: 'foto_celular.jpg',
        nombreOptimizado: 'certificado_abc.jpg',
        pesoOriginalBytes: 3_200_000,
        pesoOptimizadoBytes: 225_000,
        mimeType: 'image/jpeg',
        dataUrl,
      }),
    });

    expect(resPut.status).toBe(200);
    const actualizada = (await resPut.json()) as LicenciaDetalle;
    expect(actualizada.certificado?.nombreOptimizado).toBe(
      'certificado_abc.jpg',
    );
    expect(actualizada.certificado?.dataUrl).toBe(dataUrl);
  });
});
