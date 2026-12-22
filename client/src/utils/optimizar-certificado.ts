import {
  PESO_MAXIMO_CERTIFICADO_BYTES,
  type AdjuntarCertificadoInput,
} from '@docente-al-dia/shared';

const TIPOS_IMAGEN_COMPATIBLES: readonly string[] = [
  'image/jpeg',
  'image/png',
  'image/webp',
];

const LADO_MAXIMO_INICIAL = 1800;
const CALIDADES_JPEG = [0.85, 0.72, 0.6, 0.48, 0.35] as const;
const ESCALAS_REDUCCION = [1, 0.8, 0.65, 0.5] as const;

export function formatearBytes(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  const kb = bytes / 1024;
  if (kb < 1024) {
    return `${kb.toFixed(1)} KB`;
  }
  const mb = kb / 1024;
  return `${mb.toFixed(2)} MB`;
}

export function calcularPorcentajeAhorro(
  pesoOriginalBytes: number,
  pesoOptimizadoBytes: number,
): number {
  if (pesoOriginalBytes <= 0) {
    return 0;
  }
  const ahorro = Math.round(
    ((pesoOriginalBytes - pesoOptimizadoBytes) / pesoOriginalBytes) * 100,
  );
  return Math.max(0, ahorro);
}

function construirNombreOptimizado(nombreOriginal: string): string {
  const limpio = nombreOriginal.trim();
  const sinExtension = limpio.replace(/\.[^/.]+$/, '');
  const base = sinExtension.length > 0 ? sinExtension : 'certificado';
  return `${base.slice(0, 170)}-abc.jpg`;
}

function leerBlobComoDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('No pudimos leer el archivo generado.'));
      }
    };
    reader.onerror = () => {
      reject(new Error('Error al leer el archivo del certificado.'));
    };
    reader.readAsDataURL(blob);
  });
}

function cargarImagenDesdeArchivo(archivo: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(archivo);
    const imagen = new Image();

    imagen.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(imagen);
    };

    imagen.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('No pudimos abrir la imagen del certificado.'));
    };

    imagen.src = objectUrl;
  });
}

function exportarCanvasAJpeg(
  canvas: HTMLCanvasElement,
  calidad: number,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('El navegador no pudo comprimir la imagen.'));
          return;
        }
        resolve(blob);
      },
      'image/jpeg',
      calidad,
    );
  });
}

export async function optimizarCertificadoParaAbc(
  archivo: File,
): Promise<AdjuntarCertificadoInput> {
  if (archivo.size <= 0) {
    throw new Error('El archivo seleccionado está vacío.');
  }

  if (archivo.type === 'application/pdf') {
    if (archivo.size > PESO_MAXIMO_CERTIFICADO_BYTES) {
      throw new Error(
        'El PDF supera los 2 MB permitidos por ABC. Subí una foto (JPG, PNG o WebP) para comprimirla automáticamente.',
      );
    }

    const dataUrl = await leerBlobComoDataUrl(archivo);
    return {
      nombreOriginal: archivo.name.slice(0, 180) || 'certificado.pdf',
      nombreOptimizado: archivo.name.slice(0, 180) || 'certificado-abc.pdf',
      pesoOriginalBytes: archivo.size,
      pesoOptimizadoBytes: archivo.size,
      mimeType: 'application/pdf',
      dataUrl,
    };
  }

  if (!TIPOS_IMAGEN_COMPATIBLES.includes(archivo.type)) {
    throw new Error(
      'Formato no compatible. Usá una imagen JPG, PNG, WebP o un PDF menor a 2 MB.',
    );
  }

  const imagen = await cargarImagenDesdeArchivo(archivo);
  const ladoMayor = Math.max(imagen.naturalWidth, imagen.naturalHeight, 1);
  const factorTopeInicial =
    ladoMayor > LADO_MAXIMO_INICIAL ? LADO_MAXIMO_INICIAL / ladoMayor : 1;

  const canvas = document.createElement('canvas');
  const contexto = canvas.getContext('2d');
  if (!contexto) {
    throw new Error(
      'Tu navegador no pudo inicializar el lienzo para comprimir el certificado.',
    );
  }

  let blobElegido: Blob | null = null;

  for (const escala of ESCALAS_REDUCCION) {
    const factor = factorTopeInicial * escala;
    canvas.width = Math.max(1, Math.round(imagen.naturalWidth * factor));
    canvas.height = Math.max(1, Math.round(imagen.naturalHeight * factor));

    contexto.fillStyle = '#ffffff';
    contexto.fillRect(0, 0, canvas.width, canvas.height);
    contexto.drawImage(imagen, 0, 0, canvas.width, canvas.height);

    for (const calidad of CALIDADES_JPEG) {
      const candidato = await exportarCanvasAJpeg(canvas, calidad);
      blobElegido = candidato;

      if (candidato.size <= PESO_MAXIMO_CERTIFICADO_BYTES) {
        const mantenerOriginal =
          (archivo.type === 'image/jpeg' || archivo.type === 'image/webp') &&
          archivo.size <= PESO_MAXIMO_CERTIFICADO_BYTES &&
          candidato.size >= archivo.size;

        if (mantenerOriginal) {
          const dataUrlOriginal = await leerBlobComoDataUrl(archivo);
          return {
            nombreOriginal: archivo.name.slice(0, 180) || 'certificado.jpg',
            nombreOptimizado: construirNombreOptimizado(archivo.name),
            pesoOriginalBytes: archivo.size,
            pesoOptimizadoBytes: archivo.size,
            mimeType: archivo.type === 'image/webp' ? 'image/webp' : 'image/jpeg',
            dataUrl: dataUrlOriginal,
          };
        }

        const dataUrl = await leerBlobComoDataUrl(candidato);
        return {
          nombreOriginal: archivo.name.slice(0, 180) || 'certificado.jpg',
          nombreOptimizado: construirNombreOptimizado(archivo.name),
          pesoOriginalBytes: archivo.size,
          pesoOptimizadoBytes: candidato.size,
          mimeType: 'image/jpeg',
          dataUrl,
        };
      }
    }
  }

  const ultimoPeso = blobElegido
    ? formatearBytes(blobElegido.size)
    : 'desconocido';
  throw new Error(
    `Incluso comprimida (${ultimoPeso}), la imagen sigue superando los 2 MB permitidos por el portal ABC.`,
  );
}
