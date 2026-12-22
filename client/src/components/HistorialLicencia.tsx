import type { EventoLicencia } from '@docente-al-dia/shared';

interface PropsHistorialLicencia {
  readonly eventos: readonly EventoLicencia[];
}

function formatearFechaHoraArgentina(iso: string): string {
  const fecha = new Date(iso);
  if (Number.isNaN(fecha.getTime())) {
    return iso;
  }
  return new Intl.DateTimeFormat('es-AR', {
    timeZone: 'America/Argentina/Buenos_Aires',
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(fecha);
}

export function HistorialLicencia({
  eventos,
}: PropsHistorialLicencia): JSX.Element {
  return (
    <section className="tarjeta-detalle" aria-labelledby="historial-heading">
      <h3 id="historial-heading">Historial y seguimiento del trámite</h3>
      {eventos.length === 0 ? (
        <p className="celda-meta">Todavía no hay movimientos registrados.</p>
      ) : (
        <ol className="lista-historial">
          {eventos.map((evento) => (
            <li key={evento.id} className="item-historial">
              <div className="item-historial-cabeza">
                <strong>{evento.descripcion}</strong>
                <time dateTime={evento.creadoEn} className="celda-meta">
                  {formatearFechaHoraArgentina(evento.creadoEn)}
                </time>
              </div>
              {evento.nota.length > 0 ? (
                <p className="item-historial-nota">{evento.nota}</p>
              ) : null}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
