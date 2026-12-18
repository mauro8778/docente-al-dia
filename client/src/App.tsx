import {
  REGLAS_POR_TIPO_LICENCIA,
  TIPOS_LICENCIA,
} from '@licencias-abc/shared';

export function App(): JSX.Element {
  return (
    <div className="layout">
      <header className="topbar">
        <div>
          <h1>Asistente de Licencias Docentes — Portal ABC</h1>
          <p>
            Preparación de requisitos, optimización de certificados y control de
            plazos en Provincia de Buenos Aires
          </p>
        </div>
        <span className="docente-badge">
          Docente: María Laura Gómez · DNI 32.458.910
        </span>
      </header>

      <main>
        <section aria-labelledby="encuadres-heading">
          <h2 id="encuadres-heading">Encuadres estatutarios contemplados</h2>
          <div className="card-grid">
            {TIPOS_LICENCIA.map((tipo) => {
              const regla = REGLAS_POR_TIPO_LICENCIA[tipo];
              return (
                <article key={tipo} className="card">
                  <h2>{regla.etiqueta}</h2>
                  <p className="encuadre">{regla.encuadreEstatuto}</p>
                  <p className="plazo">
                    Plazo límite de carga: {regla.plazoCargaHoras} hs ·{' '}
                    {regla.checklistBase.length} requisitos en checklist
                  </p>
                </article>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
