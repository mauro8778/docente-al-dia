import { useEffect, useState } from 'react';
import type {
  FiltrosLicencias,
  RespuestaPaginadaLicencias,
} from '@docente-al-dia/shared';
import { listarLicencias } from '../api/licencias.api';

export type EstadoCarga<T> =
  | { readonly tipo: 'cargando' }
  | { readonly tipo: 'error'; readonly mensaje: string }
  | { readonly tipo: 'exito'; readonly datos: T };

export interface ResultadoUseLicencias {
  readonly estado: EstadoCarga<RespuestaPaginadaLicencias>;
  readonly reintentar: () => void;
}

export function useLicencias(
  filtros: FiltrosLicencias,
  opciones?: { readonly simularError?: boolean },
): ResultadoUseLicencias {
  const [estado, setEstado] = useState<EstadoCarga<RespuestaPaginadaLicencias>>({
    tipo: 'cargando',
  });
  const [intento, setIntento] = useState(0);

  const simularError = Boolean(opciones?.simularError);

  useEffect(() => {
    const controller = new AbortController();
    setEstado({ tipo: 'cargando' });

    const consulta: FiltrosLicencias = {
      estado: filtros.estado,
      q: filtros.q,
      page: filtros.page,
      pageSize: filtros.pageSize,
    };

    listarLicencias(consulta, controller.signal, { simularError })
      .then((datos) => {
        if (!controller.signal.aborted) {
          setEstado({ tipo: 'exito', datos });
        }
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) {
          return;
        }
        const mensaje =
          error instanceof Error
            ? error.message
            : 'No pudimos cargar tus licencias. Volvé a intentar.';
        setEstado({ tipo: 'error', mensaje });
      });

    return () => {
      controller.abort();
    };
  }, [
    filtros.estado,
    filtros.q,
    filtros.page,
    filtros.pageSize,
    simularError,
    intento,
  ]);

  function reintentar(): void {
    setIntento((actual) => actual + 1);
  }

  return { estado, reintentar };
}
