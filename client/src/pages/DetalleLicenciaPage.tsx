import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
  REGLAS_POR_TIPO_LICENCIA,
  obtenerEtiquetaTipo,
  type LicenciaDetalle,
} from '@docente-al-dia/shared';
import { obtenerLicencia } from '../api/licencias.api';
import { BadgePlazo } from '../components/BadgePlazo';
import { CertificadoUploader } from '../components/CertificadoUploader';
import { ChecklistLicencia } from '../components/ChecklistLicencia';
import { Cargando, ErrorConReintento } from '../components/EstadosVista';
import { SelectorEstado } from '../components/SelectorEstado';
import type { EstadoCarga } from '../hooks/useLicencias';

function extraerAvisoExito(state: unknown): string | null {
  if (
    typeof state === 'object' &&
    state !== null &&
    'avisoExito' in state &&
    typeof state.avisoExito === 'string' &&
    state.avisoExito.length > 0
  ) {
    return state.avisoExito;
  }
  return null;
}

export function DetalleLicenciaPage(): JSX.Element {
  const { id } = useParams();
  const location = useLocation();
  const avisoExito = extraerAvisoExito(location.state);

  const [estado, setEstado] = useState<EstadoCarga<LicenciaDetalle>>({
    tipo: 'cargando',
  });
  const [intento, setIntento] = useState(0);
  const [simularError, setSimularError] = useState(false);

  useEffect(() => {
    if (!id) {
      setEstado({
        tipo: 'error',
        mensaje: 'No se indicó el identificador de la licencia.',
      });
      return;
    }

    const controller = new AbortController();
    setEstado({ tipo: 'cargando' });

    obtenerLicencia(id, controller.signal)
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
            : 'No pudimos cargar el detalle de la licencia.';
        setEstado({ tipo: 'error', mensaje });
      });

    return () => {
      controller.abort();
    };
  }, [id, intento]);

  useEffect(() => {
    if (estado.tipo === 'exito' && avisoExito) {
      document.getElementById('aviso-exito')?.focus();
    }
  }, [estado.tipo, avisoExito]);

  function reintentar(): void {
    setIntento((actual) => actual + 1);
  }

  if (estado.tipo === 'cargando') {
    return <Cargando mensaje="Cargando detalle de licencia..." />;
  }

  if (estado.tipo === 'error') {
    return (
      <div>
        <div className="encabezado-seccion">
          <h2>Detalle de licencia</h2>
          <Link to="/" className="btn-secundario">
            Volver al listado
          </Link>
        </div>
        <ErrorConReintento mensaje={estado.mensaje} onReintentar={reintentar} />
      </div>
    );
  }

  const licencia = estado.datos;
  const regla = REGLAS_POR_TIPO_LICENCIA[licencia.tipo];

  return (
    <section aria-labelledby="detalle-heading" className="detalle-layout">
      {avisoExito ? (
        <div
          id="aviso-exito"
          role="status"
          tabIndex={-1}
          className="aviso-exito"
        >
          {avisoExito}
        </div>
      ) : null}

      <div className="encabezado-seccion">
        <div>
          <h2 id="detalle-heading">{licencia.escuela}</h2>
          <p className="subtitulo-seccion">
            {obtenerEtiquetaTipo(licencia.tipo)} · {regla.encuadreEstatuto}
          </p>
        </div>
        <div className="acciones-detalle">
          <Link to={`/licencias/${licencia.id}/editar`} className="btn-secundario">
            Editar datos
          </Link>
          <Link to="/" className="btn-secundario">
            Volver al listado
          </Link>
        </div>
      </div>

      <section className="tarjeta-detalle resumen-licencia">
        <div className="resumen-grid">
          <div>
            <span className="etiqueta-dato">Período</span>
            <p className="valor-dato">
              {licencia.fechaInicio} al {licencia.fechaFin}
            </p>
          </div>
          <div>
            <span className="etiqueta-dato">Plazo de carga ABC</span>
            <p className="valor-dato">
              <BadgePlazo
                fechaInicio={licencia.fechaInicio}
                tipo={licencia.tipo}
                estado={licencia.estado}
              />
            </p>
          </div>
        </div>

        {licencia.observaciones.length > 0 ? (
          <div className="bloque-observaciones">
            <span className="etiqueta-dato">Observaciones</span>
            <p className="valor-dato">{licencia.observaciones}</p>
          </div>
        ) : null}
      </section>

      <div className="panel-simulacion">
        <input
          id="simular-error-500"
          type="checkbox"
          checked={simularError}
          onChange={(evento) => setSimularError(evento.target.checked)}
        />
        <label htmlFor="simular-error-500">
          Simular fallo del servidor (500)
        </label>
        <span className="celda-meta">
          Activalo para comprobar la reversión optimista al cambiar estado o
          marcar el checklist.
        </span>
      </div>

      <SelectorEstado
        key={`${licencia.id}-${licencia.estado}`}
        licenciaId={licencia.id}
        estadoActual={licencia.estado}
        simularError={simularError}
        onEstadoConfirmado={(actualizada) =>
          setEstado({ tipo: 'exito', datos: actualizada })
        }
      />

      <ChecklistLicencia
        key={licencia.id}
        licenciaId={licencia.id}
        itemsIniciales={licencia.checklist}
        simularError={simularError}
      />

      <CertificadoUploader
        key={`${licencia.id}-certificado`}
        licenciaId={licencia.id}
        requiereCertificado={regla.requiereCertificado}
        certificadoActual={licencia.certificado}
        onCertificadoGuardado={(actualizada) =>
          setEstado({ tipo: 'exito', datos: actualizada })
        }
      />
    </section>
  );
}
