export type Role = 'user' | 'dev' | 'admin';

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  companyName?: string;
  isAgent?: boolean;
  apiKeyId?: string;
  permissions?: string[];
}

export interface ApiKeyDoc {
  id: string;
  keyHash: string;
  prefix: string;
  userId: string;
  userEmail: string;
  userName: string;
  role: Role;
  companyName?: string;
  permissions: string[];
  isActive: boolean;
  name?: string;
  createdAt: string;
  lastUsedAt?: string;
}

export type TicketCategory = 'bug' | 'feature' | 'support';
export type TicketPriority = 'normal' | 'high' | 'urgent';
export type TicketStatus = 
  | 'abierto'
  | 'en_revision'
  | 'requiere_info'
  | 'validar_usuario'
  | 'resuelto'
  | 'cerrado'
  | 'backlog';

export interface TicketTask {
  id: string;
  title: string;
  completed: boolean;
  createdAt?: string;
  completedAt?: string;
  completedBy?: string;
}

export interface TicketComment {
  id: string;
  ticketId: string;
  authorId: string;
  authorName: string;
  authorEmail?: string;
  authorRole: Role;
  content: string;
  isInternal?: boolean;
  isAgent?: boolean;
  createdAt: string;
}

export interface Ticket {
  id: string;
  title: string;
  description: string;
  category: TicketCategory;
  priority: TicketPriority;
  status: TicketStatus;
  waitingFor?: 'user' | 'dev';
  companyName?: string;
  authorId: string;
  authorName: string;
  authorEmail: string;
  assignedDevId?: string;
  assignedDevName?: string;
  videoUrl?: string;
  imageUrl?: string;
  audioUrl?: string;
  tasks?: TicketTask[];
  isArchived?: boolean;
  archivedAt?: string;
  antigravityConversationId?: string;
  createdAt: string;
  updatedAt: string;
}
