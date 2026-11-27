import dns from 'dns/promises';
import net from 'net';
import { HttpError } from './errors.js';

const DEFAULT_ALLOWED_HOSTS = new Set([
  'firebasestorage.googleapis.com',
  'storage.googleapis.com'
]);

function getAllowedHosts(): Set<string> {
  const extra = process.env.ALLOWED_PROXY_HOSTS
    ? process.env.ALLOWED_PROXY_HOSTS.split(',').map(h => h.trim().toLowerCase()).filter(Boolean)
    : [];
  return new Set([...DEFAULT_ALLOWED_HOSTS, ...extra]);
}

function isPrivateOrReservedIpv4(ip: string): boolean {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some(n => Number.isNaN(n) || n < 0 || n > 255)) return true;
  const [a, b] = parts;

  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
  if (a === 127) return true; // 127.0.0.0/8 loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local / metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a >= 224) return true; // multicast & reserved
  return false;
}

function isPrivateOrReservedIp(ip: string): boolean {
  const version = net.isIP(ip);
  if (version === 4) {
    return isPrivateOrReservedIpv4(ip);
  }
  if (version === 6) {
    const normalized = ip.toLowerCase();
    if (normalized === '::' || normalized === '::1') return true;
    if (normalized.startsWith('fe80:') || normalized.startsWith('fc') || normalized.startsWith('fd')) return true;
    if (normalized.startsWith('ff')) return true; // multicast
    if (normalized.startsWith('::ffff:')) {
      return isPrivateOrReservedIpv4(normalized.slice('::ffff:'.length));
    }
    return false;
  }
  return true;
}

export interface SafeFetchResult {
  buffer: Buffer;
  contentType: string;
}

/**
 * Descarga un recurso remoto validando allowlist de hosts, DNS anti-SSRF,
 * bloqueo de redirecciones, timeout y límite de tamaño.
 */
export async function fetchSafeRemoteAsset(
  rawUrl: string,
  options: { maxBytes?: number; timeoutMs?: number; requireImageContentType?: boolean } = {}
): Promise<SafeFetchResult> {
  const maxBytes = options.maxBytes ?? 15 * 1024 * 1024;
  const timeoutMs = options.timeoutMs ?? 10000;

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(rawUrl);
  } catch {
    throw new HttpError(400, 'BadRequest', 'URL inválida.');
  }

  if (parsedUrl.protocol !== 'https:') {
    throw new HttpError(403, 'Forbidden', 'Solo se permiten URLs con protocolo HTTPS.');
  }

  const hostname = parsedUrl.hostname.toLowerCase();
  if (!getAllowedHosts().has(hostname)) {
    throw new HttpError(403, 'Forbidden', 'Host remoto no permitido.');
  }

  if (net.isIP(hostname) !== 0 && isPrivateOrReservedIp(hostname)) {
    throw new HttpError(403, 'Forbidden', 'Dirección IP no permitida.');
  }

  const resolved = await dns.lookup(hostname, { all: true });
  if (!resolved || resolved.length === 0 || resolved.some(entry => isPrivateOrReservedIp(entry.address))) {
    throw new HttpError(403, 'Forbidden', 'Resolución DNS bloqueada por política de seguridad.');
  }

  const res = await fetch(parsedUrl.toString(), {
    redirect: 'manual',
    signal: AbortSignal.timeout(timeoutMs)
  });

  if (res.status >= 300 && res.status < 400) {
    throw new HttpError(403, 'Forbidden', 'Las redirecciones remotas no están permitidas.');
  }

  if (!res.ok) {
    throw new HttpError(502, 'BadGateway', 'No se pudo obtener el recurso remoto.');
  }

  const contentType = (res.headers.get('content-type') || 'application/octet-stream').split(';')[0].trim().toLowerCase();
  if (options.requireImageContentType && !contentType.startsWith('image/')) {
    throw new HttpError(400, 'BadRequest', 'El recurso remoto no es una imagen válida.');
  }

  const contentLengthHeader = res.headers.get('content-length');
  if (contentLengthHeader) {
    const contentLength = Number(contentLengthHeader);
    if (!Number.isNaN(contentLength) && contentLength > maxBytes) {
      throw new HttpError(413, 'PayloadTooLarge', 'El recurso remoto excede el tamaño máximo permitido.');
    }
  }

  const arrayBuffer = await res.arrayBuffer();
  if (arrayBuffer.byteLength > maxBytes) {
    throw new HttpError(413, 'PayloadTooLarge', 'El recurso remoto excede el tamaño máximo permitido.');
  }

  return {
    buffer: Buffer.from(arrayBuffer),
    contentType
  };
}
