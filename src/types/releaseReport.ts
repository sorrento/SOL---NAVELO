export interface ReleaseReport {
  id: string;
  projectName: string;
  fromVersion: string;
  toVersion: string;
  language: string; // 'es' | 'en' | etc.
  
  // Contenido generado por la IA
  summary: string; // Resumen ejecutivo
  improvements: string[]; // Lista de mejoras
  bugFixes: string[]; // Lista de bugs resueltos
  otherChanges?: string[]; // Otros cambios o notas técnicas
  markdownFull?: string; // Markdown formateado completo

  // Metadatos
  ticketIds: string[];
  ticketCount: number;
  pdfUrl?: string;
  pdfStoragePath?: string;
  
  createdBy: string;
  createdByEmail: string;
  createdAt: string;
}

export interface TicketVersionInfo {
  ticketId: string;
  title: string;
  category: string;
  description: string;
  deployVersion?: string;
  createdAt: string;
}

