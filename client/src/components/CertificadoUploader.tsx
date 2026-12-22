import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  PESO_MAXIMO_CERTIFICADO_BYTES,
  type AdjuntarCertificadoInput,
  type CertificadoDetalle,
  type LicenciaDetalle,
} from '@docente-al-dia/shared';
import { ApiError } from '../api/http';
import {
  adjuntarCertificado,
  analizarCertificado,
} from '../api/licencias.api';
import {
  calcularPorcentajeAhorro,
  formatearBytes,
  optimizarCertificadoParaAbc,
} from '../utils/optimizar-certificado';

interface PropsCertificadoUploader {
  readonly licenciaId: string;
  readonly requiereCertificado: boolean;
  readonly certificadoActual: CertificadoDetalle | null;
  readonly onCertificadoGuardado: (licencia: LicenciaDetalle) => void;
}

export function CertificadoUploader({
  licenciaId,
  requiereCertificado,
  certificadoActual,
  onCertificadoGuardado,
}: PropsCertificadoUploader): JSX.Element {
  const [procesando, setProcesando] = useState(false);
  const [mensajeEstado, setMensajeEstado] = useState<string | null>(null);
  const [mensajeError, setMensajeError] = useState<string | null>(null);
  const [modalRechazo, setModalRechazo] = useState<{
    readonly motivo: string;
    readonly archivoPendiente: AdjuntarCertificadoInput;
  } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const botonCerrarModalRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!modalRechazo) {
      return;
    }
    botonCerrarModalRef.current?.focus();

    function manejarTecla(evento: KeyboardEvent): void {
      if (evento.key === 'Escape') {
        setModalRechazo(null);
        inputRef.current?.focus();
      }
    }

    window.addEventListener('keydown', manejarTecla);
    return () => {
      window.removeEventListener('keydown', manejarTecla);
    };
  }, [modalRechazo]);

  function cerrarModalRechazo(): void {
    setModalRechazo(null);
    inputRef.current?.focus();
  }

  async function permitirEnModoDemo(): Promise<void> {
    if (!modalRechazo) {
      return;
    }
    const { archivoPendiente } = modalRechazo;
    setModalRechazo(null);
    setMensajeError(null);
    setMensajeEstado('Guardando certificado en modo demostración...');
    setProcesando(true);
    try {
      const actualizada = await adjuntarCertificado(licenciaId, archivoPendiente);
      onCertificadoGuardado(actualizada);
      setMensajeEstado(
        `Certificado guardado en modo demostración (${formatearBytes(archivoPendiente.pesoOriginalBytes)} → ${formatearBytes(archivoPendiente.pesoOptimizadoBytes)}).`,
      );
    } catch (error: unknown) {
      setMensajeEstado(null);
      setMensajeError(
        error instanceof Error
          ? error.message
          : 'No pudimos guardar el certificado.',
      );
    } finally {
      setProcesando(false);
    }
  }

  async function manejarArchivo(
    evento: ChangeEvent<HTMLInputElement>,
  ): Promise<void> {
    const archivo = evento.target.files?.[0];
    evento.target.value = '';
    if (!archivo) {
      return;
    }

    setMensajeError(null);
    setMensajeEstado('Optimizando certificado para portal ABC...');
    setProcesando(true);

    try {
      const optimizado = await optimizarCertificadoParaAbc(archivo);
      let advertenciaVerificacion: string | null = null;

      if (requiereCertificado) {
        setMensajeEstado('Verificando que sea un certificado válido con IA...');
        try {
          const analisis = await analizarCertificado({
            dataUrl: optimizado.dataUrl,
            mimeType: optimizado.mimeType,
            nombreOriginal: optimizado.nombreOriginal,
          });

          if (!analisis.esDocumentoValido) {
            const motivo =
              analisis.motivoRechazo ??
              'El archivo no parece ser un certificado médico ni una constancia válida para el portal ABC. No fue guardado.';
            setMensajeEstado(null);
            setMensajeError(motivo);
            setModalRechazo({ motivo, archivoPendiente: optimizado });
            return;
          }

          if (analisis.tieneFirmaOSello === false) {
            advertenciaVerificacion =
              ' Atención: no distinguimos firma o sello legible; revisalo antes de subirlo a ABC.';
          }
        } catch (errorAnalisis: unknown) {
          if (errorAnalisis instanceof ApiError && errorAnalisis.status === 503) {
            advertenciaVerificacion =
              ' (Guardado sin verificación visual de contenido porque GEMINI_API_KEY no está configurada.)';
          } else {
            throw errorAnalisis;
          }
        }
      }

      const actualizada = await adjuntarCertificado(licenciaId, optimizado);
      onCertificadoGuardado(actualizada);
      setMensajeEstado(
        `Certificado listo para ABC (${formatearBytes(optimizado.pesoOriginalBytes)} → ${formatearBytes(optimizado.pesoOptimizadoBytes)}).${advertenciaVerificacion ?? ''}`,
      );
    } catch (error: unknown) {
      setMensajeEstado(null);
      const mensaje =
        error instanceof Error
          ? error.message
          : 'No pudimos optimizar ni guardar el certificado.';
      setMensajeError(mensaje);
    } finally {
      setProcesando(false);
    }
  }

  return (
    <section className="tarjeta-detalle" aria-labelledby="certificado-heading">
      <h3 id="certificado-heading">Certificado para portal ABC</h3>
      <p className="subtitulo-seccion">
        El portal ABC admite adjuntos menores a{' '}
        {formatearBytes(PESO_MAXIMO_CERTIFICADO_BYTES)}. Si subís una foto (JPG,
        PNG o WebP), la comprimimos en tu navegador antes de enviarla.
      </p>

      {!requiereCertificado ? (
        <p className="texto-ayuda">
          Este tipo de licencia no exige certificado médico obligatorio, pero
          podés adjuntar un comprobante si lo necesitás.
        </p>
      ) : null}

      <div className="campo">
        <label htmlFor="input-certificado">
          Seleccionar foto o certificado
        </label>
        <input
          ref={inputRef}
          id="input-certificado"
          type="file"
          accept="image/jpeg,image/png,image/webp,application/pdf"
          disabled={procesando}
          onChange={(evento) => void manejarArchivo(evento)}
        />
      </div>

      {mensajeEstado ? (
        <p role="status" className="aviso-estado">
          {mensajeEstado}
        </p>
      ) : null}

      {mensajeError ? (
        <p role="alert" className="texto-error">
          {mensajeError}
        </p>
      ) : null}

      {certificadoActual ? (
        <div className="resumen-certificado">
          <div className="resumen-certificado-datos">
            <p className="celda-escuela">
              {certificadoActual.nombreOptimizado}
            </p>
            <p className="celda-meta">
              Peso original: {formatearBytes(certificadoActual.pesoOriginalBytes)}{' '}
              → Peso optimizado:{' '}
              <strong>
                {formatearBytes(certificadoActual.pesoOptimizadoBytes)}
              </strong>{' '}
              (ahorro del{' '}
              {calcularPorcentajeAhorro(
                certificadoActual.pesoOriginalBytes,
                certificadoActual.pesoOptimizadoBytes,
              )}
              %)
            </p>
            <a
              href={certificadoActual.dataUrl}
              download={certificadoActual.nombreOptimizado}
              className="btn-primario"
            >
              Descargar certificado listo para ABC
            </a>
          </div>

          {certificadoActual.mimeType !== 'application/pdf' ? (
            <img
              src={certificadoActual.dataUrl}
              alt="Vista previa del certificado optimizado"
              className="vista-previa-certificado"
            />
          ) : null}
        </div>
      ) : (
        <p className="celda-meta">Todavía no hay ningún certificado adjunto.</p>
      )}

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
            aria-labelledby="modal-rechazo-titulo"
            aria-describedby="modal-rechazo-descripcion"
          >
            <h4 id="modal-rechazo-titulo">
              Imagen inválida · No es un certificado
            </h4>
            <p id="modal-rechazo-descripcion" className="modal-alerta-texto">
              {modalRechazo.motivo}
            </p>
            <p className="celda-meta">
              El archivo <strong>no fue guardado</strong>. Subí una foto clara o
              PDF del certificado médico o constancia oficial correspondiente a
              tu licencia.
            </p>
            <div className="modal-alerta-acciones">
              <button
                type="button"
                className="btn-secundario"
                onClick={() => void permitirEnModoDemo()}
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
    </section>
  );
}
