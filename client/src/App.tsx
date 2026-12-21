import { Link, Navigate, Route, Routes } from 'react-router-dom';
import { ListadoLicenciasPage } from './pages/ListadoLicenciasPage';

function VistaPendienteEtapa({
  titulo,
}: {
  readonly titulo: string;
}): JSX.Element {
  return (
    <section className="estado-vista">
      <h2 className="estado-titulo">{titulo}</h2>
      <p className="estado-detalle">
        Esta vista se completa en la siguiente etapa del plan diario.
      </p>
      <Link to="/" className="btn-secundario">
        Volver al listado
      </Link>
    </section>
  );
}

export function App(): JSX.Element {
  return (
    <div className="layout">
      <header className="topbar">
        <div>
          <h1>
            <Link to="/" className="brand-link">
              DocenteAlDía
            </Link>
          </h1>
          <p>
            Asistente previo y seguimiento de licencias docentes — Portal ABC
            (Provincia de Buenos Aires)
          </p>
        </div>
        <span className="docente-badge">
          Docente: María Laura Gómez · DNI 32.458.910
        </span>
      </header>

      <main>
        <Routes>
          <Route path="/" element={<ListadoLicenciasPage />} />
          <Route
            path="/licencias/nueva"
            element={<VistaPendienteEtapa titulo="Nueva licencia" />}
          />
          <Route
            path="/licencias/:id"
            element={<VistaPendienteEtapa titulo="Detalle de licencia" />}
          />
          <Route
            path="/licencias/:id/editar"
            element={<VistaPendienteEtapa titulo="Editar licencia" />}
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  );
}
