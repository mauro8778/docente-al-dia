import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  REGLAS_POR_TIPO_LICENCIA,
  TIPOS_LICENCIA,
  crearLicenciaSchema,
  obtenerEtiquetaTipo,
  validarConEsquema,
  type CrearLicenciaInput,
  type TipoLicencia,
} from '@docente-al-dia/shared';
import { ApiError } from '../api/http';

export interface ValoresFormularioLicencia {
  readonly escuela: string;
  readonly tipo: TipoLicencia;
  readonly fechaInicio: string;
  readonly fechaFin: string;
  readonly observaciones: string;
}

interface PropsFormularioLicencia {
  readonly modo: 'crear' | 'editar';
  readonly valoresIniciales?: ValoresFormularioLicencia;
  readonly onGuardar: (datos: CrearLicenciaInput) => Promise<void>;
  readonly rutaCancelar: string;
}

const CAMPOS_EN_ORDEN: ReadonlyArray<{
  readonly campo: keyof ValoresFormularioLicencia;
  readonly id: string;
}> = [
  { campo: 'escuela', id: 'campo-escuela' },
  { campo: 'tipo', id: 'campo-tipo' },
  { campo: 'fechaInicio', id: 'campo-fechaInicio' },
  { campo: 'fechaFin', id: 'campo-fechaFin' },
  { campo: 'observaciones', id: 'campo-observaciones' },
];

function esTipoLicenciaValido(valor: string): valor is TipoLicencia {
  return TIPOS_LICENCIA.some((tipo) => tipo === valor);
}

function enfocarPrimerCampoConError(errores: Record<string, string>): void {
  for (const { campo, id } of CAMPOS_EN_ORDEN) {
    if (errores[campo]) {
      document.getElementById(id)?.focus();
      return;
    }
  }
}

