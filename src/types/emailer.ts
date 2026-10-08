export type EmailerStatusLight = 'green' | 'yellow' | 'red';

export interface EmailerStatusBullet {
  title: string;
  description: string;
}

export interface EmailerExpectedAction {
  action: string;
  dueDate?: string;
  owner?: string;
}

export type MilestoneStatus = 'completed' | 'in_progress' | 'delayed' | 'pending';
export type DelayOwnerType = 'third_party' | 'client' | 'npr';

export interface ProjectMilestone {
  id: string;
  title: string; // ej: "Hito 1: Maqueta y Diseño"
  targetDate: string; // ej: "Semana 2 (10 Sep)"
  revisedDate?: string; // ej: "Semana 5 (30 Sep)" si hay retraso
  status: MilestoneStatus;
  delayOwner?: DelayOwnerType;
  delayOwnerName?: string; // ej: "ERP Visual Trans", "Equipo Cliente", "NPR Dev"
  delayReason?: string; // ej: "Demora en entrega de credenciales API"
}

export interface EmailerReportSections {
  statusLight: EmailerStatusLight;
  statusMessage: string; // ej: "Todo OK", "Poner atención", "Atención requerida"
  subject: string;
  abstract: string;
  milestones?: ProjectMilestone[]; // Timeline del proyecto
  statusBullets: EmailerStatusBullet[];
  expectedActions: EmailerExpectedAction[];
  blockers: string[];
  pastWeekWork: string[];
  nextWeekWork: string[];
  scheduleDeviations: string[];
}

export interface EmailerClient {
  id: string;
  companyName: string;
  clientName: string;
  recipientEmails: string[];
  notes?: string;
  milestones?: ProjectMilestone[]; // Hitos guardados en la ficha de la empresa
  lastReportSentAt?: string; // ISO date string
  lastReportSubject?: string;
  lastReportHtml?: string;
  lastReportSections?: EmailerReportSections;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
}

export interface EmailerReport {
  id: string;
  clientId: string;
  companyName: string;
  clientName: string;
  recipientEmails: string[];
  sections: EmailerReportSections;
  htmlContent: string;
  rawInputNotes?: string;
  sentBy: string; // user email (ej: brain@npr.cl)
  senderName?: string;
  sendCopy?: boolean; // Si true, envía copia CCO al remitente
  resendDispatched?: boolean;
  resendMessageId?: string;
  createdAt: string;
}

// Lista autorizada de correos con acceso al módulo
export const EMAILER_AUTHORIZED_EMAILS = [
  'brain@npr.cl',
  'bladerunner@npr.cl',
  'boss@npr.cl'
] as const;

export function isUserAuthorizedForEmailer(email?: string | null): boolean {
  if (!email) return false;
  const clean = email.toLowerCase().trim();
  return EMAILER_AUTHORIZED_EMAILS.some((auth) => auth.toLowerCase() === clean);
}
