export interface QuestionnaireOption {
  title: string;
  description?: string;
  recommended?: boolean;
}

export interface QuestionnaireAttachment {
  id: string;
  name: string;
  url: string;
  storagePath: string;
  size?: number;
  type?: string;
  createdAt: string;
}

export interface QuestionAnswer {
  selectedOptionIndex?: number | 'custom' | null;
  selectedOptionIndices?: number[];
  customText?: string;
  clarification?: string;
  attachments?: QuestionnaireAttachment[];
  answeredAt?: string;
}

export interface QuestionnaireQuestion {
  id: string | number;
  module?: string; // Ej: "Arquitectura & Core"
  phase?: string; // Compatibilidad con cuestionarios previos
  category: string;
  question: string;
  allowCustom?: boolean;
  options: QuestionnaireOption[];
}

export type QuestionnaireStatus = 'draft' | 'published' | 'completed' | 'archived';

export interface Questionnaire {
  id: string; // Firestore document ID
  token: string; // Public token for client access
  title: string;
  company: string;
  description?: string;
  status: QuestionnaireStatus;
  questions: QuestionnaireQuestion[];
  answers: Record<string, QuestionAnswer>; // Keyed by question id
  createdAt: string;
  updatedAt: string;
  lastActivityAt?: string;
  createdBy?: {
    uid: string;
    email: string;
    name?: string;
  };
}

export interface QuestionnaireImportJson {
  title?: string;
  company?: string;
  description?: string;
  questions: Array<{
    id?: string | number;
    module?: string;
    phase?: string;
    category?: string;
    question: string;
    allowCustom?: boolean;
    options?: Array<{
      title: string;
      description?: string;
      recommended?: boolean;
    }>;
  }>;
}

