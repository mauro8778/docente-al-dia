import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
  REGLAS_POR_TIPO_LICENCIA,
  calcularDiasCorridos,
  obtenerEtiquetaEstado,
  obtenerEtiquetaTipo,
  type LicenciaDetalle,
} from '@docente-al-dia/shared';
import { obtenerLicencia } from '../api/licencias.api';
import { AsistenteCargaAbc } from '../components/AsistenteCargaAbc';
import { BadgePlazo } from '../components/BadgePlazo';
import { CertificadoUploader } from '../components/CertificadoUploader';
import { ChecklistLicencia } from '../components/ChecklistLicencia';
import { Cargando, ErrorConReintento } from '../components/EstadosVista';
import { HistorialLicencia } from '../components/HistorialLicencia';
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
  const diasCorridos = calcularDiasCorridos(
    licencia.fechaInicio,
    licencia.fechaFin,
  );
  const checklistCompletados = licencia.checklist.filter(
    (item) => item.completado,
  ).length;
  const checklistTotal = licencia.checklist.length;
  const paso1Listo =
    checklistCompletados === checklistTotal &&
    (!regla.requiereCertificado || licencia.certificado !== null);
  const paso2Listo =
    licencia.comprobanteAbc !== null || licencia.numeroTramiteAbc !== null;
  const paso3Listo =
    licencia.estado === 'aprobada' || licencia.estado === 'cargada_en_abc';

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
          <Link
            to={`/licencias/${licencia.id}/editar`}
            className="btn-secundario"
          >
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
            <span className="etiqueta-dato">Estado actual</span>
            <p className="valor-dato">
              <span className={`badge-estado badge-estado--${licencia.estado}`}>
                {obtenerEtiquetaEstado(licencia.estado)}
              </span>
            </p>
          </div>
          <div>
            <span className="etiqueta-dato">Período</span>
            <p className="valor-dato">
              {licencia.fechaInicio} al {licencia.fechaFin} ({diasCorridos}{' '}
              {diasCorridos === 1 ? 'día' : 'días'})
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
          <div>
            <span className="etiqueta-dato">N° de trámite ABC</span>
            <p className="valor-dato">
              {licencia.numeroTramiteAbc ?? 'Sin registrar'}
            </p>
          </div>
        </div>

        {licencia.motivoEstado ? (
          <div className="bloque-alerta-motivo" role="note">
            <span className="etiqueta-dato">Motivo informado por ABC</span>
            <p className="valor-dato texto-error">{licencia.motivoEstado}</p>
          </div>
        ) : null}

        {licencia.observaciones.length > 0 ? (
          <div className="bloque-observaciones">
            <span className="etiqueta-dato">Observaciones</span>
            <p className="valor-dato">{licencia.observaciones}</p>
          </div>
        ) : null}
      </section>

      <nav className="pasos-tramite" aria-label="Etapas del trámite">
        <a
          href="#paso-preparar"
          className={`paso-chip ${paso1Listo ? 'paso-chip--listo' : ''}`}
        >
          <span className="paso-numero">1</span>
          <span>
            <strong>Preparar</strong>
            <small>
              Requisitos {checklistCompletados}/{checklistTotal} ·{' '}
              {licencia.certificado
                ? 'Certificado listo'
                : regla.requiereCertificado
                  ? 'Falta certificado'
                  : 'Sin adjunto'}
            </small>
          </span>
        </a>
        <a
          href="#paso-cargar-abc"
          className={`paso-chip ${paso2Listo ? 'paso-chip--listo' : ''}`}
        >
          <span className="paso-numero">2</span>
          <span>
            <strong>Cargar en ABC</strong>
            <small>
              {paso2Listo ? 'Trámite o constancia guardada' : 'Pendiente de carga'}
            </small>
          </span>
        </a>
        <a
          href="#paso-seguimiento"
          className={`paso-chip ${paso3Listo ? 'paso-chip--listo' : ''}`}
        >
          <span className="paso-numero">3</span>
          <span>
            <strong>Seguimiento</strong>
            <small>{obtenerEtiquetaEstado(licencia.estado)}</small>
          </span>
        </a>
      </nav>

      <section
        id="paso-preparar"
        className="seccion-paso"
        aria-labelledby="paso-1-heading"
      >
        <div className="encabezado-paso">
          <span className="paso-badge">Paso 1</span>
          <div>
            <h3 id="paso-1-heading">
              Preparar requisitos y certificado médico
            </h3>
            <p className="subtitulo-seccion">
              Dejá todo listo antes de entrar al portal ABC: verificá cada
              requisito y optimizá el archivo que vas a subir.
            </p>
          </div>
        </div>

        <div className="grilla-paso-dos-columnas">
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
        </div>
      </section>

      <section
        id="paso-cargar-abc"
        className="seccion-paso"
        aria-labelledby="paso-2-heading"
      >
        <div className="encabezado-paso">
          <span className="paso-badge">Paso 2</span>
          <div>
            <h3 id="paso-2-heading">Cargar en ABC y guardar tu constancia</h3>
            <p className="subtitulo-seccion">
              Copiá el resumen listo para pegar en el portal oficial y, al
              terminar, guardá tu N° de trámite y comprobante de envío.
            </p>
          </div>
        </div>

        <AsistenteCargaAbc
          key={`${licencia.id}-asistente-${licencia.numeroTramiteAbc ?? ''}-${licencia.comprobanteAbc?.optimizadoEn ?? ''}`}
          licencia={licencia}
          onLicenciaActualizada={(actualizada) =>
            setEstado({ tipo: 'exito', datos: actualizada })
          }
        />
      </section>

      <section
        id="paso-seguimiento"
        className="seccion-paso"
        aria-labelledby="paso-3-heading"
      >
        <div className="encabezado-paso">
          <span className="paso-badge">Paso 3</span>
          <div>
            <h3 id="paso-3-heading">Seguimiento e historial del trámite</h3>
            <p className="subtitulo-seccion">
              Actualizá el estado cuando ABC responda y conservá el registro de
              todo lo que pasó con la licencia.
            </p>
          </div>
        </div>

        <div className="grilla-paso-seguimiento">
          <SelectorEstado
            key={`${licencia.id}-${licencia.estado}-${licencia.numeroTramiteAbc ?? ''}-${licencia.motivoEstado ?? ''}`}
            licenciaId={licencia.id}
            estadoActual={licencia.estado}
            numeroTramiteInicial={licencia.numeroTramiteAbc}
            motivoEstadoInicial={licencia.motivoEstado}
            simularError={simularError}
            onEstadoConfirmado={(actualizada) =>
              setEstado({ tipo: 'exito', datos: actualizada })
            }
          />

          <HistorialLicencia eventos={licencia.historial} />
        </div>
      </section>

      <aside className="panel-simulacion panel-simulacion--pie">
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
          Modo de prueba técnica: activalo para comprobar la reversión optimista
          y el aviso de error al marcar el checklist o cambiar el estado.
        </span>
      </aside>
    </section>
  );
}
