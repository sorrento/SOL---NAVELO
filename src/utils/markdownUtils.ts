/**
 * Normaliza y sanea texto Markdown antes de enviarlo a ReactMarkdown.
 * Transforma comandos de flechas y símbolos comunes (LaTeX o pseudo-Markdown)
 * en caracteres Unicode legibles (ej: $\rightarrow$ -> →).
 */
export function formatMarkdownArrows(text: string): string {
  if (!text) return '';

  return text
    // 1. Flechas y símbolos LaTeX comunes con o sin delimitadores de dólar
    .replace(/\$?\\(rightarrow|longrightarrow|to)\b\$?/g, '→')
    .replace(/\$?\\(leftarrow|longleftarrow)\b\$?/g, '←')
    .replace(/\$?\\(leftrightarrow|longleftrightarrow)\b\$?/g, '↔')
    .replace(/\$?\\(Rightarrow|Longrightarrow)\b\$?/g, '⇒')
    .replace(/\$?\\(Leftarrow|Longleftarrow)\b\$?/g, '⇐')
    .replace(/\$?\\(Leftrightarrow|Longleftrightarrow)\b\$?/g, '⇔')
    .replace(/\$?\\(uparrow)\b\$?/g, '↑')
    .replace(/\$?\\(downarrow)\b\$?/g, '↓')
    .replace(/\$?\\(Uparrow)\b\$?/g, '⇑')
    .replace(/\$?\\(Downarrow)\b\$?/g, '⇓')
    // 2. Variantes escritas comúnmente en prompts o notas
    .replace(/\\(rarr)\b/gi, '→')
    .replace(/\\(larr)\b/gi, '←');
}
