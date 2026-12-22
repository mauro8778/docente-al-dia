import { useState, type ChangeEvent } from 'react';
import {
  REGLAS_POR_TIPO_LICENCIA,
  calcularDiasCorridos,
  obtenerEtiquetaTipo,
  type LicenciaDetalle,
} from '@docente-al-dia/shared';
import { adjuntarComprobanteAbc } from '../api/licencias.api';
import {
  formatearBytes,
  optimizarCertificadoParaAbc,
} from '../utils/optimizar-certificado';

interface PropsAsistenteCargaAbc {
  readonly licencia: LicenciaDetalle;
  readonly onLicenciaActualizada: (licencia: LicenciaDetalle) => void;
}

function construirTextoParaCopiar(licencia: LicenciaDetalle): string {
  const regla = REGLAS_POR_TIPO_LICENCIA[licencia.tipo];
  const dias = calcularDiasCorridos(licencia.fechaInicio, licencia.fechaFin);
  const lineas = [
    `Escuela: ${licencia.escuela}`,
    `Tipo de licencia: ${obtenerEtiquetaTipo(licencia.tipo)}`,
    `Encuadre: ${regla.encuadreEstatuto}`,
    `Período: ${licencia.fechaInicio} al ${licencia.fechaFin} (${dias} ${dias === 1 ? 'día corrido' : 'días corridos'})`,
  ];

  if (licencia.certificado) {
    lineas.push(`Archivo adjunto listo: ${licencia.certificado.nombreOptimizado}`);
  }
  if (licencia.observaciones.length > 0) {
    lineas.push(`Observaciones: ${licencia.observaciones}`);
  }
  return lineas.join('\n');
}

export function AsistenteCargaAbc({
  licencia,
  onLicenciaActualizada,
}: PropsAsistenteCargaAbc): JSX.Element {
  const [numeroTramite, setNumeroTramite] = useState(
    licencia.numeroTramiteAbc ?? '',
  );
  const [mensajeCopia, setMensajeCopia] = useState<string | null>(null);
  const [mensajeEstado, setMensajeEstado] = useState<string | null>(null);
  const [mensajeError, setMensajeError] = useState<string | null>(null);
  const [subiendo, setSubiendo] = useState(false);

  const regla = REGLAS_POR_TIPO_LICENCIA[licencia.tipo];
  const dias = calcularDiasCorridos(licencia.fechaInicio, licencia.fechaFin);
  const textoResumen = construirTextoParaCopiar(licencia);

  async function copiarResumen(): Promise<void> {
    setMensajeError(null);
    try {
      await navigator.clipboard.writeText(textoResumen);
      setMensajeCopia('Resumen copiado. Pegalo al cargar tu licencia en ABC.');
    } catch {
      setMensajeCopia(
        'No pudimos acceder al portapapeles automático. Copiá el texto del recuadro manualmente.',
      );
    }
  }

  async function manejarComprobante(
    evento: ChangeEvent<HTMLInputElement>,
  ): Promise<void> {
    const archivo = evento.target.files?.[0];
    evento.target.value = '';
    if (!archivo) {
      return;
    }

    setMensajeError(null);
    setMensajeEstado('Optimizando y guardando constancia de ABC...');
    setSubiendo(true);

    try {
      const optimizado = await optimizarCertificadoParaAbc(archivo);
      const actualizada = await adjuntarComprobanteAbc(licencia.id, {
        ...optimizado,
        numeroTramiteAbc: numeroTramite.trim() || undefined,
      });
      onLicenciaActualizada(actualizada);
      setMensajeEstado(
        'Constancia guardada. La licencia quedó registrada como cargada en ABC.',
      );
    } catch (error: unknown) {
      setMensajeEstado(null);
      const mensaje =
        error instanceof Error
          ? error.message
          : 'No pudimos guardar el comprobante de ABC.';
      setMensajeError(mensaje);
    } finally {
      setSubiendo(false);
    }
  }

  return (
    <section className="tarjeta-detalle" aria-labelledby="asistente-abc-heading">
      <h3 id="asistente-abc-heading">Asistente de carga y comprobante ABC</h3>
      <p className="subtitulo-seccion">
        El portal oficial ABC no permite carga automática desde apps externas.
        Usá esta ficha para cargar sin errores, guardar tu N° de trámite y
        respaldar la constancia de envío ante cualquier descuento.
      </p>

      <div className="bloque-ficha-abc">
        <div className="ficha-abc-encabezado">
          <strong>Paso 1 · Datos listos para pegar en ABC</strong>
          <span className="celda-meta">
            {regla.encuadreEstatuto} · {dias}{' '}
            {dias === 1 ? 'día corrido' : 'días corridos'}
          </span>
        </div>
        <pre className="resumen-copiable">{textoResumen}</pre>
        <div className="acciones-detalle">
          <button
            type="button"
            className="btn-primario"
            onClick={() => void copiarResumen()}
          >
            Copiar datos para ABC
          </button>
          <a
            href="https://abc.gob.ar/"
            target="_blank"
            rel="noreferrer"
            className="btn-secundario"
          >
            Abrir portal ABC
          </a>
        </div>
        {mensajeCopia ? (
          <p role="status" className="aviso-estado">
            {mensajeCopia}
          </p>
        ) : null}
      </div>

      <div className="bloque-comprobante-abc">
        <strong>Paso 2 · Registrá la carga y guardá la constancia</strong>
        <p className="celda-meta">
          Al volver del portal ABC, anotá el N° de trámite y subí una captura o
          PDF del comprobante de envío.
        </p>

        <div className="campo">
          <label htmlFor="input-tramite-comprobante">
            N° de trámite / comprobante ABC (opcional)
          </label>
          <input
            id="input-tramite-comprobante"
            type="text"
            value={numeroTramite}
            placeholder="Ej: ABC-2026-44819"
            onChange={(evento) => setNumeroTramite(evento.target.value)}
          />
        </div>

        <div className="campo">
          <label htmlFor="input-comprobante-abc">
            Subir constancia o captura de envío en ABC
          </label>
          <input
            id="input-comprobante-abc"
            type="file"
            accept="image/jpeg,image/png,image/webp,application/pdf"
            disabled={subiendo}
            onChange={(evento) => void manejarComprobante(evento)}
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

        {licencia.comprobanteAbc ? (
          <div className="resumen-certificado">
            <div className="resumen-certificado-datos">
              <p className="celda-escuela">
                Constancia guardada: {licencia.comprobanteAbc.nombreOptimizado}
              </p>
              <p className="celda-meta">
                {licencia.numeroTramiteAbc
                  ? `Trámite ${licencia.numeroTramiteAbc} · `
                  : ''}
                {formatearBytes(licencia.comprobanteAbc.pesoOptimizadoBytes)}
              </p>
              <a
                href={licencia.comprobanteAbc.dataUrl}
                download={licencia.comprobanteAbc.nombreOptimizado}
                className="btn-secundario"
              >
                Descargar constancia ABC
              </a>
            </div>
            {licencia.comprobanteAbc.mimeType !== 'application/pdf' ? (
              <img
                src={licencia.comprobanteAbc.dataUrl}
                alt="Vista previa de la constancia de carga en ABC"
                className="vista-previa-certificado"
              />
            ) : null}
          </div>
        ) : null}
      </div>
    </section>
  );
}
