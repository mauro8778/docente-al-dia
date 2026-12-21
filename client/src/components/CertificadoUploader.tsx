import { useState, type ChangeEvent } from 'react';
import {
  PESO_MAXIMO_CERTIFICADO_BYTES,
  type CertificadoDetalle,
  type LicenciaDetalle,
} from '@docente-al-dia/shared';
import { adjuntarCertificado } from '../api/licencias.api';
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
      const actualizada = await adjuntarCertificado(licenciaId, optimizado);
      onCertificadoGuardado(actualizada);
      setMensajeEstado(
        `Certificado listo para ABC (${formatearBytes(optimizado.pesoOriginalBytes)} → ${formatearBytes(optimizado.pesoOptimizadoBytes)}).`,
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
    </section>
  );
}
