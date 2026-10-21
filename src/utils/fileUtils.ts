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
