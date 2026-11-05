/**
 * Parser y comparación de versiones de despliegue en formato:
 * "b:1.0.0 | f: 1.0.4" o variantes con espacios / mayúsculas
 */

export interface ParsedDeployVersion {
  raw: string;
  backend?: string;
  frontend?: string;
}

/**
 * Parsea un string de versiones y extrae backend y frontend
 */
export function parseDeployVersion(versionStr?: string): ParsedDeployVersion {
  if (!versionStr) return { raw: '' };
  const raw = versionStr.trim();
  
  // Buscar b: o backend:
  const bMatch = raw.match(/(?:b|backend)\s*:\s*v?([0-9]+(?:\.[0-9]+)*)/i);
  // Buscar f: o frontend:
  const fMatch = raw.match(/(?:f|frontend|front)\s*:\s*v?([0-9]+(?:\.[0-9]+)*)/i);

  return {
    raw,
    backend: bMatch ? bMatch[1] : undefined,
    frontend: fMatch ? fMatch[1] : undefined
  };
}

/**
 * Compara dos versiones semánticas (ej: "1.0.4" vs "1.0.10")
 * Retorna:
 *  - negativo si v1 < v2
 *  - 0 si v1 == v2
 *  - positivo si v1 > v2
 */
export function compareSemver(v1: string, v2: string): number {
  const parts1 = v1.replace(/^v/i, '').split('.').map(n => parseInt(n, 10) || 0);
  const parts2 = v2.replace(/^v/i, '').split('.').map(n => parseInt(n, 10) || 0);
  const maxLen = Math.max(parts1.length, parts2.length);

  for (let i = 0; i < maxLen; i++) {
    const num1 = parts1[i] ?? 0;
    const num2 = parts2[i] ?? 0;
    if (num1 > num2) return 1;
    if (num1 < num2) return -1;
  }
  return 0;
}

/**
 * Compara dos cadenas de versiones de despliegue completas (b:X.Y.Z | f: A.B.C).
 * Ordena considerando backend primero y luego frontend.
 */
export function compareDeployVersions(v1: string, v2: string): number {
  const p1 = parseDeployVersion(v1);
  const p2 = parseDeployVersion(v2);

  if (p1.backend && p2.backend) {
    const cmpB = compareSemver(p1.backend, p2.backend);
    if (cmpB !== 0) return cmpB;
  }

  if (p1.frontend && p2.frontend) {
    const cmpF = compareSemver(p1.frontend, p2.frontend);
    if (cmpF !== 0) return cmpF;
  }

  return v1.localeCompare(v2);
}

/**
 * Normaliza una cadena de despliegue a formato estándar: "b:X.Y.Z | f: A.B.C" si es posible
 */
export function formatDeployVersion(parsed: ParsedDeployVersion): string {
  if (parsed.backend && parsed.frontend) {
    return `b:${parsed.backend} | f: ${parsed.frontend}`;
  }
  return parsed.raw;
}

/**
 * Comprueba si una versión de ticket está entre fromVersion y toVersion.
 * Si no se pueden extraer semvers de ambas partes, evalúa inclusión o igualdad de texto raw.
 */
export function isVersionInRange(
  ticketVersionStr: string,
  fromVersionStr: string,
  toVersionStr: string
): boolean {
  if (!ticketVersionStr) return false;

  const tParsed = parseDeployVersion(ticketVersionStr);
  const fromParsed = parseDeployVersion(fromVersionStr);
  const toParsed = parseDeployVersion(toVersionStr);

  // Si tenemos frontend o backend parseables
  let backendOk = true;
  let frontendOk = true;
  let hasCheckedAny = false;

  if (tParsed.backend && fromParsed.backend && toParsed.backend) {
    hasCheckedAny = true;
    const minB = compareSemver(fromParsed.backend, toParsed.backend) <= 0 ? fromParsed.backend : toParsed.backend;
    const maxB = compareSemver(fromParsed.backend, toParsed.backend) <= 0 ? toParsed.backend : fromParsed.backend;
    backendOk = compareSemver(tParsed.backend, minB) >= 0 && compareSemver(tParsed.backend, maxB) <= 0;
  }

  if (tParsed.frontend && fromParsed.frontend && toParsed.frontend) {
    hasCheckedAny = true;
    const minF = compareSemver(fromParsed.frontend, toParsed.frontend) <= 0 ? fromParsed.frontend : toParsed.frontend;
    const maxF = compareSemver(fromParsed.frontend, toParsed.frontend) <= 0 ? toParsed.frontend : fromParsed.frontend;
    frontendOk = compareSemver(tParsed.frontend, minF) >= 0 && compareSemver(tParsed.frontend, maxF) <= 0;
  }

  if (hasCheckedAny) {
    return backendOk && frontendOk;
  }

  // Fallback: si son cadenas raw
  const tNorm = ticketVersionStr.trim().toLowerCase();
  const fNorm = fromVersionStr.trim().toLowerCase();
  const toNorm = toVersionStr.trim().toLowerCase();

  return tNorm === fNorm || tNorm === toNorm;
}

