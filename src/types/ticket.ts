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
  authorRole: 'user' | 'dev';
  content: string; // Markdown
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
  
  // Empresa / Producto / App
  companyName?: string;
  
  // Autor
  authorId: string;
  authorName: string;
  authorEmail: string;
  
  // Asignado
  assignedDevId?: string;
  assignedDevName?: string;
  
  // Multimedia principal
  videoUrl?: string;
  videoStoragePath?: string;
  clipDuration?: number;
  clipSize?: number;
  imageUrl?: string;
  imageStoragePath?: string;
  
  // Múltiples capturas y archivos adjuntos
  attachments?: TicketAttachment[];
  
  // Audio dictado
  audioUrl?: string;
  audioStoragePath?: string;
  audioDuration?: number;
  
  // Inteligencia Artificial & Transcripción
  transcription?: string;
  rawInputText?: string;
  creationMethod?: 'screen_recording' | 'note_image_voice';
  aiProcessed?: boolean;
  aiModel?: string;
  
  // Metadatos
  commentCount?: number;
  createdAt: string;
  updatedAt: string;
}

export const STATUS_CONFIG: Record<TicketStatus, {
  label: string;
  color: string;
  bg: string;
  border: string;
  iconName: 'inbox' | 'search' | 'helpCircle' | 'userCheck' | 'checkCircle' | 'archive';
}> = {
  abierto: {
    label: 'Abierto',
    color: '#0284c7',
    bg: '#f0f9ff',
    border: '#bae6fd',
    iconName: 'inbox'
  },
  en_revision: {
    label: 'En Revisión',
    color: '#d97706',
    bg: '#fffbeb',
    border: '#fde68a',
    iconName: 'search'
  },
  requiere_info: {
    label: 'Requiere Info',
    color: '#dc2626',
    bg: '#fef2f2',
    border: '#fecaca',
    iconName: 'helpCircle'
  },
  validar_usuario: {
    label: 'Validar Usuario',
    color: '#16a34a',
    bg: '#f0fdf4',
    border: '#bbf7d0',
    iconName: 'userCheck'
  },
  resuelto: {
    label: 'Resuelto',
    color: '#059669',
    bg: '#ecfdf5',
    border: '#a7f3d0',
    iconName: 'checkCircle'
  },
  cerrado: {
    label: 'Cerrado',
    color: '#475569',
    bg: '#f8fafc',
    border: '#e2e8f0',
    iconName: 'archive'
  }
};
