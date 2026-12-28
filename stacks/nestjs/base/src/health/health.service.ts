export interface HealthStatus {
  status: 'ok';
  service: string;
}

export function getHealthStatus(): HealthStatus {
  return { status: 'ok', service: 'app-template-api' };
}
