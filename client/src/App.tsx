import { Link, Navigate, Route, Routes } from 'react-router-dom';
import { DetalleLicenciaPage } from './pages/DetalleLicenciaPage';
import { EditarLicenciaPage } from './pages/EditarLicenciaPage';
import { ListadoLicenciasPage } from './pages/ListadoLicenciasPage';
import { NuevaLicenciaPage } from './pages/NuevaLicenciaPage';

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
          <Route path="/licencias/nueva" element={<NuevaLicenciaPage />} />
          <Route path="/licencias/:id" element={<DetalleLicenciaPage />} />
          <Route path="/licencias/:id/editar" element={<EditarLicenciaPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  );
}
