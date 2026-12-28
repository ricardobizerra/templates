import { describe, expect, test } from 'bun:test';
import { getHealthStatus } from './health/health.service';
import { isCsrfHeaderValid } from './security/csrf.guard';

describe('nestjs base invariants', () => {
  test('health status reports ok', () => {
    expect(getHealthStatus().status).toBe('ok');
  });

  test('CSRF guard requires XmlHttpRequest on unsafe methods', () => {
    expect(isCsrfHeaderValid('GET', undefined)).toBe(true);
    expect(isCsrfHeaderValid('POST', undefined)).toBe(false);
    expect(isCsrfHeaderValid('POST', 'XmlHttpRequest')).toBe(true);
  });
});
