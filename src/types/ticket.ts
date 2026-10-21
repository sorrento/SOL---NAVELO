export type TicketCategory = 'bug' | 'feature' | 'support';
export type TicketPriority = 'normal' | 'high' | 'urgent';

export type TicketStatus = 
  | 'abierto'
  | 'en_revision'
  | 'requiere_info'
  | 'validar_usuario'
  | 'resuelto'
  | 'cerrado';

export interface TicketAttachment {
  id: string;
  name: string;
  url: string;
  storagePath: string;
  type: string;
  size: number;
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
  createdAt: string;
}

export interface CompanyItem {
  id: string;
  name: string;
  createdAt: string;
}

export interface Ticket {
  id: string;
  title: string;
  description: string;
  category: TicketCategory;
  priority: TicketPriority;
  status: TicketStatus;
  
  // Company / Product / App
  companyName?: string;
  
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
  lastActorRole?: 'user' | 'dev';
  lastActorName?: string;
  lastActorEmail?: string;
  lastActivityAt?: string;
  lastActivityType?: 'created' | 'comment' | 'status_change';
  lastUpdatedByEmail?: string;
  statusChangeCommentId?: string;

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

  // Soft deletion / Archiving
  archived?: boolean;
  archivedAt?: string;
  archivedBy?: string;
  archivedByEmail?: string;
}

export const STATUS_CONFIG: Record<TicketStatus, {
  label: string;
  color: string;
  bg: string;
  border: string;
  iconName: 'inbox' | 'search' | 'helpCircle' | 'userCheck' | 'checkCircle' | 'archive';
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
  validar_usuario: {
    label: 'User Validation',
    color: '#16a34a',
    bg: '#f0fdf4',
    border: '#bbf7d0',
    iconName: 'userCheck'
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
