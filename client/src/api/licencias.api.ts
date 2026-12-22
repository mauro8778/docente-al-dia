import {
  licenciaDetalleSchema,
  respuestaPaginadaLicenciasSchema,
  sugerenciaCertificadoIaSchema,
  type AdjuntarCertificadoInput,
  type AdjuntarComprobanteAbcInput,
  type AnalizarCertificadoInput,
  type CrearLicenciaInput,
  type EditarLicenciaInput,
  type EstadoLicencia,
  type FiltrosLicencias,
  type LicenciaDetalle,
  type RespuestaPaginadaLicencias,
  type SugerenciaCertificadoIa,
} from '@docente-al-dia/shared';
import { pedirJson } from './http';

export interface OpcionesSimulacionError {
  readonly simularError?: boolean;
}

function construirHeadersJson(simularError?: boolean): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (simularError) {
    headers['x-simular-error'] = 'true';
  }
  return headers;
}

export function listarLicencias(
  filtros: FiltrosLicencias,
  signal?: AbortSignal,
  opciones?: OpcionesSimulacionError,
): Promise<RespuestaPaginadaLicencias> {
  const params = new URLSearchParams();
  params.set('estado', filtros.estado);
  if (filtros.q.length > 0) {
    params.set('q', filtros.q);
  }
  params.set('page', String(filtros.page));
  params.set('pageSize', String(filtros.pageSize));

  const headers: Record<string, string> = {};
  if (opciones?.simularError) {
    headers['x-simular-error'] = 'true';
  }

  return pedirJson(
    `/api/licencias?${params.toString()}`,
    respuestaPaginadaLicenciasSchema,
    { signal, headers },
  );
}

export function obtenerLicencia(
  id: string,
  signal?: AbortSignal,
): Promise<LicenciaDetalle> {
  return pedirJson(
    `/api/licencias/${encodeURIComponent(id)}`,
    licenciaDetalleSchema,
    { signal },
  );
}

export function crearLicencia(
  datos: CrearLicenciaInput,
): Promise<LicenciaDetalle> {
  return pedirJson('/api/licencias', licenciaDetalleSchema, {
    method: 'POST',
    headers: construirHeadersJson(),
    body: JSON.stringify(datos),
  });
}

export function actualizarLicencia(
  id: string,
  datos: EditarLicenciaInput,
): Promise<LicenciaDetalle> {
  return pedirJson(
    `/api/licencias/${encodeURIComponent(id)}`,
    licenciaDetalleSchema,
    {
      method: 'PATCH',
      headers: construirHeadersJson(),
      body: JSON.stringify(datos),
    },
  );
}

export interface OpcionesCambioEstado extends OpcionesSimulacionError {
  readonly numeroTramiteAbc?: string;
  readonly motivoEstado?: string;
}

export function cambiarEstado(
  id: string,
  estado: EstadoLicencia,
  opciones?: OpcionesCambioEstado,
): Promise<LicenciaDetalle> {
  const body: {
    estado: EstadoLicencia;
    numeroTramiteAbc?: string;
    motivoEstado?: string;
  } = { estado };

  if (opciones?.numeroTramiteAbc !== undefined) {
    body.numeroTramiteAbc = opciones.numeroTramiteAbc;
  }
  if (opciones?.motivoEstado !== undefined) {
    body.motivoEstado = opciones.motivoEstado;
  }

  return pedirJson(
    `/api/licencias/${encodeURIComponent(id)}/estado`,
    licenciaDetalleSchema,
    {
      method: 'PATCH',
      headers: construirHeadersJson(opciones?.simularError),
      body: JSON.stringify(body),
    },
  );
}

export function marcarItemChecklist(
  id: string,
  itemId: string,
  completado: boolean,
  opciones?: OpcionesSimulacionError,
): Promise<LicenciaDetalle> {
  return pedirJson(
    `/api/licencias/${encodeURIComponent(id)}/checklist/${encodeURIComponent(itemId)}`,
    licenciaDetalleSchema,
    {
      method: 'PATCH',
      headers: construirHeadersJson(opciones?.simularError),
      body: JSON.stringify({ completado }),
    },
  );
}

export function adjuntarCertificado(
  id: string,
  datos: AdjuntarCertificadoInput,
): Promise<LicenciaDetalle> {
  return pedirJson(
    `/api/licencias/${encodeURIComponent(id)}/certificado`,
    licenciaDetalleSchema,
    {
      method: 'PUT',
      headers: construirHeadersJson(),
      body: JSON.stringify(datos),
    },
  );
}

export function adjuntarComprobanteAbc(
  id: string,
  datos: AdjuntarComprobanteAbcInput,
): Promise<LicenciaDetalle> {
  return pedirJson(
    `/api/licencias/${encodeURIComponent(id)}/comprobante-abc`,
    licenciaDetalleSchema,
    {
      method: 'PUT',
      headers: construirHeadersJson(),
      body: JSON.stringify(datos),
    },
  );
}

export function analizarCertificado(
  datos: AnalizarCertificadoInput,
): Promise<SugerenciaCertificadoIa> {
  return pedirJson(
    '/api/licencias/analizar-certificado',
    sugerenciaCertificadoIaSchema,
    {
      method: 'POST',
      headers: construirHeadersJson(),
      body: JSON.stringify(datos),
    },
  );
}
