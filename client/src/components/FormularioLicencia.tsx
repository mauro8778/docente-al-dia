import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  REGLAS_POR_TIPO_LICENCIA,
  TIPOS_LICENCIA,
  crearLicenciaSchema,
  editarLicenciaSchema,
  obtenerEtiquetaTipo,
  obtenerFechaMinimaCreacionIso,
  validarConEsquema,
  type AdjuntarCertificadoInput,
  type CrearLicenciaInput,
  type TipoLicencia,
} from '@docente-al-dia/shared';
import { ApiError } from '../api/http';
import { analizarCertificado } from '../api/licencias.api';
import {
  calcularPorcentajeAhorro,
  formatearBytes,
  optimizarCertificadoParaAbc,
} from '../utils/optimizar-certificado';

export type TipoSeleccionFormulario = TipoLicencia | 'detectar_con_ia';

export interface ValoresFormularioLicencia {
  readonly escuela: string;
  readonly tipo: TipoSeleccionFormulario;
  readonly fechaInicio: string;
  readonly fechaFin: string;
  readonly observaciones: string;
}

interface PropsFormularioLicencia {
  readonly modo: 'crear' | 'editar';
  readonly valoresIniciales?: {
    readonly escuela: string;
    readonly tipo: TipoLicencia;
    readonly fechaInicio: string;
    readonly fechaFin: string;
    readonly observaciones: string;
  };
  readonly onGuardar: (
    datos: CrearLicenciaInput,
    certificado?: AdjuntarCertificadoInput | null,
  ) => Promise<void>;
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

function esTipoSeleccionValido(valor: string): valor is TipoSeleccionFormulario {
  if (valor === 'detectar_con_ia') {
    return true;
  }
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

  const [certificado, setCertificado] =
    useState<AdjuntarCertificadoInput | null>(null);
  const [procesandoCertificado, setProcesandoCertificado] = useState(false);
  const [analizandoIa, setAnalizandoIa] = useState(false);
  const [mensajeIa, setMensajeIa] = useState<string | null>(null);
  const [errorCertificado, setErrorCertificado] = useState<string | null>(null);
  const [modalRechazo, setModalRechazo] = useState<{
    readonly motivo: string;
    readonly archivoPendiente: AdjuntarCertificadoInput;
  } | null>(null);
  const inputCertificadoRef = useRef<HTMLInputElement>(null);
  const botonCerrarModalRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!modalRechazo) {
      return;
    }
    botonCerrarModalRef.current?.focus();

    function manejarTecla(evento: KeyboardEvent): void {
      if (evento.key === 'Escape') {
        setModalRechazo(null);
        inputCertificadoRef.current?.focus();
      }
    }

