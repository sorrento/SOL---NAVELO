import { Role } from './user';

export type TicketCategory = 'maintenance' | 'spare_parts' | 'provisions';
export type TicketPriority = 'normal' | 'high' | 'urgent';

export type TicketStatus =
  | 'submitted'
  | 'needs_info'
  | 'tech_review'
  | 'quote_approval'
  | 'in_execution'
  | 'captain_validation'
  | 'closed'
  | 'rejected';

export type WaitingForRole = 'captain' | 'owner' | 'tech' | 'none';

export interface QuoteOption {
  id: string;
  supplier: string;
  amount: number;
  currency: 'USD' | 'EUR' | 'GBP' | string;
  leadTime?: string;
  notes?: string;
  attachmentUrl?: string;
  attachmentName?: string;
  submittedBy: string;
  submittedAt: string;
  status: 'pending' | 'approved' | 'rejected';
}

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
  targetRole?: 'captain' | 'owner';
  understandingMarkdown: string;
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
  authorRole: Role;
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

  // Vessel / Tugboat (companyName kept as alias for compatibility)
  vesselName?: string;
  companyName?: string;
  subSection?: string;

  // Routing preference at creation
  initialTarget?: 'owner' | 'tech';

  // Author
  authorId: string;
  authorName: string;
  authorEmail: string;

  // Assigned Tech Superintendent
  assignedDevId?: string;
  assignedDevName?: string;

  // Main multimedia (60s vessel video, photos)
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
  creationMethod?: 'video_upload' | 'note_image_voice' | 'screen_recording';
  aiProcessed?: boolean;
  aiModel?: string;

  // Multi-currency Quotes & Owner Approval
  quotes?: QuoteOption[];
  approvedQuoteId?: string;
  rejectionReason?: string;

  // 3-Way "Who Has the Ball" & Activity tracking
  waitingFor?: WaitingForRole;
  lastActorRole?: Role;
  lastActorName?: string;
  lastActorEmail?: string;
  lastActivityAt?: string;
  lastActivityType?: 'created' | 'comment' | 'status_change' | 'quote';
  lastUpdatedByEmail?: string;
  statusChangeCommentId?: string;

  // Clarifications & Requirements
  activeClarification?: ClarificationRequest;

  // Metadata
  commentCount?: number;
  createdAt: string;
  updatedAt: string;

  // SLA & Ownership Milestones
  takenAt?: string;
  firstResolvedAt?: string;
  finalResolvedAt?: string;
  clientWaitTimeMs?: number;
  clientEnteredAt?: string;
  lastClientReminderSentAt?: string;

  // Tech Review Time Tracking
  inReviewSegments?: InReviewSegment[];
  inReviewPaused?: boolean;
  inReviewPausedAt?: string;
  inReviewTotalMs?: number;

  // Soft deletion / Archiving
  archived?: boolean;
  archivedAt?: string;
  archivedBy?: string;
  archivedByEmail?: string;
}

export const CATEGORY_CONFIG: Record<TicketCategory, {
  label: string;
  shortLabel: string;
  color: string;
  bg: string;
  border: string;
}> = {
  maintenance: {
    label: 'Maintenance / Repair',
    shortLabel: 'Maintenance',
    color: '#0369a1',
    bg: '#e0f2fe',
    border: '#bae6fd'
  },
  spare_parts: {
    label: 'Spare Parts',
    shortLabel: 'Spare Parts',
    color: '#7c3aed',
    bg: '#f5f3ff',
    border: '#ddd6fe'
  },
  provisions: {
    label: 'Provisions',
    shortLabel: 'Provisions',
    color: '#059669',
    bg: '#ecfdf5',
    border: '#a7f3d0'
  }
};

export const STATUS_CONFIG: Record<TicketStatus, {
  label: string;
  color: string;
  bg: string;
  border: string;
  iconName: 'inbox' | 'search' | 'helpCircle' | 'packageCheck' | 'userCheck' | 'checkCircle' | 'archive' | 'layers';
}> = {
  submitted: {
    label: 'New Request',
    color: '#0284c7',
    bg: '#f0f9ff',
    border: '#bae6fd',
    iconName: 'inbox'
  },
  needs_info: {
    label: 'Needs Info',
    color: '#dc2626',
    bg: '#fef2f2',
    border: '#fecaca',
    iconName: 'helpCircle'
  },
  tech_review: {
    label: 'In Technical Review',
    color: '#d97706',
    bg: '#fffbeb',
    border: '#fde68a',
    iconName: 'search'
  },
  quote_approval: {
    label: 'Pending Owner Approval',
    color: '#7c3aed',
    bg: '#f5f3ff',
    border: '#ddd6fe',
    iconName: 'layers'
  },
  in_execution: {
    label: 'Approved / In Progress',
    color: '#2563eb',
    bg: '#eff6ff',
    border: '#bfdbfe',
    iconName: 'packageCheck'
  },
  captain_validation: {
    label: 'Pending Captain Sign-off',
    color: '#16a34a',
    bg: '#f0fdf4',
    border: '#bbf7d0',
    iconName: 'userCheck'
  },
  closed: {
    label: 'Closed',
    color: '#475569',
    bg: '#f8fafc',
    border: '#e2e8f0',
    iconName: 'checkCircle'
  },
  rejected: {
    label: 'Rejected',
    color: '#991b1b',
    bg: '#fef2f2',
    border: '#fecaca',
    iconName: 'archive'
  }
};
