import {
  BadRequestException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { GoogleGenAI, Type } from '@google/genai';
import {
  REGLAS_POR_TIPO_LICENCIA,
  TIPOS_LICENCIA,
  sugerenciaCertificadoIaSchema,
  type AnalizarCertificadoInput,
  type SugerenciaCertificadoIa,
} from '@docente-al-dia/shared';

function extraerBase64DesdeDataUrl(dataUrl: string): string {
  const separador = dataUrl.indexOf(',');
  if (separador === -1) {
    throw new BadRequestException(
      'El contenido del certificado no tiene un formato base64 válido',
    );
  }
  const base64 = dataUrl.slice(separador + 1).trim();
  if (base64.length === 0) {
    throw new BadRequestException(
      'El contenido del certificado está vacío para analizar',
    );
  }
  return base64;
}

function construirPromptAnalisis(): string {
  const catalogoTipos = TIPOS_LICENCIA.map((tipo) => {
    const regla = REGLAS_POR_TIPO_LICENCIA[tipo];
    return `- "${tipo}": ${regla.etiqueta} (${regla.encuadreEstatuto})`;
  }).join('\n');

  return [
    'Sos un asistente administrativo para docentes de Provincia de Buenos Aires (portal ABC).',
    'Primero determiná si la imagen o PDF adjunto ES REALMENTE un certificado médico o constancia válida para justificar una licencia docente (constancia de examen, acta de defunción, certificado de matrimonio/nacimiento, constancia de banco de sangre o denuncia/atención de ART).',
    'Marcá "esDocumentoValido": false si la imagen es un flyer, banner promocional, meme, foto personal/selfie, captura de chat/app, objeto, paisaje o cualquier documento que NO sirva para justificar una licencia en el portal ABC.',
    'Si "esDocumentoValido" es false, completá "motivoRechazo" con una oración clara explicando qué parece ser la imagen y por qué no sirve como certificado, y devolvé null en tipo, escuela, fechaInicio, fechaFin y observaciones.',
    'Si "esDocumentoValido" es true, dejá "motivoRechazo": null e indicá en "tieneFirmaOSello" si se ve firma/sello/matrícula o validación institucional (true/false o null si no aplica).',
    'No inventes datos. Usá null en cualquier campo que no aparezca legible en el documento.',
    'Si aparece una fecha de inicio y una cantidad de días de reposo (por ejemplo "reposo por 3 días desde el 21/12/2026"), calculá fechaFin en formato AAAA-MM-DD (incluyendo el día de inicio).',
    'Para el campo "tipo", elegí únicamente uno de estos valores exactos o null si no se puede deducir:',
    catalogoTipos,
    'Para "observaciones", resumí en una oración breve y útil datos clave del certificado (diagnóstico/CIE-10 si figura, matrícula/sello del profesional, días indicados, institución o si algo se ve borroso/faltante).',
    'Para "resumen", explicá brevemente qué detectaste para que el docente lo revise antes de guardar.',
  ].join('\n');
}

@Injectable()
export class AnalisisCertificadoService {
  async analizar(
    entrada: AnalizarCertificadoInput,
  ): Promise<SugerenciaCertificadoIa> {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      throw new ServiceUnavailableException(
        'Falta configurar GEMINI_API_KEY en el servidor (server/.env) para analizar certificados con Gemini IA.',
      );
    }

    const base64 = extraerBase64DesdeDataUrl(entrada.dataUrl);
    const modeloPrincipal = process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';
    const modelosAConsultar = [
      modeloPrincipal,
      ...['gemini-2.5-flash', 'gemini-2.5-flash-lite'].filter(
        (m) => m !== modeloPrincipal,
      ),
    ];
    const ai = new GoogleGenAI({ apiKey });

    let response: Awaited<ReturnType<typeof ai.models.generateContent>> | null =
      null;
    let ultimoError: unknown = null;

    for (const model of modelosAConsultar) {
      try {
        response = await ai.models.generateContent({
          model,
          contents: [
            {
              role: 'user',
              parts: [
                { text: construirPromptAnalisis() },
                {
                  inlineData: {
                    mimeType: entrada.mimeType,
                    data: base64,
                  },
                },
              ],
            },
          ],
          config: {
            responseMimeType: 'application/json',
            responseJsonSchema: {
              type: Type.OBJECT,
              properties: {
                esDocumentoValido: {
                  type: Type.BOOLEAN,
                  description:
                    'true únicamente si el archivo es un certificado médico o constancia válida para una licencia docente; false si es otra imagen o documento.',
                },
                motivoRechazo: {
                  type: Type.STRING,
                  nullable: true,
                  description:
                    'Si esDocumentoValido es false, explicación breve en español de qué parece ser el archivo y por qué se rechaza.',
                },
                tieneFirmaOSello: {
                  type: Type.BOOLEAN,
                  nullable: true,
                  description:
                    'true si se distingue firma, sello, matrícula o validación digital; false si parece faltar; null si no es documento válido.',
                },
                tipo: {
                  type: Type.STRING,
                  nullable: true,
                  enum: [...TIPOS_LICENCIA],
                  description: 'Tipo de licencia según el certificado.',
                },
                escuela: {
                  type: Type.STRING,
                  nullable: true,
                  description: 'Nombre del establecimiento educativo si figura.',
                },
                fechaInicio: {
                  type: Type.STRING,
                  nullable: true,
                  description: 'Fecha de inicio en formato AAAA-MM-DD o null.',
                },
                fechaFin: {
                  type: Type.STRING,
                  nullable: true,
                  description: 'Fecha de fin en formato AAAA-MM-DD o null.',
                },
                observaciones: {
                  type: Type.STRING,
                  nullable: true,
                  description:
                    'Diagnóstico/CIE-10, matrícula, días de reposo u observaciones útiles.',
                },
                resumen: {
                  type: Type.STRING,
                  description: 'Resumen breve en español de lo detectado.',
                },
                confianza: {
                  type: Type.STRING,
                  enum: ['alta', 'media', 'baja'],
                  description: 'Nivel de confianza estimado según legibilidad.',
                },
              },
              required: [
                'esDocumentoValido',
                'motivoRechazo',
                'tieneFirmaOSello',
                'tipo',
                'escuela',
                'fechaInicio',
                'fechaFin',
                'observaciones',
                'resumen',
                'confianza',
              ],
            },
          },
        });
        break;
      } catch (error: unknown) {
        ultimoError = error;
        const mensajeError = error instanceof Error ? error.message : String(error);
        const esTemporal =
          mensajeError.includes('503') ||
          mensajeError.includes('UNAVAILABLE') ||
          mensajeError.includes('429') ||
          mensajeError.includes('RESOURCE_EXHAUSTED') ||
          mensajeError.includes('NOT_FOUND') ||
          mensajeError.includes('404');
        if (!esTemporal) {
          throw new BadRequestException(
            'No pudimos analizar el certificado con IA. Verificá que la imagen sea legible e intentá de nuevo.',
          );
        }
      }
    }

    if (!response) {
      const detalle =
        ultimoError instanceof Error ? ultimoError.message : 'Servicio no disponible';
      throw new ServiceUnavailableException(
        `El servicio de verificación con IA está temporalmente saturado. Intentá de nuevo en unos segundos. (${detalle.slice(0, 120)})`,
      );
    }

    const texto = response.text;
    if (!texto) {
      throw new BadRequestException(
        'Gemini no devolvió datos legibles para este certificado.',
      );
    }

    let crudo: unknown;
    try {
      crudo = JSON.parse(texto);
    } catch {
      throw new BadRequestException(
        'La respuesta de Gemini no pudo interpretarse como JSON válido.',
      );
    }

    const validado = sugerenciaCertificadoIaSchema.safeParse(crudo);
    if (!validado.success) {
      throw new BadRequestException(
        'Los datos devueltos por Gemini no cumplen el formato esperado.',
      );
    }

    return validado.data;
  }
}
