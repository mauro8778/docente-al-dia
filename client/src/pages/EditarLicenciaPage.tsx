import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import type {
  CrearLicenciaInput,
  LicenciaDetalle,
} from '@docente-al-dia/shared';
import { actualizarLicencia, obtenerLicencia } from '../api/licencias.api';
import { Cargando, ErrorConReintento } from '../components/EstadosVista';
import { FormularioLicencia } from '../components/FormularioLicencia';
import type { EstadoCarga } from '../hooks/useLicencias';

export function EditarLicenciaPage(): JSX.Element {
  const { id } = useParams();
  const navigate = useNavigate();
  const [estado, setEstado] = useState<EstadoCarga<LicenciaDetalle>>({
    tipo: 'cargando',
  });
  const [intento, setIntento] = useState(0);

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
            : 'No pudimos cargar la licencia para editar.';
        setEstado({ tipo: 'error', mensaje });
      });

    return () => {
      controller.abort();
    };
  }, [id, intento]);

  function reintentar(): void {
    setIntento((actual) => actual + 1);
  }

  async function manejarEdicion(datos: CrearLicenciaInput): Promise<void> {
    if (!id) {
      return;
    }
    await actualizarLicencia(id, datos);
    navigate(`/licencias/${id}`, {
      state: {
        avisoExito: 'Cambios guardados correctamente.',
      },
    });
  }

  if (estado.tipo === 'cargando') {
    return <Cargando mensaje="Cargando licencia para editar..." />;
  }

  if (estado.tipo === 'error') {
    return (
      <div>
        <div className="encabezado-seccion">
          <h2>Editar licencia</h2>
          <Link to="/" className="btn-secundario">
            Volver al listado
          </Link>
        </div>
        <ErrorConReintento mensaje={estado.mensaje} onReintentar={reintentar} />
      </div>
    );
  }

  const licencia = estado.datos;

  return (
    <section aria-labelledby="editar-licencia-heading">
      <div className="encabezado-seccion">
        <div>
          <h2 id="editar-licencia-heading">Editar licencia</h2>
          <p className="subtitulo-seccion">
            Si cambiás el tipo de licencia, el checklist se adapta al nuevo
            encuadre del portal ABC.
          </p>
        </div>
        <Link to={`/licencias/${licencia.id}`} className="btn-secundario">
          Volver al detalle
        </Link>
      </div>

      <FormularioLicencia
        key={licencia.id}
        modo="editar"
        valoresIniciales={{
          escuela: licencia.escuela,
          tipo: licencia.tipo,
          fechaInicio: licencia.fechaInicio,
          fechaFin: licencia.fechaFin,
          observaciones: licencia.observaciones,
        }}
        rutaCancelar={`/licencias/${licencia.id}`}
        onGuardar={manejarEdicion}
      />
    </section>
  );
}
