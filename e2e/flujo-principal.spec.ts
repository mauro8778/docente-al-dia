import * as fs from 'node:fs';
import * as path from 'node:path';
import * as zlib from 'node:zlib';
import { expect, test } from '@playwright/test';

const CAPTURAS_DIR = path.resolve(process.cwd(), 'docs', 'capturas');

function calcularCrc32(buffer: Buffer): number {
  let crc = 0xffffffff;
  for (let i = 0; i < buffer.length; i += 1) {
    crc ^= buffer[i] ?? 0;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc & 1) !== 0 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function crearChunkPng(tipo: string, datos: Buffer): Buffer {
  const longitud = Buffer.alloc(4);
  longitud.writeUInt32BE(datos.length, 0);
  const nombre = Buffer.from(tipo, 'ascii');
  const cuerpo = Buffer.concat([nombre, datos]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(calcularCrc32(cuerpo), 0);
  return Buffer.concat([longitud, cuerpo, crc]);
}

function generarPngCertificadoDemo(ancho = 640, alto = 400): Buffer {
  const firma = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(ancho, 0);
  ihdr.writeUInt32BE(alto, 4);
  ihdr[8] = 8; // profundidad 8 bits
  ihdr[9] = 2; // RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const bytesPorFila = 1 + ancho * 3;
  const crudo = Buffer.alloc(bytesPorFila * alto);

  for (let y = 0; y < alto; y += 1) {
    const inicioFila = y * bytesPorFila;
    crudo[inicioFila] = 0;
    for (let x = 0; x < ancho; x += 1) {
      const offset = inicioFila + 1 + x * 3;
      const esBorde = x < 14 || x >= ancho - 14 || y < 14 || y >= alto - 14;
      const esEncabezado = y >= 32 && y <= 76 && x >= 44 && x <= ancho - 44;
      const esLineaTexto =
        x >= 52 &&
        x <= ancho - 88 &&
        ((y >= 126 && y <= 142) ||
          (y >= 174 && y <= 190) ||
          (y >= 222 && y <= 238));
      const esSello =
        (x - (ancho - 120)) ** 2 + (y - (alto - 90)) ** 2 <= 40 ** 2;

      if (esBorde || esEncabezado) {
        crudo[offset] = 30;
        crudo[offset + 1] = 64;
        crudo[offset + 2] = 175;
      } else if (esSello) {
        crudo[offset] = 21;
        crudo[offset + 1] = 128;
        crudo[offset + 2] = 61;
      } else if (esLineaTexto) {
        crudo[offset] = 51;
        crudo[offset + 1] = 65;
        crudo[offset + 2] = 85;
      } else {
        crudo[offset] = 248;
        crudo[offset + 1] = 250;
        crudo[offset + 2] = 252;
      }
    }
  }

  const comprimido = zlib.deflateSync(crudo, { level: 0 });
  return Buffer.concat([
    firma,
    crearChunkPng('IHDR', ihdr),
    crearChunkPng('IDAT', comprimido),
    crearChunkPng('IEND', Buffer.alloc(0)),
  ]);
}

function desplazarFechaIso(dias: number): string {
  const hoy = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Argentina/Buenos_Aires',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
  const fecha = new Date(`${hoy}T12:00:00.000Z`);
  fecha.setUTCDate(fecha.getUTCDate() + dias);
  return fecha.toISOString().slice(0, 10);
}

test.describe('Flujo principal de DocenteAlDía', () => {
  test('crea una licencia, gestiona checklist y certificado, prueba reversión optimista ante 500 y filtra en URL', async ({
    page,
  }) => {
    fs.mkdirSync(CAPTURAS_DIR, { recursive: true });

    await page.goto('/');
    await expect(
      page.getByRole('heading', { name: 'Mis licencias docentes' }),
    ).toBeVisible();
    await expect(page.getByRole('table')).toBeVisible();
    await expect(page.getByRole('row').nth(1)).toBeVisible();

    await page.screenshot({
      path: path.join(CAPTURAS_DIR, '01-listado-principal.png'),
      fullPage: true,
    });

    await page.getByRole('link', { name: 'Nueva licencia' }).click();
    await expect(
      page.getByRole('heading', { name: 'Nueva licencia' }),
    ).toBeVisible();

    await page
      .getByLabel('Escuela / Establecimiento')
      .fill('E.E.S. N° 99 - Tandil');
    await page.getByLabel('Tipo de licencia').selectOption('medica_propia');
    await page.getByLabel('Fecha de inicio').fill(desplazarFechaIso(0));
    await page.getByLabel('Fecha de fin').fill(desplazarFechaIso(2));
    await page
      .getByLabel('Observaciones (opcional)')
      .fill('Reposo clínico registrado desde prueba E2E.');

    await page.screenshot({
      path: path.join(CAPTURAS_DIR, '02-formulario-nueva-licencia.png'),
      fullPage: true,
    });

    await page.getByRole('button', { name: 'Guardar licencia' }).click();

    await expect(
      page.getByRole('heading', { name: 'E.E.S. N° 99 - Tandil' }),
    ).toBeVisible();
    await expect(page.getByRole('status')).toContainText(
      'Licencia creada correctamente',
    );

    const primerCheck = page.getByLabel(
      'Certificado con firma, sello y matrícula legible del profesional',
    );
    await primerCheck.check();
    await expect(primerCheck).toBeChecked();

    let analisisPermitido = false;
    await page.route('**/api/licencias/analizar-certificado', async (route) => {
      if (!analisisPermitido) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            esDocumentoValido: false,
            motivoRechazo:
              'La imagen parece ser un flyer promocional, no un certificado médico válido para ABC.',
            tieneFirmaOSello: null,
            tipo: null,
            escuela: null,
            fechaInicio: null,
            fechaFin: null,
            observaciones: null,
            resumen: 'Documento rechazado por no ser certificado médico.',
            confianza: 'alta',
          }),
        });
        return;
      }

      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          esDocumentoValido: true,
          motivoRechazo: null,
          tieneFirmaOSello: true,
          tipo: 'medica_propia',
          escuela: 'E.E.S. N° 99 - Tandil',
          fechaInicio: desplazarFechaIso(0),
          fechaFin: desplazarFechaIso(2),
          observaciones: 'Certificado médico con firma y sello visibles.',
          resumen: 'Certificado médico válido detectado.',
          confianza: 'alta',
        }),
      });
    });

    await page.getByLabel('Seleccionar foto o certificado').setInputFiles({
      name: 'flyer-cualquiera.png',
      mimeType: 'image/png',
      buffer: generarPngCertificadoDemo(),
    });
    await expect(
      page.getByRole('alertdialog', { name: /Imagen inválida/ }),
    ).toBeVisible();
    await expect(page.getByRole('alertdialog')).toContainText(
      'no un certificado médico válido para ABC',
    );
    await page.getByRole('button', { name: 'Entendido' }).click();
    await expect(page.getByRole('alertdialog')).not.toBeVisible();
    await expect(
      page.getByRole('link', { name: 'Descargar certificado listo para ABC' }),
    ).not.toBeVisible();

    analisisPermitido = true;
    await page.getByLabel('Seleccionar foto o certificado').setInputFiles({
      name: 'certificado-medico.png',
      mimeType: 'image/png',
      buffer: generarPngCertificadoDemo(),
    });

    await expect(
      page.getByRole('link', { name: 'Descargar certificado listo para ABC' }),
    ).toBeVisible();

    await expect(
      page.getByRole('button', { name: 'Copiar datos para ABC' }),
    ).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'Abrir portal ABC' }),
    ).toBeVisible();

    await page
      .getByLabel('N° de trámite / comprobante ABC (opcional)')
      .fill('ABC-2026-99001');
    await page
      .getByLabel('Subir constancia o captura de envío en ABC')
      .setInputFiles({
        name: 'constancia-abc.png',
        mimeType: 'image/png',
        buffer: generarPngCertificadoDemo(480, 300),
      });

    await expect(
      page.getByRole('link', { name: 'Descargar constancia ABC' }),
    ).toBeVisible();
    await expect(
      page.getByText('Comprobante de carga en portal ABC guardado'),
    ).toBeVisible();

    await page.screenshot({
      path: path.join(CAPTURAS_DIR, '03-detalle-checklist-y-certificado.png'),
      fullPage: true,
    });

    const casillaSimularError = page.getByLabel(
      'Simular fallo del servidor (500)',
    );
    await casillaSimularError.check();
    await expect(casillaSimularError).toBeChecked();

    const segundoCheck = page.getByLabel(
      'Diagnóstico o código CIE-10 y cantidad de días de reposo indicados',
    );
    await expect(segundoCheck).not.toBeChecked();
    await segundoCheck.check();

    await expect(page.getByRole('alert')).toContainText(
      'No pudimos guardar el cambio en el requisito. Volvimos al estado anterior.',
    );
    await expect(segundoCheck).not.toBeChecked();

    await page.screenshot({
      path: path.join(CAPTURAS_DIR, '04-reversion-optimista-aviso.png'),
      fullPage: true,
    });

    await page.getByRole('link', { name: 'Volver al listado' }).click();
    await expect(
      page.getByRole('heading', { name: 'Mis licencias docentes' }),
    ).toBeVisible();

    await page.getByLabel('Estado').selectOption('cargada_en_abc');
    await expect(page).toHaveURL(/estado=cargada_en_abc/);

    await page.getByLabel('Buscar licencia').fill('E.E.S. N° 99');
    await expect(page).toHaveURL(/q=E\.E\.S\.\+N%C2%B0\+99|q=E\.E\.S\.\+N/);

    const filaCreada = page
      .getByRole('row', { name: /E\.E\.S\. N° 99 - Tandil/ })
      .first();
    await expect(filaCreada).toBeVisible();
    await expect(filaCreada).toContainText('Checklist: 1/4');
    await expect(filaCreada).toContainText('Certificado listo');
    await expect(filaCreada).toContainText('ABC-2026-99001');
    await expect(filaCreada).toContainText('Constancia ABC guardada');
  });
});
