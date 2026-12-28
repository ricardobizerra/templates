export const CSRF_HEADER = 'x-requested-with';
export const CSRF_EXPECTED = 'XmlHttpRequest';

export function isCsrfHeaderValid(method: string, headerValue: string | undefined): boolean {
  const safe = method === 'GET' || method === 'HEAD' || method === 'OPTIONS';
  if (safe) return true;
  return headerValue?.toLowerCase() === CSRF_EXPECTED.toLowerCase();
}
