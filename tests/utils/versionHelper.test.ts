import { describe, expect, it } from 'vitest';
import {
  compareDeployVersions,
  compareSemver,
  formatDeployVersion,
  isVersionInRange,
  parseDeployVersion
} from '../../src/utils/versionHelper';

describe('parseDeployVersion', () => {
  it('retorna raw vacío cuando la entrada es undefined o vacía', () => {
    expect(parseDeployVersion(undefined)).toEqual({ raw: '' });
    expect(parseDeployVersion('')).toEqual({ raw: '' });
  });

  it('extrae backend y frontend con prefijos cortos, largos y prefijo v', () => {
    expect(parseDeployVersion(' b:v1.2.3 | f: 2.0.10 ')).toEqual({
      raw: 'b:v1.2.3 | f: 2.0.10',
      backend: '1.2.3',
      frontend: '2.0.10'
    });

    expect(parseDeployVersion('Backend: 1.0.4 / Front: v1.0.9')).toEqual({
      raw: 'Backend: 1.0.4 / Front: v1.0.9',
      backend: '1.0.4',
      frontend: '1.0.9'
    });
  });
});

describe('compareSemver', () => {
  it('compara versiones numéricamente (1.0.10 > 1.0.4) y normaliza longitudes', () => {
    expect(compareSemver('1.0.10', '1.0.4')).toBe(1);
    expect(compareSemver('1.0.4', '1.0.10')).toBe(-1);
    expect(compareSemver('v1.2', '1.2.0')).toBe(0);
  });
});

describe('compareDeployVersions & formatDeployVersion', () => {
  it('ordena por backend primero y luego por frontend', () => {
    expect(compareDeployVersions('b:1.0.2 | f:1.0.0', 'b:1.0.1 | f:9.9.9')).toBe(1);
    expect(compareDeployVersions('b:1.0.1 | f:1.0.2', 'b:1.0.1 | f:1.0.10')).toBe(-1);
  });

  it('formatea versiones cuando ambas partes existen o devuelve raw', () => {
    expect(formatDeployVersion({ raw: 'x', backend: '1.0.0', frontend: '2.0.0' })).toBe('b:1.0.0 | f: 2.0.0');
    expect(formatDeployVersion({ raw: 'custom-tag', backend: '1.0.0' })).toBe('custom-tag');
  });
});

describe('isVersionInRange', () => {
  it('evalúa rango inclusivo incluso cuando from > to', () => {
    expect(isVersionInRange('b:1.0.5 | f:1.0.10', 'b:1.0.1 | f:1.0.5', 'b:1.0.8 | f:1.0.12')).toBe(true);
    expect(isVersionInRange('b:1.0.5 | f:1.0.10', 'b:1.0.8 | f:1.0.12', 'b:1.0.1 | f:1.0.5')).toBe(true);
    expect(isVersionInRange('b:1.0.9 | f:1.0.10', 'b:1.0.1 | f:1.0.5', 'b:1.0.8 | f:1.0.12')).toBe(false);
  });

  it('usa comparación raw case-insensitive como fallback', () => {
    expect(isVersionInRange('Release-A', 'release-a', 'release-b')).toBe(true);
    expect(isVersionInRange('', 'release-a', 'release-b')).toBe(false);
  });
});
