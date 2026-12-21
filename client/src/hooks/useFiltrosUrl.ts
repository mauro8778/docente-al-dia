import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  filtrosLicenciasSchema,
  type FiltrosLicencias,
} from '@docente-al-dia/shared';

function serializarFiltrosSinDefecto(
  filtros: FiltrosLicencias,
): Record<string, string> {
  const params: Record<string, string> = {};

  if (filtros.estado !== 'todos') {
    params.estado = filtros.estado;
  }
  if (filtros.q.trim().length > 0) {
    params.q = filtros.q.trim();
  }
  if (filtros.page !== 1) {
    params.page = String(filtros.page);
  }
  if (filtros.pageSize !== 5) {
    params.pageSize = String(filtros.pageSize);
  }

  return params;
}

export interface ResultadoFiltrosUrl {
  readonly filtros: FiltrosLicencias;
  readonly simularError: boolean;
  readonly actualizarFiltros: (
    cambios: Partial<FiltrosLicencias>,
    opciones?: { readonly reemplazar?: boolean },
  ) => void;
  readonly limpiarFiltros: () => void;
}

export function useFiltrosUrl(): ResultadoFiltrosUrl {
  const [searchParams, setSearchParams] = useSearchParams();

  const filtros = useMemo(
    () => filtrosLicenciasSchema.parse(Object.fromEntries(searchParams)),
    [searchParams],
  );

  const simularError = searchParams.get('simularError') === 'true';

  const actualizarFiltros = useCallback(
    (
      cambios: Partial<FiltrosLicencias>,
      opciones?: { readonly reemplazar?: boolean },
    ) => {
      const siguiente: FiltrosLicencias = {
        ...filtros,
        ...cambios,
        page: cambios.page !== undefined ? cambios.page : 1,
      };
      const params = serializarFiltrosSinDefecto(siguiente);
      if (simularError) {
        params.simularError = 'true';
      }
      setSearchParams(params, { replace: opciones?.reemplazar ?? false });
    },
    [filtros, setSearchParams, simularError],
  );

  const limpiarFiltros = useCallback(() => {
    setSearchParams({}, { replace: false });
  }, [setSearchParams]);

  return {
    filtros,
    simularError,
    actualizarFiltros,
    limpiarFiltros,
  };
}
