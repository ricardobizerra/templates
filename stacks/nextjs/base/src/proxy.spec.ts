import { describe, expect, test } from 'bun:test';
import { normalizeProxyPath, sanitizeReturnTo } from './proxy';

describe('proxy path sanitization', () => {
  test('allows relative internal paths', () => {
    expect(normalizeProxyPath('/dashboard?tab=1')).toBe('/dashboard');
    expect(sanitizeReturnTo('/dashboard')).toBe('/dashboard');
  });

  test('blocks open redirects', () => {
    expect(sanitizeReturnTo('//evil.example')).toBe('/');
    expect(sanitizeReturnTo('https://evil.example')).toBe('/');
    expect(sanitizeReturnTo('/\\evil.example')).toBe('/');
  });
});
