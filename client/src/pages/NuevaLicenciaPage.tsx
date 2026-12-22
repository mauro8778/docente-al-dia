import { Link, useNavigate } from 'react-router-dom';
import type {
  AdjuntarCertificadoInput,
  CrearLicenciaInput,
} from '@docente-al-dia/shared';
import { adjuntarCertificado, crearLicencia } from '../api/licencias.api';
import { FormularioLicencia } from '../components/FormularioLicencia';

export function NuevaLicenciaPage(): JSX.Element {
  const navigate = useNavigate();

  async function manejarCreacion(
    datos: CrearLicenciaInput,
    certificado?: AdjuntarCertificadoInput | null,
  ): Promise<void> {
    const creada = await crearLicencia(datos);
    if (certificado) {
      await adjuntarCertificado(creada.id, certificado);
    }
    navigate(`/licencias/${creada.id}`, {
      state: {
        avisoExito: certificado
          ? 'Licencia creada con el certificado optimizado adjunto. Ya podés revisar el checklist.'
          : 'Licencia creada correctamente. Ya podés completar el checklist y adjuntar el certificado.',
      },
    });
  }

  return (
    <section aria-labelledby="nueva-licencia-heading">
      <div className="encabezado-seccion">
        <div>
          <h2 id="nueva-licencia-heading">Nueva licencia</h2>
          <p className="subtitulo-seccion">
            Completá los datos del trámite para generar el checklist según el
            estatuto docente.
          </p>
        </div>
        <Link to="/" className="btn-secundario">
          Volver al listado
        </Link>
      </div>

      <FormularioLicencia
        key="nueva"
        modo="crear"
        rutaCancelar="/"
        onGuardar={manejarCreacion}
      />
    </section>
  );
}
