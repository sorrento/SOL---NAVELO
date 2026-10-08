import { useState, useCallback } from 'react';

export function useRichClipboard() {
  const [copied, setCopied] = useState(false);

  const copyHtmlToClipboard = useCallback(async (htmlContent: string, plainTextFallback: string): Promise<boolean> => {
    try {
      if (typeof window !== 'undefined' && 'clipboard' in navigator && (window as any).ClipboardItem) {
        const htmlBlob = new Blob([htmlContent], { type: 'text/html' });
        const textBlob = new Blob([plainTextFallback], { type: 'text/plain' });

        const item = new (window as any).ClipboardItem({
          'text/html': htmlBlob,
          'text/plain': textBlob
        });

        await navigator.clipboard.write([item]);
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
        return true;
      } else {
        // Fallback para navegadores antiguos
        await navigator.clipboard.writeText(plainTextFallback);
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
        return true;
      }
    } catch (err) {
      console.warn('Fallo al copiar HTML enriquecido, intentando fallback a texto plano:', err);
      try {
        await navigator.clipboard.writeText(plainTextFallback);
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
        return true;
      } catch (fallbackErr) {
        console.error('Error total en portapapeles:', fallbackErr);
        return false;
      }
    }
  }, []);

  return { copied, copyHtmlToClipboard };
}
