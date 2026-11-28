import { describe, expect, it, vi } from 'vitest';

vi.mock('dompurify', () => ({
  default: {
    sanitize: vi.fn((input: string) => input)
  }
}));

import DOMPurify from 'dompurify';
import {
  escapeHtml,
  formatSafeBoldMarkdown,
  sanitizeHtml
} from '../../src/utils/htmlSanitizer';

describe('escapeHtml', () => {
  it('escapa caracteres peligrosos HTML para prevenir XSS', () => {
    expect(escapeHtml('<script>alert("xss" & \'1\')</script>')).toBe(
      '&lt;script&gt;alert(&quot;xss&quot; &amp; &#39;1&#39;)&lt;/script&gt;'
    );
  });

  it('retorna cadena vacía para null/undefined y convierte números/booleanos', () => {
    expect(escapeHtml(null)).toBe('');
    expect(escapeHtml(undefined)).toBe('');
    expect(escapeHtml(42)).toBe('42');
    expect(escapeHtml(false)).toBe('false');
  });
});

describe('sanitizeHtml & formatSafeBoldMarkdown', () => {
  it('delega sanitizeHtml en DOMPurify.sanitize', () => {
    const out = sanitizeHtml('<p>Hola</p>');
    expect(DOMPurify.sanitize).toHaveBeenCalledWith('<p>Hola</p>');
    expect(out).toBe('<p>Hola</p>');
  });

  it('escapa HTML antes de convertir **negrita** a <strong> y sanitiza', () => {
    const out = formatSafeBoldMarkdown('Hola <img src=x> **mundo**!', 'class="b"');

    expect(out).toBe('Hola &lt;img src=x&gt; <strong class="b">mundo</strong>!');
    expect(DOMPurify.sanitize).toHaveBeenCalledWith(
      'Hola &lt;img src=x&gt; <strong class="b">mundo</strong>!'
    );
  });

  it('retorna vacío si el texto está vacío', () => {
    expect(formatSafeBoldMarkdown('')).toBe('');
  });
});
