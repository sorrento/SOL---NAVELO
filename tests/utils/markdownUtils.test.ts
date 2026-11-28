import { describe, expect, it } from 'vitest';
import { formatMarkdownArrows } from '../../src/utils/markdownUtils';

describe('formatMarkdownArrows', () => {
  it('retorna cadena vacía si el texto está vacío', () => {
    expect(formatMarkdownArrows('')).toBe('');
  });

  it('convierte flechas LaTeX con y sin delimitadores $ a caracteres Unicode', () => {
    const input = String.raw`A $\rightarrow$ B, C \leftarrow D, E $\Leftrightarrow$ F, G \Uparrow H, I \Downarrow J`;

    expect(formatMarkdownArrows(input)).toBe('A → B, C ← D, E ⇔ F, G ⇑ H, I ⇓ J');
  });

  it('convierte variantes cortas \\rarr y \\larr', () => {
    expect(formatMarkdownArrows(String.raw`Paso 1 \rarr Paso 2 \larr Paso 0`)).toBe(
      'Paso 1 → Paso 2 ← Paso 0'
    );
  });
});
