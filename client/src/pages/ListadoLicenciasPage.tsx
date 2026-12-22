import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ESTADOS_LICENCIA,
  REGLAS_POR_TIPO_LICENCIA,
  obtenerEtiquetaEstado,
  obtenerEtiquetaTipo,
  type EstadoLicencia,
  type FiltroEstadoLicencia,
} from '@docente-al-dia/shared';
import { BadgePlazo } from '../components/BadgePlazo';
import {
  Cargando,
  ErrorConReintento,
  EstadoVacio,
} from '../components/EstadosVista';
import { useFiltrosUrl } from '../hooks/useFiltrosUrl';
import { useLicencias } from '../hooks/useLicencias';

function esFiltroEstadoValido(valor: string): valor is FiltroEstadoLicencia {
  if (valor === 'todos') {
    return true;
  }
  return ESTADOS_LICENCIA.some((estado) => estado === valor);
}

function claseBadgeEstado(estado: EstadoLicencia): string {
  return `badge-estado badge-estado--${estado}`;
}

export function ListadoLicenciasPage(): JSX.Element {
  const { filtros, simularError, actualizarFiltros, limpiarFiltros } =
    useFiltrosUrl();
  const { estado, reintentar } = useLicencias(filtros, { simularError });
  const [busquedaInput, setBusquedaInput] = useState(filtros.q);

  useEffect(() => {
    setBusquedaInput(filtros.q);
  }, [filtros.q]);

  useEffect(() => {
    const normalizado = busquedaInput.trim();
    if (normalizado === filtros.q) {
      return;
    }

    const timer = setTimeout(() => {
      actualizarFiltros({ q: normalizado }, { reemplazar: true });
    }, 300);

    return () => {
      clearTimeout(timer);
    };
  }, [busquedaInput, filtros.q, actualizarFiltros]);

  const hayFiltrosActivos =
    filtros.estado !== 'todos' || filtros.q.length > 0 || filtros.page > 1;

  return (
    <section aria-labelledby="listado-heading">
      <div className="encabezado-seccion">
        <div>
          <h2 id="listado-heading">Mis licencias docentes</h2>
          <p className="subtitulo-seccion">
            Seguimiento de requisitos, plazos de carga y certificados para el
            portal ABC.
          </p>
        </div>
        <Link to="/licencias/nueva" className="btn-primario">
          Nueva licencia
        </Link>
      </div>

      <form
        className="barra-filtros"
        role="search"
        onSubmit={(evento) => {
          evento.preventDefault();
          actualizarFiltros({ q: busquedaInput.trim() }, { reemplazar: true });
        }}
      >
        <div className="filtro-campo filtro-campo--busqueda">
          <label htmlFor="filtro-busqueda">Buscar licencia</label>
          <input
            id="filtro-busqueda"
            type="search"
            value={busquedaInput}
            placeholder="Escuela, observaciones o tipo..."
            onChange={(evento) => setBusquedaInput(evento.target.value)}
          />
        </div>

        <div className="filtro-campo">
          <label htmlFor="filtro-estado">Estado</label>
          <select
            id="filtro-estado"
            value={filtros.estado}
            onChange={(evento) => {
              const valor = evento.target.value;
              if (esFiltroEstadoValido(valor)) {
                actualizarFiltros({ estado: valor });
              }
            }}
          >
            <option value="todos">Todos los estados</option>
            {ESTADOS_LICENCIA.map((estadoItem) => (
              <option key={estadoItem} value={estadoItem}>
                {obtenerEtiquetaEstado(estadoItem)}
              </option>
            ))}
          </select>
        </div>

        {hayFiltrosActivos ? (
          <div className="filtro-acciones">
            <button
              type="button"
              className="btn-secundario"
              onClick={limpiarFiltros}
            >
              Limpiar filtros
            </button>
          </div>
        ) : null}
      </form>

      {estado.tipo === 'cargando' ? (
        <Cargando mensaje="Cargando licencias..." />
      ) : null}

      {estado.tipo === 'error' ? (
        <ErrorConReintento mensaje={estado.mensaje} onReintentar={reintentar} />
      ) : null}

      {estado.tipo === 'exito' && estado.datos.items.length === 0 ? (
        <EstadoVacio
          hayFiltrosActivos={hayFiltrosActivos}
          onLimpiarFiltros={limpiarFiltros}
        />
      ) : null}

      {estado.tipo === 'exito' && estado.datos.items.length > 0 ? (
        <>
          <div className="tabla-contenedor">
            <table className="tabla-licencias">
              <thead>
                <tr>
                  <th>Escuela y requisitos</th>
                  <th>Tipo y encuadre</th>
                  <th>Período</th>
                  <th>Plazo ABC</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {estado.datos.items.map((licencia) => {
                  const completados = licencia.checklist.filter(
                    (item) => item.completado,
                  ).length;
                  const totalChecklist = licencia.checklist.length;
                  const regla = REGLAS_POR_TIPO_LICENCIA[licencia.tipo];

                  return (
                    <tr key={licencia.id}>
                      <td>
                        <div className="celda-escuela">{licencia.escuela}</div>
                        <div className="celda-meta">
                          Checklist: {completados}/{totalChecklist} ·{' '}
                          {licencia.certificado
                            ? 'Certificado listo'
                            : regla.requiereCertificado
                              ? 'Sin certificado'
                              : 'Sin adjunto obligatorio'}
                          {licencia.numeroTramiteAbc
                            ? ` · Trámite ${licencia.numeroTramiteAbc}`
                            : ''}
                          {licencia.comprobanteAbc ? ' · Constancia ABC guardada' : ''}
                        </div>
                        {licencia.motivoEstado ? (
                          <div className="celda-meta texto-error">
                            Motivo: {licencia.motivoEstado}
                          </div>
                        ) : null}
                      </td>
                      <td>
                        <div>{obtenerEtiquetaTipo(licencia.tipo)}</div>
                        <div className="celda-meta">
                          {regla.encuadreEstatuto}
                        </div>
                      </td>
                      <td>
                        {licencia.fechaInicio} al {licencia.fechaFin}
                      </td>
                      <td>
                        <BadgePlazo
                          fechaInicio={licencia.fechaInicio}
                          tipo={licencia.tipo}
                          estado={licencia.estado}
                        />
                      </td>
                      <td>
                        <span className={claseBadgeEstado(licencia.estado)}>
                          {obtenerEtiquetaEstado(licencia.estado)}
                        </span>
                      </td>
                      <td>
                        <Link
                          to={`/licencias/${licencia.id}`}
                          className="btn-enlace"
                        >
                          Ver detalle
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <nav className="paginacion" aria-label="Paginación de licencias">
            <span className="paginacion-resumen">
              Página {estado.datos.page} de {estado.datos.totalPages} ·{' '}
              {estado.datos.total}{' '}
              {estado.datos.total === 1 ? 'licencia' : 'licencias'}
            </span>
            <div className="paginacion-botones">
              <button
                type="button"
                className="btn-secundario"
                disabled={filtros.page <= 1}
                onClick={() => actualizarFiltros({ page: filtros.page - 1 })}
              >
                Anterior
              </button>
              <button
                type="button"
                className="btn-secundario"
                disabled={filtros.page >= estado.datos.totalPages}
                onClick={() => actualizarFiltros({ page: filtros.page + 1 })}
              >
                Siguiente
              </button>
            </div>
          </nav>
        </>
      ) : null}
    </section>
  );
}
