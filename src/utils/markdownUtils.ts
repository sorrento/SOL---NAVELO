/**
 * Normaliza y sanea texto Markdown antes de enviarlo a ReactMarkdown.
 * Transforma comandos de flechas y símbolos comunes (LaTeX o pseudo-Markdown)
 * en caracteres Unicode legibles (ej: $\rightarrow$ -> →).
 */
export function formatMarkdownArrows(text: string): string {
  if (!text) return '';

  return text
    // 1. Flechas y símbolos LaTeX comunes con o sin delimitadores de dólar
    .replace(/\$?\\(rightarrow|longrightarrow|to)\b\$?/gi, '→')
    .replace(/\$?\\(leftarrow|longleftarrow)\b\$?/gi, '←')
    .replace(/\$?\\(leftrightarrow|longleftrightarrow)\b\$?/gi, '↔')
    .replace(/\$?\\(Rightarrow|Longrightarrow)\b\$?/gi, '⇒')
    .replace(/\$?\\(Leftarrow|Longleftarrow)\b\$?/gi, '⇐')
    .replace(/\$?\\(Leftrightarrow|Longleftrightarrow)\b\$?/gi, '⇔')
    .replace(/\$?\\(uparrow)\b\$?/gi, '↑')
    .replace(/\$?\\(downarrow)\b\$?/gi, '↓')
    .replace(/\$?\\(Uparrow)\b\$?/gi, '⇑')
    .replace(/\$?\\(Downarrow)\b\$?/gi, '⇓')
    // 2. Variantes escritas comúnmente en prompts o notas
    .replace(/\\(rarr)\b/gi, '→')
    .replace(/\\(larr)\b/gi, '←');
}
