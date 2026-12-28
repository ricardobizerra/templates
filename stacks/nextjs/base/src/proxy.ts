export function normalizeProxyPath(raw: string): string {
  const pathOnly = raw.split('?')[0]?.trim() || '/';
  return pathOnly.startsWith('/') && !pathOnly.startsWith('//') ? pathOnly : '/';
}

export function sanitizeReturnTo(raw: string | null | undefined): string {
  if (!raw) return '/';
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\')) {
    return '/';
  }
  return trimmed;
}
