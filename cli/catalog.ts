export type CompositionId = 'fullstack-monorepo' | 'multi-service-monorepo' | 'web-only' | 'api-only';
export type WebStackId = 'nextjs';
export type ApiStackId = 'nestjs' | 'rails';
export type UiOverlayId = 'shadcn' | 'arc-ui';
export type ApiStyleId = 'graphql' | 'rest';
export type OrmOverlayId = 'prisma' | 'drizzle';
export type AuthOverlayId = 'default' | 'none';
export type RailsModeId = 'api' | 'fullstack';
export type ModuleId = 'observability' | 'infra-opentofu';
export type VisibilityId = 'private' | 'public';

export interface ServiceSpec {
  name: string;
  stack: ApiStackId;
  port: number;
  dbName: string;
  redisDb: number;
}

export interface InitConfig {
  targetDir: string;
  inPlace: boolean;
  name: string;
  slug: string;
  owner: string;
  visibility: VisibilityId;
  composition: CompositionId;
  web?: WebStackId;
  api?: ApiStackId;
  services: ServiceSpec[];
  ui: UiOverlayId;
  apiStyle: ApiStyleId;
  orm: OrmOverlayId;
  auth: AuthOverlayId;
  railsMode: RailsModeId;
  modules: ModuleId[];
  skipSkills: boolean;
}

export const CATALOG = {
  compositions: ['fullstack-monorepo', 'multi-service-monorepo', 'web-only', 'api-only'] as const,
  webStacks: ['nextjs'] as const,
  apiStacks: ['nestjs', 'rails'] as const,
  uiOverlays: ['shadcn', 'arc-ui'] as const,
  apiStyles: ['graphql', 'rest'] as const,
  ormOverlays: ['prisma', 'drizzle'] as const,
  authOverlays: ['default', 'none'] as const,
  railsModes: ['api', 'fullstack'] as const,
  modules: ['observability', 'infra-opentofu'] as const,
  visibilities: ['private', 'public'] as const,
  futureStacks: ['django', 'go', 'java'] as const,
};

export const HEAVY_RUNNERS: Record<VisibilityId, string> = {
  private: 'bp-ubuntu-latest-x64-4x',
  public: 'ubuntu-latest',
};

export const SLUG_REGEX = /^[a-z][a-z0-9-]{1,62}$/;
export const OWNER_REGEX = /^[a-zA-Z0-9-]+$/;
export const SERVICE_NAME_REGEX = /^[a-z][a-z0-9-]{0,30}$/;
export const BASE_SERVICE_PORT = 3333;

export function defaultRailsMode(composition: CompositionId): RailsModeId {
  return composition === 'fullstack-monorepo' || composition === 'multi-service-monorepo'
    ? 'api'
    : 'fullstack';
}

export function sanitizeDbIdentifier(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
}

export function parseServicesSpec(raw: string, slug: string): ServiceSpec[] {
  const tokens = raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (tokens.length === 0) {
    throw new Error('At least one service is required for multi-service-monorepo (e.g. --services api:nestjs,billing:rails)');
  }
  const seen = new Set<string>();
  const slugDb = sanitizeDbIdentifier(slug);
  return tokens.map((token, idx) => {
    const [name, stack] = token.split(':').map((s) => s.trim());
    if (!name || !stack) {
      throw new Error(`Invalid service spec "${token}". Expected <name>:<stack> (e.g. api:nestjs).`);
    }
    if (!SERVICE_NAME_REGEX.test(name)) {
      throw new Error(`Invalid service name "${name}". Must match ${SERVICE_NAME_REGEX}`);
    }
    if (seen.has(name)) {
      throw new Error(`Duplicate service name "${name}" in --services.`);
    }
    if (!CATALOG.apiStacks.includes(stack as ApiStackId)) {
      throw new Error(`Invalid stack "${stack}" for service "${name}". Allowed: ${CATALOG.apiStacks.join(', ')}`);
    }
    seen.add(name);
    if (idx > 15) {
      throw new Error('A maximum of 16 services is supported (Redis logical DB indices 0..15).');
    }
    return {
      name,
      stack: stack as ApiStackId,
      port: BASE_SERVICE_PORT + idx,
      dbName: `${slugDb}_${sanitizeDbIdentifier(name)}`,
      redisDb: idx,
    };
  });
}
