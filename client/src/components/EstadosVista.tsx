import { Link } from 'react-router-dom';

export function Cargando({
  mensaje = 'Cargando licencias...',
}: {
  readonly mensaje?: string;
}): JSX.Element {
  return (
    <section className="estado-vista" role="status" aria-live="polite">
      <p className="estado-titulo">{mensaje}</p>
      <p className="estado-detalle">
        Consultando tus registros de licencias para el portal ABC.
      </p>
    </section>
  );
}

export function ErrorConReintento({
  mensaje,
  onReintentar,
}: {
  readonly mensaje: string;
  readonly onReintentar: () => void;
}): JSX.Element {
  return (
    <section className="estado-vista estado-error" role="alert">
      <p className="estado-titulo">Ocurrió un problema al cargar</p>
      <p className="estado-detalle">{mensaje}</p>
      <button
        type="button"
        className="btn-secundario"
        onClick={onReintentar}
      >
        Reintentar
      </button>
    </section>
  );
}

export function EstadoVacio({
  hayFiltrosActivos,
  onLimpiarFiltros,
  rutaCrear = '/licencias/nueva',
}: {
  readonly hayFiltrosActivos: boolean;
  readonly onLimpiarFiltros: () => void;
  readonly rutaCrear?: string;
}): JSX.Element {
  if (hayFiltrosActivos) {
    return (
      <section className="estado-vista">
        <p className="estado-titulo">
          No hay resultados para los filtros seleccionados
        </p>
        <p className="estado-detalle">
          Probá quitando o cambiando los criterios de búsqueda.
        </p>
        <button
          type="button"
          className="btn-secundario"
          onClick={onLimpiarFiltros}
        >
          Limpiar filtros
        </button>
      </section>
    );
  }

  return (
    <section className="estado-vista">
      <p className="estado-titulo">Todavía no cargaste licencias</p>
      <p className="estado-detalle">
        Creá tu primera licencia para preparar el checklist y el certificado
        antes de subirla al portal ABC.
      </p>
      <Link to={rutaCrear} className="btn-primario">
        Cargar primera licencia
      </Link>
    </section>
  );
}