export function FormularioLicencia({
  modo,
  valoresIniciales,
  onGuardar,
  rutaCancelar,
}: PropsFormularioLicencia): JSX.Element {
  const [valores, setValores] = useState<ValoresFormularioLicencia>({
    escuela: valoresIniciales?.escuela ?? '',
    tipo: valoresIniciales?.tipo ?? 'medica_propia',
    fechaInicio: valoresIniciales?.fechaInicio ?? '',
    fechaFin: valoresIniciales?.fechaFin ?? '',
    observaciones: valoresIniciales?.observaciones ?? '',
  });
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const reglaSeleccionada = REGLAS_POR_TIPO_LICENCIA[valores.tipo];

  function limpiarErrorCampo(campo: keyof ValoresFormularioLicencia): void {
    setErrores((actual) => {
      if (!actual[campo]) {
        return actual;
      }
      const copia = { ...actual };
      delete copia[campo];
      return copia;
    });
  }

  async function manejarSubmit(
    evento: FormEvent<HTMLFormElement>,
  ): Promise<void> {
    evento.preventDefault();
    if (enviando) {
      return;
    }

    setErrorGeneral(null);
    const validacion = validarConEsquema(crearLicenciaSchema, valores);

    if (!validacion.exito) {
      setErrores(validacion.errores);
      enfocarPrimerCampoConError(validacion.errores);
      return;
    }

    setErrores({});
    setEnviando(true);

    try {
      await onGuardar({
        ...validacion.datos,
        observaciones: validacion.datos.observaciones ?? '',
      });
    } catch (error: unknown) {
      if (error instanceof ApiError && error.fieldErrors) {
        const tieneErroresCampo = Object.keys(error.fieldErrors).length > 0;
        if (tieneErroresCampo) {
          setErrores(error.fieldErrors);
          enfocarPrimerCampoConError(error.fieldErrors);
          return;
        }
      }

      const mensaje =
        error instanceof Error
          ? error.message
          : 'No pudimos guardar la licencia. Volvé a intentar.';
      setErrorGeneral(mensaje);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form
      className="formulario-tarjeta"
      onSubmit={(evento) => void manejarSubmit(evento)}
      noValidate
    >
      {errorGeneral ? (
        <div className="estado-vista estado-error" role="alert">
          <p className="estado-titulo">No se pudo guardar</p>
          <p className="estado-detalle">{errorGeneral}</p>
        </div>
      ) : null}

      <div className="campo">
        <label htmlFor="campo-escuela">Escuela / Establecimiento</label>
        <input
          id="campo-escuela"
          name="escuela"
          type="text"
          value={valores.escuela}
          placeholder="Ej. E.E.S. N° 14 - La Plata"
          aria-invalid={Boolean(errores.escuela)}
          aria-describedby={errores.escuela ? 'error-escuela' : undefined}
          onChange={(evento) => {
            limpiarErrorCampo('escuela');
            setValores((actual) => ({
              ...actual,
              escuela: evento.target.value,
            }));
          }}
        />
        {errores.escuela ? (
          <p id="error-escuela" className="texto-error" role="alert">
            {errores.escuela}
          </p>
        ) : null}
      </div>

      <div className="campo">
        <label htmlFor="campo-tipo">Tipo de licencia</label>
        <select
          id="campo-tipo"
          name="tipo"
          value={valores.tipo}
          aria-invalid={Boolean(errores.tipo)}
          aria-describedby={errores.tipo ? 'error-tipo' : 'ayuda-tipo'}
          onChange={(evento) => {
            const valor = evento.target.value;
            if (esTipoLicenciaValido(valor)) {
              limpiarErrorCampo('tipo');
              setValores((actual) => ({ ...actual, tipo: valor }));
            }
          }}
        >
          {TIPOS_LICENCIA.map((tipo) => (
            <option key={tipo} value={tipo}>
              {obtenerEtiquetaTipo(tipo)}
            </option>
          ))}
        </select>
        <p id="ayuda-tipo" className="texto-ayuda">
          {reglaSeleccionada.encuadreEstatuto} · Plazo de carga en ABC:{' '}
          {reglaSeleccionada.plazoCargaHoras} hs ·{' '}
          {reglaSeleccionada.requiereCertificado
            ? 'Requiere certificado adjunto (< 2 MB)'
            : 'Sin certificado médico obligatorio'}
        </p>
        {errores.tipo ? (
          <p id="error-tipo" className="texto-error" role="alert">
            {errores.tipo}
          </p>
        ) : null}
      </div>

      <div className="fila-fechas">
        <div className="campo">
          <label htmlFor="campo-fechaInicio">Fecha de inicio</label>
          <input
            id="campo-fechaInicio"
            name="fechaInicio"
            type="date"
            value={valores.fechaInicio}
            aria-invalid={Boolean(errores.fechaInicio)}
            aria-describedby={
              errores.fechaInicio ? 'error-fechaInicio' : undefined
            }
            onChange={(evento) => {
              limpiarErrorCampo('fechaInicio');
              setValores((actual) => ({
                ...actual,
                fechaInicio: evento.target.value,
              }));
            }}
          />
          {errores.fechaInicio ? (
            <p id="error-fechaInicio" className="texto-error" role="alert">
              {errores.fechaInicio}
            </p>
          ) : null}
        </div>

        <div className="campo">
          <label htmlFor="campo-fechaFin">Fecha de fin</label>
          <input
            id="campo-fechaFin"
            name="fechaFin"
            type="date"
            value={valores.fechaFin}
            aria-invalid={Boolean(errores.fechaFin)}
            aria-describedby={errores.fechaFin ? 'error-fechaFin' : undefined}
            onChange={(evento) => {
              limpiarErrorCampo('fechaFin');
              setValores((actual) => ({
                ...actual,
                fechaFin: evento.target.value,
              }));
            }}
          />
          {errores.fechaFin ? (
            <p id="error-fechaFin" className="texto-error" role="alert">
              {errores.fechaFin}
            </p>
          ) : null}
        </div>
      </div>

      <div className="campo">
        <label htmlFor="campo-observaciones">Observaciones (opcional)</label>
        <textarea
          id="campo-observaciones"
          name="observaciones"
          rows={3}
          value={valores.observaciones}
          placeholder="Ej. Curso 3° B, turno mañana. Suplente avisado."
          aria-invalid={Boolean(errores.observaciones)}
          aria-describedby={
            errores.observaciones ? 'error-observaciones' : undefined
          }
          onChange={(evento) => {
            limpiarErrorCampo('observaciones');
            setValores((actual) => ({
              ...actual,
              observaciones: evento.target.value,
            }));
          }}
        />
        {errores.observaciones ? (
          <p id="error-observaciones" className="texto-error" role="alert">
            {errores.observaciones}
          </p>
        ) : null}
      </div>

      <div className="formulario-acciones">
        <button
          type="submit"
          className="btn-primario"
          disabled={enviando}
          aria-busy={enviando}
        >
          {enviando
            ? 'Guardando...'
            : modo === 'crear'
              ? 'Guardar licencia'
              : 'Guardar cambios'}
        </button>
        <Link to={rutaCancelar} className="btn-secundario">
          Cancelar
        </Link>
      </div>
    </form>
  );
}
