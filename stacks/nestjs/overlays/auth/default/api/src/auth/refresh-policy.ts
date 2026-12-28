export type RefreshReuseOutcome =
  | 'REFRESHED'
  | 'REFRESH_TOKEN_REUSE_BENIGN'
  | 'REFRESH_TOKEN_REUSE_TERMINAL';

export interface RefreshTokenRecord {
  id: string;
  revokedAt: Date | null;
  replacedBy: string | null;
}

export function classifyRefreshReuse(token: RefreshTokenRecord): RefreshReuseOutcome {
  if (token.revokedAt === null) return 'REFRESHED';
  return token.replacedBy ? 'REFRESH_TOKEN_REUSE_BENIGN' : 'REFRESH_TOKEN_REUSE_TERMINAL';
}
