export function isAllowedWsOrigin(origin: string | undefined, frontendUrl: string): boolean {
  if (!origin) return false;
  return origin === frontendUrl;
}
