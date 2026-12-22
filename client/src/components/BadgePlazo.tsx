import {
  assertNever,
  calcularPlazoCarga,
  type EstadoLicencia,
  type TipoLicencia,
} from '@docente-al-dia/shared';

interface PropsBadgePlazo {
  readonly fechaInicio: string;
  readonly tipo: TipoLicencia;
  readonly estado: EstadoLicencia;
}

function obtenerTextoYClase(
  fechaInicio: string,
  tipo: TipoLicencia,
  estado: EstadoLicencia,
): { readonly texto: string; readonly clase: string } {
  const resumen = calcularPlazoCarga(fechaInicio, tipo, estado);

  switch (resumen.estadoPlazo) {
    case 'cumplido':
      return {
        texto: 'Plazo cumplido',
        clase: 'badge-plazo badge-plazo--cumplido',
      };
    case 'en_termino':
      return {
        texto: `En término (${resumen.horasRestantes} hs)`,
        clase: 'badge-plazo badge-plazo--en-termino',
      };
    case 'proximo_a_vencer':
      return {
        texto: `Próximo a vencer (${resumen.horasRestantes} hs)`,
        clase: 'badge-plazo badge-plazo--proximo',
      };
    case 'vencido':
      return {
        texto: `Vencido (hace ${Math.abs(resumen.horasRestantes)} hs)`,
        clase: 'badge-plazo badge-plazo--vencido',
      };
    case 'en_revision':
      return {
        texto: 'En revisión ABC',
        clase: 'badge-plazo badge-plazo--en-revision',
      };
    case 'cerrado':
      return {
        texto: 'Trámite cerrado',
        clase: 'badge-plazo badge-plazo--cerrado',
      };
    default:
      return assertNever(resumen.estadoPlazo);
  }
}

export function BadgePlazo({
  fechaInicio,
  tipo,
  estado,
}: PropsBadgePlazo): JSX.Element {
  const { texto, clase } = obtenerTextoYClase(fechaInicio, tipo, estado);
  return <span className={clase}>{texto}</span>;
}