    window.addEventListener('keydown', manejarTecla);
    return () => {
      window.removeEventListener('keydown', manejarTecla);
    };
  }, [modalRechazo]);

  function cerrarModalRechazo(): void {
    setModalRechazo(null);
    inputCertificadoRef.current?.focus();
  }

  function permitirEnModoDemo(): void {
    if (!modalRechazo) {
      return;
    }
    const { archivoPendiente } = modalRechazo;
    setModalRechazo(null);
    setErrorCertificado(null);
    setCertificado(archivoPendiente);
    setMensajeIa(
      'Certificado adjuntado manualmente en modo demostración (omitida la advertencia de IA).',
    );
  }

  const fechaMinimaCreacion = obtenerFechaMinimaCreacionIso();
  const reglaSeleccionada =
    valores.tipo === 'detectar_con_ia'
      ? null
      : REGLAS_POR_TIPO_LICENCIA[valores.tipo];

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

  async function ejecutarAnalisisGemini(
    archivoOptimizado: AdjuntarCertificadoInput,
    autocompletarCampos = true,
  ): Promise<boolean> {
    setErrorCertificado(null);
    setMensajeIa(
      autocompletarCampos
        ? 'Verificando y analizando certificado con Gemini IA...'
        : 'Verificando que sea un certificado válido con Gemini IA...',
    );
    setAnalizandoIa(true);

    try {
      const sugerencia = await analizarCertificado({
        dataUrl: archivoOptimizado.dataUrl,
        mimeType: archivoOptimizado.mimeType,
        nombreOriginal: archivoOptimizado.nombreOriginal,
      });

      if (!sugerencia.esDocumentoValido) {
        const motivo =
          sugerencia.motivoRechazo ??
          'El archivo no parece ser un certificado médico ni una constancia válida para el portal ABC. No fue adjuntado.';
        setMensajeIa(null);
        setCertificado(null);
        setErrorCertificado(motivo);
        setModalRechazo({ motivo, archivoPendiente: archivoOptimizado });
        return false;
      }

      if (autocompletarCampos) {
        setValores((actual) => ({
          escuela: sugerencia.escuela?.trim() || actual.escuela,
          tipo: sugerencia.tipo ?? actual.tipo,
          fechaInicio: sugerencia.fechaInicio?.trim() || actual.fechaInicio,
          fechaFin: sugerencia.fechaFin?.trim() || actual.fechaFin,
          observaciones:
            sugerencia.observaciones?.trim() || actual.observaciones,
        }));

        setErrores((actual) => {
          const copia = { ...actual };
          if (sugerencia.escuela) delete copia.escuela;
          if (sugerencia.tipo) delete copia.tipo;
          if (sugerencia.fechaInicio) delete copia.fechaInicio;
          if (sugerencia.fechaFin) delete copia.fechaFin;
          if (sugerencia.observaciones) delete copia.observaciones;
          return copia;
        });

        const avisoFirma =
          sugerencia.tieneFirmaOSello === false
            ? ' Atención: no distinguimos firma o sello legible.'
            : '';
        setMensajeIa(
          `Datos sugeridos por Gemini IA (confianza ${sugerencia.confianza}): ${sugerencia.resumen} Revisalos antes de guardar.${avisoFirma}`,
        );
      } else {
        const avisoFirma =
          sugerencia.tieneFirmaOSello === false
            ? ' Atención: no distinguimos firma o sello legible; revisalo antes de subirlo a ABC.'
            : '';
        setMensajeIa(`Certificado verificado por Gemini IA.${avisoFirma}`);
      }
      return true;
    } catch (error: unknown) {
      if (error instanceof ApiError && error.status === 503) {
        setMensajeIa(
          'Certificado adjuntado sin verificación visual (IA temporalmente no disponible).',
        );
        return true;
      }
      setMensajeIa(null);
      const mensaje =
        error instanceof Error
          ? error.message
          : 'No pudimos analizar el certificado con Gemini IA.';
      setErrorCertificado(mensaje);
      return false;
    } finally {
      setAnalizandoIa(false);
    }
  }

  async function manejarSeleccionCertificado(
    evento: ChangeEvent<HTMLInputElement>,
  ): Promise<void> {
    const archivo = evento.target.files?.[0];
    evento.target.value = '';
    if (!archivo) {
      return;
    }

    setErrorCertificado(null);
    setMensajeIa(null);
    setProcesandoCertificado(true);

    try {
      const optimizado = await optimizarCertificadoParaAbc(archivo);
      const debeVerificar =
        valores.tipo === 'detectar_con_ia' ||
        REGLAS_POR_TIPO_LICENCIA[valores.tipo].requiereCertificado;

      if (debeVerificar) {
        const esValido = await ejecutarAnalisisGemini(
          optimizado,
          valores.tipo === 'detectar_con_ia',
        );
        if (esValido) {
          setCertificado(optimizado);
        }
      } else {
        setCertificado(optimizado);
      }
    } catch (error: unknown) {
      const mensaje =
        error instanceof Error
          ? error.message
          : 'No pudimos optimizar la imagen del certificado.';
      setErrorCertificado(mensaje);
    } finally {
      setProcesandoCertificado(false);
    }
  }

  async function manejarSubmit(
    evento: FormEvent<HTMLFormElement>,
  ): Promise<void> {
    evento.preventDefault();
    if (enviando) {
      return;
    }

    setErrorGeneral(null);

    if (valores.tipo === 'detectar_con_ia') {
      const nuevosErrores: Record<string, string> = {
        tipo: 'Subí el certificado para detectarlo con IA o elegí un tipo de licencia manualmente.',
      };
      setErrores(nuevosErrores);
      enfocarPrimerCampoConError(nuevosErrores);
      return;
    }

    const esquema =
      modo === 'crear' ? crearLicenciaSchema : editarLicenciaSchema;
    const validacion = validarConEsquema(esquema, valores);

    if (!validacion.exito) {
      setErrores(validacion.errores);
      enfocarPrimerCampoConError(validacion.errores);
      return;
    }

    setErrores({});
    setEnviando(true);

    try {
      await onGuardar(
        {
          ...validacion.datos,
          observaciones: validacion.datos.observaciones ?? '',
        },
        modo === 'crear' ? certificado : undefined,
      );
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
        <label htmlFor="campo-tipo">Tipo de licencia</label>
        <select
          id="campo-tipo"
          name="tipo"
          value={valores.tipo}
          aria-invalid={Boolean(errores.tipo)}
          aria-describedby={errores.tipo ? 'error-tipo' : 'ayuda-tipo'}
          onChange={(evento) => {
            const valor = evento.target.value;
            if (esTipoSeleccionValido(valor)) {
              limpiarErrorCampo('tipo');
              setValores((actual) => ({ ...actual, tipo: valor }));
              if (valor === 'detectar_con_ia' && certificado) {
                void ejecutarAnalisisGemini(certificado);
              }
            }
          }}
        >
          {modo === 'crear' ? (
            <option value="detectar_con_ia">
              Detectar con IA desde el certificado (Gemini)
            </option>
          ) : null}
          {TIPOS_LICENCIA.map((tipo) => (
            <option key={tipo} value={tipo}>
              {obtenerEtiquetaTipo(tipo)}
            </option>
          ))}
        </select>
        {reglaSeleccionada ? (
          <p id="ayuda-tipo" className="texto-ayuda">
            {reglaSeleccionada.encuadreEstatuto} · Plazo de carga en ABC:{' '}
            {reglaSeleccionada.plazoCargaHoras} hs ·{' '}
            {reglaSeleccionada.requiereCertificado
              ? 'Requiere certificado adjunto (< 2 MB)'
              : 'Sin certificado médico obligatorio'}
          </p>
        ) : (
          <p id="ayuda-tipo" className="texto-ayuda">
            Subí la foto o PDF del certificado abajo y Gemini IA va a sugerir el
            tipo, fechas y observaciones automáticamente.
          </p>
        )}
        {errores.tipo ? (
          <p id="error-tipo" className="texto-error" role="alert">
            {errores.tipo}
          </p>
        ) : null}
      </div>

      {modo === 'crear' ? (
        <section
          className="bloque-certificado-form"
          aria-labelledby="certificado-form-heading"
        >
          <div className="bloque-certificado-form-header">
            <strong id="certificado-form-heading">
              Certificado (opcional — autocompletar con Gemini IA)
            </strong>
            <span className="celda-meta">
              Se optimiza a &lt; 2 MB y se adjunta al guardar
            </span>
          </div>

          <div className="campo">
            <label htmlFor="campo-certificado-ia">
              Subir foto o PDF del certificado
            </label>
            <input
              ref={inputCertificadoRef}
              id="campo-certificado-ia"
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              disabled={procesandoCertificado || analizandoIa}
              onChange={(evento) => void manejarSeleccionCertificado(evento)}
            />
          </div>

          {procesandoCertificado ? (
            <p role="status" className="texto-ayuda">
              Optimizando certificado para portal ABC...
            </p>
          ) : null}

          {mensajeIa ? (
            <p role="status" className="aviso-ia">
              {mensajeIa}
            </p>
          ) : null}

          {errorCertificado ? (
            <p role="alert" className="texto-error">
              {errorCertificado}
            </p>
          ) : null}

          {certificado ? (
            <div className="resumen-certificado">
              <div className="resumen-certificado-datos">
                <p className="celda-escuela">{certificado.nombreOptimizado}</p>
                <p className="celda-meta">
                  {formatearBytes(certificado.pesoOriginalBytes)} →{' '}
                  <strong>
                    {formatearBytes(certificado.pesoOptimizadoBytes)}
                  </strong>{' '}
                  (ahorro del{' '}
                  {calcularPorcentajeAhorro(
                    certificado.pesoOriginalBytes,
                    certificado.pesoOptimizadoBytes,
                  )}
                  %)
                </p>
                <div className="acciones-certificado-form">
                  <button
                    type="button"
                    className="btn-secundario"
                    disabled={analizandoIa}
                    onClick={() => void ejecutarAnalisisGemini(certificado)}
                  >
                    {analizandoIa
                      ? 'Analizando...'
                      : 'Analizar con Gemini IA'}
                  </button>
                  <button
                    type="button"
                    className="btn-secundario"
                    disabled={analizandoIa}
                    onClick={() => {
                      setCertificado(null);
                      setMensajeIa(null);
                      setErrorCertificado(null);
                    }}
                  >
                    Quitar certificado
                  </button>
                </div>
              </div>

              {certificado.mimeType !== 'application/pdf' ? (
                <img
                  src={certificado.dataUrl}
                  alt="Vista previa del certificado cargado"
                  className="vista-previa-certificado"
                />
              ) : null}
            </div>
          ) : null}
        </section>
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

      <div className="fila-fechas">
        <div className="campo">
          <label htmlFor="campo-fechaInicio">Fecha de inicio</label>
          <input
            id="campo-fechaInicio"
            name="fechaInicio"
            type="date"
            min={modo === 'crear' ? fechaMinimaCreacion : undefined}
            value={valores.fechaInicio}
            aria-invalid={Boolean(errores.fechaInicio)}
            aria-describedby={
              errores.fechaInicio ? 'error-fechaInicio' : 'ayuda-fechaInicio'
            }
            onChange={(evento) => {
              limpiarErrorCampo('fechaInicio');
              setValores((actual) => ({
                ...actual,
                fechaInicio: evento.target.value,
              }));
            }}
          />
          {modo === 'crear' && !errores.fechaInicio ? (
            <p id="ayuda-fechaInicio" className="texto-ayuda">
              Desde ayer ({fechaMinimaCreacion}) para cumplir la ventana de 48
              hs del portal ABC.
            </p>
          ) : null}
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
            min={valores.fechaInicio || undefined}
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
          disabled={enviando || procesandoCertificado || analizandoIa}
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

      {modalRechazo ? (
        <div
          className="modal-fondo"
          onClick={(evento) => {
            if (evento.target === evento.currentTarget) {
              cerrarModalRechazo();
            }
          }}
        >
          <div
            className="modal-alerta"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="modal-rechazo-form-titulo"
            aria-describedby="modal-rechazo-form-descripcion"
          >
            <h4 id="modal-rechazo-form-titulo">
              Imagen inválida · No es un certificado
            </h4>
            <p id="modal-rechazo-form-descripcion" className="modal-alerta-texto">
              {modalRechazo.motivo}
            </p>
            <p className="celda-meta">
              El archivo <strong>no fue adjuntado</strong>. Subí una foto clara
              o PDF del certificado médico o constancia oficial correspondiente
              a tu licencia.
            </p>
            <div className="modal-alerta-acciones">
              <button
                type="button"
                className="btn-secundario"
                onClick={permitirEnModoDemo}
              >
                Usar igual (modo demo)
              </button>
              <button
                ref={botonCerrarModalRef}
                type="button"
                className="btn-primario"
                onClick={cerrarModalRechazo}
              >
                Entendido
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </form>
  );
}
