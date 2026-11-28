import { describe, expect, it } from 'vitest';
import { normalizeCompanyName, uniqueCompanyNames } from '../../src/utils/companyUtils';

describe('normalizeCompanyName', () => {
  it('normaliza espacios y mayúsculas y maneja null/undefined', () => {
    expect(normalizeCompanyName('  Acme Corp  ')).toBe('acme corp');
    expect(normalizeCompanyName(null)).toBe('');
    expect(normalizeCompanyName(undefined)).toBe('');
  });
});

describe('uniqueCompanyNames', () => {
  it('deduplica ignorando mayúsculas/espacios, filtra vacíos y ordena alfabéticamente', () => {
    const result = uniqueCompanyNames([
      '  Zeta SA ',
      'acme',
      null,
      '   ',
      'ACME',
      undefined,
      'Beta Ltda'
    ]);

    expect(result).toEqual(['acme', 'Beta Ltda', 'Zeta SA']);
  });
});
