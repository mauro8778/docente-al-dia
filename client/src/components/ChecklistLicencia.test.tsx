import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ChecklistItem, LicenciaDetalle } from '@docente-al-dia/shared';
import { ChecklistLicencia } from './ChecklistLicencia';

interface PromesaDiferida<T> {
  readonly promise: Promise<T>;
  readonly resolve: (valor: T) => void;
}

function crearPromesaDiferida<T>(): PromesaDiferida<T> {
  let resolve!: (valor: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

function crearLicenciaRespuesta(items: readonly ChecklistItem[]): LicenciaDetalle {
  return {
    id: 'lic-1',
    escuela: 'E.E.S. N° 14 - La Plata',
    tipo: 'medica_propia',
    fechaInicio: '2026-12-21',
    fechaFin: '2026-12-23',
    estado: 'en_preparacion',
    observaciones: '',
    numeroTramiteAbc: null,
    motivoEstado: null,
    fechaCargaAbc: null,
    checklist: [...items],
    certificado: null,
    comprobanteAbc: null,
    historial: [],
    creadaEn: '2026-12-21T08:00:00.000Z',
    actualizadaEn: '2026-12-21T08:00:00.000Z',
  };
}

const ITEMS_BASE: readonly ChecklistItem[] = [
  {
    id: 'item-1',
    etiqueta: 'Certificado con firma, sello y matrícula legible',
    completado: false,
  },
  {
    id: 'item-2',
    etiqueta: 'Archivo optimizado menor a 2 MB',
    completado: false,
  },
];

afterEach(() => {
  vi.restoreAllMocks();
});

describe('ChecklistLicencia', () => {
  it('aplica actualización optimista inmediata y revierte solo el ítem fallido con aviso ante 500', async () => {
    const user = userEvent.setup();
    const diferidaItem1 = crearPromesaDiferida<Response>();
    const diferidaItem2 = crearPromesaDiferida<Response>();

    const fetchMock = vi.fn(
      (input: RequestInfo | URL, _init?: RequestInit): Promise<Response> => {
        const url = String(input);
        if (url.includes('item-1')) {
          return diferidaItem1.promise;
        }
        return diferidaItem2.promise;
      },
    );
    vi.stubGlobal('fetch', fetchMock);

    render(
      <ChecklistLicencia
        licenciaId="lic-1"
        itemsIniciales={ITEMS_BASE}
        simularError={true}
      />,
    );

    const check1 = screen.getByLabelText(
      'Certificado con firma, sello y matrícula legible',
    );
    const check2 = screen.getByLabelText('Archivo optimizado menor a 2 MB');

    expect(check1).not.toBeChecked();
    expect(check2).not.toBeChecked();

    await user.click(check1);
    await user.click(check2);

    // Ambos se reflejan optimistas al instante antes de que responda el servidor
    expect(check1).toBeChecked();
    expect(check2).toBeChecked();

    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [, initPrimera] = fetchMock.mock.calls[0] ?? [];
    expect(initPrimera?.headers).toEqual({
      'Content-Type': 'application/json',
      'x-simular-error': 'true',
    });

    // Falla solo el ítem 1 con 500; el ítem 2 responde 200 OK
    await act(async () => {
      diferidaItem1.resolve(
        new Response(
          JSON.stringify({
            message: 'Fallo simulado del servidor para prueba de reversión optimista',
          }),
          {
            status: 500,
            headers: { 'Content-Type': 'application/json' },
          },
        ),
      );
      diferidaItem2.resolve(
        new Response(
          JSON.stringify(
            crearLicenciaRespuesta([
              ITEMS_BASE[0]!,
              { ...ITEMS_BASE[1]!, completado: true },
            ]),
          ),
          {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          },
        ),
      );
    });

    await waitFor(() => {
      expect(check1).not.toBeChecked();
    });
    expect(check2).toBeChecked();

    const alerta = screen.getByRole('alert');
    expect(alerta).toHaveTextContent(
      'No pudimos guardar el cambio en el requisito. Volvimos al estado anterior.',
    );
  });
});
