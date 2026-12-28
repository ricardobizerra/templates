export type CompositionId = 'fullstack-monorepo' | 'web-only' | 'api-only';
export type WebStackId = 'nextjs';
export type ApiStackId = 'nestjs' | 'rails';
export type UiOverlayId = 'shadcn' | 'arc-ui';
export type ApiStyleId = 'graphql' | 'rest';
export type OrmOverlayId = 'prisma' | 'drizzle';
export type AuthOverlayId = 'default' | 'none';
export type RailsModeId = 'api' | 'fullstack';
export type ModuleId = 'observability' | 'infra-opentofu';
export type VisibilityId = 'private' | 'public';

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
  ui: UiOverlayId;
  apiStyle: ApiStyleId;
  orm: OrmOverlayId;
  auth: AuthOverlayId;
  railsMode: RailsModeId;
  modules: ModuleId[];
  skipSkills: boolean;
}

export const CATALOG = {
  compositions: ['fullstack-monorepo', 'web-only', 'api-only'] as const,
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

export function defaultRailsMode(composition: CompositionId): RailsModeId {
  return composition === 'fullstack-monorepo' ? 'api' : 'fullstack';
}
