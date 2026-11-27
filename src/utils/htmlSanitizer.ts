import DOMPurify from 'dompurify';

const HTML_ESCAPE_MAP: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
};

/**
 * Escapa caracteres especiales HTML para evitar inyección en plantillas.
 */
export function escapeHtml(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value).replace(/[&<>"']/g, ch => HTML_ESCAPE_MAP[ch] || ch);
}

/**
 * Sanitiza HTML arbitrario con DOMPurify antes de renderizarlo en el DOM.
 */
export function sanitizeHtml(html: string): string {
  return DOMPurify.sanitize(html);
}

/**
 * Escapa HTML, convierte **negrita** a <strong> y sanitiza el resultado.
 */
export function formatSafeBoldMarkdown(text: string, strongAttrs = ''): string {
  if (!text) return '';
  const escaped = escapeHtml(text);
  const openTag = strongAttrs ? `<strong ${strongAttrs}>` : '<strong>';
  const withBold = escaped.replace(/\*\*(.*?)\*\*/g, `${openTag}$1</strong>`);
  return DOMPurify.sanitize(withBold);
}
