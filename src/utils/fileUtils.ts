/**
 * Downloads a file cleanly without opening an empty tab/window.
 * Fetches as blob when possible to bypass cross-origin browser navigation issues.
 */
export async function downloadFileCleanly(url: string, fileName: string): Promise<void> {
  try {
    const response = await fetch(url, { mode: 'cors' });
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    const blob = await response.blob();
    const blobUrl = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = fileName || 'download';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(blobUrl);
  } catch {
    // Fallback: direct invisible iframe/anchor trigger without target="_blank"
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName || 'download';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }
}

/**
 * Copies an image from a URL to the clipboard as PNG.
 */
export async function copyImageToClipboard(imageUrl: string): Promise<void> {
  // 1. Descargar el archivo de imagen directamente (habilitado por CORS en el bucket)
  const res = await fetch(imageUrl);
  if (!res.ok) {
    throw new Error(`Error HTTP ${res.status} al descargar imagen.`);
  }
  const sourceBlob = await res.blob();

  // 2. Normalizar a PNG (el portapapeles del navegador exige estrictamente image/png)
  let pngBlob: Blob | null = null;
  if (sourceBlob.type === 'image/png') {
    pngBlob = sourceBlob;
  } else {
    const imgBitmap = await createImageBitmap(sourceBlob);
    const canvas = document.createElement('canvas');
    canvas.width = imgBitmap.width;
    canvas.height = imgBitmap.height;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(imgBitmap, 0, 0);
      pngBlob = await new Promise<Blob | null>((resolve) => {
        canvas.toBlob((b) => resolve(b), 'image/png');
      });
    }
  }

  if (!pngBlob) {
    throw new Error('No se pudo convertir la imagen a formato PNG.');
  }

  // 3. Escribir imagen binaria PNG en el portapapeles
  await navigator.clipboard.write([
    new ClipboardItem({
      'image/png': pngBlob
    })
  ]);
}
