export function debeSimularError(
  headers: Record<string, string | string[] | undefined>,
  query: Record<string, unknown>,
): boolean {
  const valorHeader = headers['x-simular-error'];
  const headerActivo = Array.isArray(valorHeader)
    ? valorHeader.some((item) => item.toLowerCase() === 'true')
    : typeof valorHeader === 'string' && valorHeader.toLowerCase() === 'true';

  const valorQuery = query.simularError;
  const queryActivo =
    valorQuery === true ||
    (typeof valorQuery === 'string' && valorQuery.toLowerCase() === 'true');

  return headerActivo || queryActivo;
}
