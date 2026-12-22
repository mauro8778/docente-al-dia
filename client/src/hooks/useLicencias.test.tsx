import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type {
  FiltrosLicencias,
  Licencia,
  RespuestaPaginadaLicencias,
} from '@docente-al-dia/shared';
import { useLicencias } from './useLicencias';

interface PromesaDiferida<T> {
  readonly promise: Promise<T>;
  readonly resolve: (valor: T) => void;
  readonly reject: (motivo: unknown) => void;
}

function crearPromesaDiferida<T>(): PromesaDiferida<T> {
  let resolve!: (valor: T) => void;
  let reject!: (motivo: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function crearLicenciaPrueba(id: string, escuela: string): Licencia {
  return {
    id,
    escuela,
    tipo: 'medica_propia',
    fechaInicio: '2026-12-20',
    fechaFin: '2026-12-22',
    estado: 'en_preparacion',
    observaciones: '',
    numeroTramiteAbc: null,
    motivoEstado: null,
    fechaCargaAbc: null,
    checklist: [],
    certificado: null,
    comprobanteAbc: null,
    creadaEn: '2026-12-20T09:00:00.000Z',
    actualizadaEn: '2026-12-20T09:00:00.000Z',
  };
}

function crearRespuestaJson(datos: RespuestaPaginadaLicencias): Response {
  return new Response(JSON.stringify(datos), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

function ListadoPrueba({
  filtros,
}: {
  readonly filtros: FiltrosLicencias;
}): JSX.Element {
  const { estado, reintentar } = useLicencias(filtros);

  if (estado.tipo === 'cargando') {
    return <p role="status">Cargando licencias...</p>;
  }

  if (estado.tipo === 'error') {
    return (
      <div role="alert">
        <p>{estado.mensaje}</p>
        <button type="button" onClick={reintentar}>
          Reintentar
        </button>
      </div>
    );
  }

  return (
    <ul>
      {estado.datos.items.map((item) => (
        <li key={item.id}>{item.escuela}</li>
      ))}
    </ul>
  );
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('useLicencias', () => {
  it('descarta respuestas obsoletas cuando llegan en desorden y conserva la última consulta', async () => {
    const diferidaSal = crearPromesaDiferida<Response>();
    const diferidaSalud = crearPromesaDiferida<Response>();
    const signals: AbortSignal[] = [];

    const fetchMock = vi.fn(
      (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
        const url = String(input);
        if (init?.signal) {
          signals.push(init.signal);
        }
        if (url.includes('q=salud')) {
          return diferidaSalud.promise;
        }
        return diferidaSal.promise;
      },
    );

    vi.stubGlobal('fetch', fetchMock);

    const filtrosIniciales: FiltrosLicencias = {
      estado: 'todos',
      q: 'sal',
      page: 1,
      pageSize: 5,
    };

    const { rerender } = render(<ListadoPrueba filtros={filtrosIniciales} />);

    expect(screen.getByRole('status')).toHaveTextContent('Cargando licencias...');
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const filtrosRecientes: FiltrosLicencias = {
      estado: 'todos',
      q: 'salud',
      page: 1,
      pageSize: 5,
    };

    rerender(<ListadoPrueba filtros={filtrosRecientes} />);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(signals[0]?.aborted).toBe(true);
    expect(signals[1]?.aborted).toBe(false);

    // Resolvemos primero la búsqueda más reciente ("salud")
    await act(async () => {
      diferidaSalud.resolve(
        crearRespuestaJson({
          items: [crearLicenciaPrueba('lic-2', 'E.E.S. N° 10 - Salud Laboral')],
          total: 1,
          page: 1,
          pageSize: 5,
          totalPages: 1,
        }),
      );
    });

    await waitFor(() => {
      expect(
        screen.getByText('E.E.S. N° 10 - Salud Laboral'),
      ).toBeInTheDocument();
    });

    // Luego llega tarde la búsqueda vieja ("sal"): debe ser descartada
    await act(async () => {
      diferidaSal.resolve(
        crearRespuestaJson({
          items: [crearLicenciaPrueba('lic-1', 'E.P. N° 3 - Salliqueló (vieja)')],
          total: 1,
          page: 1,
          pageSize: 5,
          totalPages: 1,
        }),
      );
    });

    expect(
      screen.getByText('E.E.S. N° 10 - Salud Laboral'),
    ).toBeInTheDocument();
    expect(
      screen.queryByText('E.P. N° 3 - Salliqueló (vieja)'),
    ).not.toBeInTheDocument();
  });

  it('muestra el estado de error y permite reintentar hasta cargar los datos', async () => {
    const user = userEvent.setup();

    const fetchMock = vi
      .fn<() => Promise<Response>>()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ message: 'Fallo temporal del servidor' }),
          {
            status: 500,
            headers: { 'Content-Type': 'application/json' },
          },
        ),
      )
      .mockResolvedValueOnce(
        crearRespuestaJson({
          items: [crearLicenciaPrueba('lic-9', 'E.P. N° 22 - Recuperada')],
          total: 1,
          page: 1,
          pageSize: 5,
          totalPages: 1,
        }),
      );

    vi.stubGlobal('fetch', fetchMock);

    render(
      <ListadoPrueba
        filtros={{ estado: 'todos', q: '', page: 1, pageSize: 5 }}
      />,
    );

    const alerta = await screen.findByRole('alert');
    expect(alerta).toHaveTextContent('Fallo temporal del servidor');

    await user.click(screen.getByRole('button', { name: 'Reintentar' }));

    await waitFor(() => {
      expect(screen.getByText('E.P. N° 22 - Recuperada')).toBeInTheDocument();
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
