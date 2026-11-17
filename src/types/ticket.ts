export type TicketCategory = 'bug' | 'feature' | 'support';
export type TicketPriority = 'normal' | 'high' | 'urgent';

export type TicketStatus = 
  | 'abierto'
  | 'en_revision'
  | 'requiere_info'
  | 'pendiente_despliegue'
  | 'validar_usuario'
  | 'resuelto'
  | 'cerrado'
  | 'backlog';

export interface TicketAttachment {
  id: string;
  name: string;
  url: string;
  storagePath: string;
  type: string;
  size: number;
}

export interface TicketChecklistItem {
  id: string;
  text: string;
  completed: boolean;
  completedAt?: string;
  completedBy?: string;
}

export interface ClarificationQuestion {
  id: string;
  question: string;
  answer?: string;
  answeredAt?: string;
}

export interface ClarificationRequest {
  id: string;
  ticketId: string;
  devId: string;
  devName: string;
  devEmail?: string;
  understandingMarkdown: string; // Explicación amplia de lo que se entendió
  questions: ClarificationQuestion[];
  status: 'pending' | 'answered';
  createdAt: string;
  answeredAt?: string;
  answeredBy?: string;
  answeredByEmail?: string;
}

export interface TicketComment {
  id: string;
  ticketId: string;
  authorId: string;
  authorName: string;
  authorEmail?: string;
  authorRole: 'user' | 'dev';
  content: string; // Markdown
  attachments?: TicketAttachment[];
  statusChange?: {
    from: TicketStatus;
    to: TicketStatus;
  };
  suppressEmail?: boolean;
  clarificationRequest?: ClarificationRequest;
  createdAt: string;
}

export interface CompanyItem {
  id: string;
  name: string;
  createdAt: string;
}

export interface InReviewSegment {
  startedAt: string;
  endedAt?: string;
  capped?: boolean;
  source?: 'live' | 'backfill';
}

export interface Ticket {
  id: string;
  title: string;
  description: string;
  category: TicketCategory;
  priority: TicketPriority;
  status: TicketStatus;
  isUserUrgent?: boolean;
  
  // Company / Product / App
  companyName?: string;
  subSection?: string;
  
  // Author
  authorId: string;
  authorName: string;
  authorEmail: string;
  
  // Assigned
  assignedDevId?: string;
  assignedDevName?: string;
  
  // Main multimedia
  videoUrl?: string;
  videoStoragePath?: string;
  clipDuration?: number;
  clipSize?: number;
  imageUrl?: string;
  imageStoragePath?: string;
  
  // Attachments
  attachments?: TicketAttachment[];

  // Checklist / Sub-tasks
  checklist?: TicketChecklistItem[];
  
  // Audio dictation
  audioUrl?: string;
  audioStoragePath?: string;
  audioDuration?: number;
  
  // AI & Transcription
  transcription?: string;
  rawInputText?: string;
  creationMethod?: 'screen_recording' | 'note_image_voice';
  aiProcessed?: boolean;
  aiModel?: string;
  
  // Activity tracking & Actors
  waitingFor?: 'user' | 'dev';
  lastActorRole?: 'user' | 'dev';
  lastActorName?: string;
  lastActorEmail?: string;
  lastActivityAt?: string;
  lastActivityType?: 'created' | 'comment' | 'status_change';
  lastUpdatedByEmail?: string;
  statusChangeCommentId?: string;

  // Clarifications & Requirements (RFC)
  activeClarification?: ClarificationRequest;

  // Metadata
  commentCount?: number;
  createdAt: string;
  updatedAt: string;

  // SLA Tracking Milestones & Client Wait Tracking
  takenAt?: string;           // Primer momento en que pasa a en_revision o dev interactúa
  firstResolvedAt?: string;   // Primer momento en que pasa a validar_usuario o resuelto
  finalResolvedAt?: string;   // Momento en que queda en resuelto o cerrado definitivo
  clientWaitTimeMs?: number;  // Tiempo acumulado en manos del cliente (ms)
  clientEnteredAt?: string;   // Momento en que entró al estado de espera del cliente
  lastClientReminderSentAt?: string; // Timestamp de último recordatorio enviado al cliente

  // In Review Time Tracking (Dev hours)
  inReviewSegments?: InReviewSegment[];
  inReviewPaused?: boolean;
  inReviewPausedAt?: string;
  inReviewTotalMs?: number;

  // Soft deletion / Archiving
  archived?: boolean;
  archivedAt?: string;
  archivedBy?: string;
  archivedByEmail?: string;

  // Batch Deployment
  batchDeployId?: string;
  deployVersion?: string;
  suppressIndividualEmail?: boolean;
  suppressEmail?: boolean;

  // Antigravity AI
  antigravityConversationId?: string;
}

export const STATUS_CONFIG: Record<TicketStatus, {
  label: string;
  color: string;
  bg: string;
  border: string;
  iconName: 'inbox' | 'search' | 'helpCircle' | 'packageCheck' | 'userCheck' | 'checkCircle' | 'archive' | 'layers';
}> = {
  abierto: {
    label: 'Open',
    color: '#0284c7',
    bg: '#f0f9ff',
    border: '#bae6fd',
    iconName: 'inbox'
  },
  en_revision: {
    label: 'In Review',
    color: '#d97706',
    bg: '#fffbeb',
    border: '#fde68a',
    iconName: 'search'
  },
  requiere_info: {
    label: 'Needs Info',
    color: '#dc2626',
    bg: '#fef2f2',
    border: '#fecaca',
    iconName: 'helpCircle'
  },
  pendiente_despliegue: {
    label: 'Ready to Deploy',
    color: '#7c3aed',
    bg: '#f5f3ff',
    border: '#ddd6fe',
    iconName: 'packageCheck'
  },
  validar_usuario: {
    label: 'User Validation',
    color: '#16a34a',
    bg: '#f0fdf4',
    border: '#bbf7d0',
    iconName: 'userCheck'
  },
  backlog: {
    label: 'Backlog',
    color: '#64748b',
    bg: '#f8fafc',
    border: '#cbd5e1',
    iconName: 'layers'
  },
  resuelto: {
    label: 'Resolved',
    color: '#059669',
    bg: '#ecfdf5',
    border: '#a7f3d0',
    iconName: 'checkCircle'
  },
  cerrado: {
    label: 'Closed',
    color: '#475569',
    bg: '#f8fafc',
    border: '#e2e8f0',
    iconName: 'archive'
  }
};
