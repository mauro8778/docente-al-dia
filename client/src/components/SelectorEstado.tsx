import { useState } from 'react';
import {
  ESTADOS_LICENCIA,
  obtenerEtiquetaEstado,
  type EstadoLicencia,
  type LicenciaDetalle,
} from '@docente-al-dia/shared';
import { cambiarEstado } from '../api/licencias.api';

interface PropsSelectorEstado {
  readonly licenciaId: string;
  readonly estadoActual: EstadoLicencia;
  readonly simularError: boolean;
  readonly onEstadoConfirmado?: (licencia: LicenciaDetalle) => void;
}

function esEstadoValido(valor: string): valor is EstadoLicencia {
  return ESTADOS_LICENCIA.some((estado) => estado === valor);
}

export function SelectorEstado({
  licenciaId,
  estadoActual,
  simularError,
  onEstadoConfirmado,
}: PropsSelectorEstado): JSX.Element {
  const [estadoSeleccionado, setEstadoSeleccionado] =
    useState<EstadoLicencia>(estadoActual);
  const [avisoError, setAvisoError] = useState<string | null>(null);

  async function manejarCambioEstado(nuevoValor: string): Promise<void> {
    if (!esEstadoValido(nuevoValor)) {
      return;
    }

    const valorAnterior = estadoSeleccionado;
    setAvisoError(null);
    setEstadoSeleccionado(nuevoValor);

    try {
      const actualizada = await cambiarEstado(licenciaId, nuevoValor, {
        simularError,
      });
      onEstadoConfirmado?.(actualizada);
    } catch {
      setEstadoSeleccionado(valorAnterior);
      setAvisoError(
        'No pudimos cambiar el estado en el servidor. Volvimos al estado anterior.',
      );
    }
  }

  return (
    <section className="tarjeta-detalle" aria-labelledby="estado-tramite-heading">
      <h3 id="estado-tramite-heading">Estado del trámite en ABC</h3>
      <div className="fila-estado">
        <div className="campo campo--inline">
          <label htmlFor="selector-estado">Estado actual</label>
          <select
            id="selector-estado"
            value={estadoSeleccionado}
            onChange={(evento) => void manejarCambioEstado(evento.target.value)}
          >
            {ESTADOS_LICENCIA.map((estadoItem) => (
              <option key={estadoItem} value={estadoItem}>
                {obtenerEtiquetaEstado(estadoItem)}
              </option>
            ))}
          </select>
        </div>
        <span
          className={`badge-estado badge-estado--${estadoSeleccionado}`}
          aria-live="polite"
        >
          {obtenerEtiquetaEstado(estadoSeleccionado)}
        </span>
      </div>

      {avisoError ? (
        <p role="alert" className="texto-error aviso-alerta">
          {avisoError}
        </p>
      ) : null}
    </section>
  );
}
