import React from 'react';
import {
  FileSpreadsheet,
  FileText,
  FileArchive,
  FileCode,
  File,
  LucideIcon
} from 'lucide-react';

export interface FileTypeInfo {
  icon: LucideIcon;
  color: string;
  bgLight: string;
  label: string;
}

/**
 * Resolves file icon, badge label and color theme based on file name or mime type.
 */
export function getFileTypeInfo(fileName?: string, mimeType?: string): FileTypeInfo {
  const name = (fileName || '').toLowerCase();
  const ext = name.includes('.') ? name.split('.').pop() || '' : '';
  const mime = (mimeType || '').toLowerCase();

  // Excel / Spreadsheets
  if (
    ['xlsx', 'xls', 'csv', 'ods'].includes(ext) ||
    mime.includes('spreadsheet') ||
    mime.includes('excel') ||
    mime.includes('csv')
  ) {
    return {
      icon: FileSpreadsheet,
      color: '#16a34a', // Excel Emerald Green
      bgLight: '#f0fdf4',
      label: ext ? ext.toUpperCase() : 'XLS'
    };
  }

  // Word / Text documents
  if (
    ['doc', 'docx', 'odt', 'rtf'].includes(ext) ||
    mime.includes('word') ||
    mime.includes('officedocument.wordprocessingml')
  ) {
    return {
      icon: FileText,
      color: '#2563eb', // Word Royal Blue
      bgLight: '#eff6ff',
      label: ext ? ext.toUpperCase() : 'DOC'
    };
  }

  // PDF
  if (ext === 'pdf' || mime.includes('pdf')) {
    return {
      icon: FileText,
      color: '#dc2626', // Adobe Crimson Red
      bgLight: '#fef2f2',
      label: 'PDF'
    };
  }

  // Archives / Compressed
  if (['zip', 'rar', '7z', 'tar', 'gz', 'bz2'].includes(ext) || mime.includes('zip') || mime.includes('compressed')) {
    return {
      icon: FileArchive,
      color: '#d97706', // Amber / Orange
      bgLight: '#fffbeb',
      label: ext ? ext.toUpperCase() : 'ZIP'
    };
  }

  // Code / Markup / Config
  if (
    ['json', 'xml', 'js', 'ts', 'tsx', 'jsx', 'html', 'css', 'py', 'sql', 'yaml', 'yml'].includes(ext) ||
    mime.includes('json') ||
    mime.includes('javascript') ||
    mime.includes('xml')
  ) {
    return {
      icon: FileCode,
      color: '#7c3aed', // Purple
      bgLight: '#f5f3ff',
      label: ext ? ext.toUpperCase() : 'CODE'
    };
  }

  // Generic Plain Text
  if (ext === 'txt' || mime.startsWith('text/')) {
    return {
      icon: FileText,
      color: '#475569',
      bgLight: '#f8fafc',
      label: 'TXT'
    };
  }

  // Default fallback
  return {
    icon: File,
    color: '#64748b',
    bgLight: '#f8fafc',
    label: ext ? ext.toUpperCase().slice(0, 4) : 'FILE'
  };
}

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
