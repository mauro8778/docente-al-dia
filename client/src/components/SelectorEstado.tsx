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
  readonly numeroTramiteInicial?: string | null;
  readonly motivoEstadoInicial?: string | null;
  readonly simularError: boolean;
  readonly onEstadoConfirmado?: (licencia: LicenciaDetalle) => void;
}

function esEstadoValido(valor: string): valor is EstadoLicencia {
  return ESTADOS_LICENCIA.some((estado) => estado === valor);
}

export function SelectorEstado({
  licenciaId,
  estadoActual,
  numeroTramiteInicial = null,
  motivoEstadoInicial = null,
  simularError,
  onEstadoConfirmado,
}: PropsSelectorEstado): JSX.Element {
  const [estadoSeleccionado, setEstadoSeleccionado] =
    useState<EstadoLicencia>(estadoActual);
  const [numeroTramite, setNumeroTramite] = useState(
    numeroTramiteInicial ?? '',
  );
  const [motivoEstado, setMotivoEstado] = useState(motivoEstadoInicial ?? '');
  const [guardandoSeguimiento, setGuardandoSeguimiento] = useState(false);
  const [avisoError, setAvisoError] = useState<string | null>(null);
  const [avisoExito, setAvisoExito] = useState<string | null>(null);

  const requiereMotivo =
    estadoSeleccionado === 'observada' || estadoSeleccionado === 'rechazada';

  async function guardarEstado(
    nuevoEstado: EstadoLicencia,
    valorAnterior: EstadoLicencia,
  ): Promise<void> {
    setAvisoError(null);
    setAvisoExito(null);
    setEstadoSeleccionado(nuevoEstado);

    try {
      const actualizada = await cambiarEstado(licenciaId, nuevoEstado, {
        simularError,
        numeroTramiteAbc: numeroTramite.trim(),
        motivoEstado: motivoEstado.trim(),
      });
      onEstadoConfirmado?.(actualizada);
      setAvisoExito('Estado y seguimiento actualizados.');
    } catch {
      setEstadoSeleccionado(valorAnterior);
      setAvisoError(
        'No pudimos cambiar el estado en el servidor. Volvimos al estado anterior.',
      );
    }
  }

  async function manejarCambioEstado(nuevoValor: string): Promise<void> {
    if (!esEstadoValido(nuevoValor)) {
      return;
    }
    await guardarEstado(nuevoValor, estadoSeleccionado);
  }

  async function manejarGuardarSeguimiento(): Promise<void> {
    setGuardandoSeguimiento(true);
    try {
      await guardarEstado(estadoSeleccionado, estadoSeleccionado);
    } finally {
      setGuardandoSeguimiento(false);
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

      <div className="campos-seguimiento">
        <div className="campo">
          <label htmlFor="selector-tramite-abc">N° de trámite ABC</label>
          <input
            id="selector-tramite-abc"
            type="text"
            value={numeroTramite}
            placeholder="Ej: ABC-2026-44819"
            onChange={(evento) => setNumeroTramite(evento.target.value)}
          />
        </div>

        {requiereMotivo ? (
          <div className="campo">
            <label htmlFor="selector-motivo-estado">
              Motivo de observación o rechazo
            </label>
            <input
              id="selector-motivo-estado"
              type="text"
              value={motivoEstado}
              placeholder="Ej: Sello médico ilegible o fuera de término"
              onChange={(evento) => setMotivoEstado(evento.target.value)}
            />
          </div>
        ) : null}

        <div>
          <button
            type="button"
            className="btn-secundario"
            disabled={guardandoSeguimiento}
            onClick={() => void manejarGuardarSeguimiento()}
          >
            {guardandoSeguimiento ? 'Guardando...' : 'Guardar datos de seguimiento'}
          </button>
        </div>
      </div>

      {avisoExito ? (
        <p role="status" className="aviso-estado">
          {avisoExito}
        </p>
      ) : null}

      {avisoError ? (
        <p role="alert" className="texto-error aviso-alerta">
          {avisoError}
        </p>
      ) : null}
    </section>
  );
}
