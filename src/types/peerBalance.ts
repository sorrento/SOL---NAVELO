export type PeerCurrency = 'EUR' | 'CLP';

export type PeerEntityId =
  | 'milenko'
  | 'julio'
  | 'ivan'
  | 'artbpo_cl'
  | 'npr_cl'
  | 'npr_eu'
  | string;

export interface PeerEntity {
  id: PeerEntityId;
  name: string;
  email?: string;
  category: 'person' | 'company';
  country: 'Chile' | 'España' | 'Internacional';
  defaultCurrency: PeerCurrency;
  color: string;
  avatarIcon: string;
  description?: string;
}

export interface PeerAuditLog {
  id: string;
  action: 'create' | 'update' | 'delete' | 'settle';
  performedBy: string; // user email o nombre (ej: brain@npr.cl)
  performedByName?: string;
  timestamp: string;
  details: string;
  previousData?: any;
  newData?: any;
}

export interface PeerTransaction {
  id: string;
  debtorId: PeerEntityId; // Quién debe (Paga o debe pagar)
  debtorName: string;
  creditorId: PeerEntityId; // A quién se le debe (Recibe o debe recibir)
  creditorName: string;
  amount: number; // Monto en la divisa original
  currency: PeerCurrency; // 'EUR' | 'CLP'
  exchangeRateAtDate?: number; // Valor 1 EUR en CLP a la fecha del registro (opcional)
  date: string; // YYYY-MM-DD
  reason: string; // Motivo / Concepto
  category?: 'reembolso' | 'adelanto' | 'servicios' | 'operacional' | 'prestamo' | 'otro';
  notes?: string;
  attachmentUrl?: string;
  isSettled?: boolean; // Si fue marcado como saldado
  settledAt?: string;
  settledBy?: string;
  createdAt: string;
  createdBy: string; // email del usuario
  createdByName?: string;
  updatedAt: string;
  updatedBy: string;
  updatedByName?: string;
  auditTrail: PeerAuditLog[];
}

export interface ExchangeRateInfo {
  rateEurToClp: number; // Ej: 1040.50
  date: string;
  source: string;
  lastUpdated: string;
  isCustom?: boolean;
  isFallback?: boolean;
  warning?: string;
}

export interface NettingPairBalance {
  entityAId: PeerEntityId;
  entityAName: string;
  entityBId: PeerEntityId;
  entityBName: string;
  
  // Total que A le debe a B en monedas originales
  aOwesB_EUR: number;
  aOwesB_CLP: number;
  
  // Total que B le debe a A en monedas originales
  bOwesA_EUR: number;
  bOwesA_CLP: number;
  
  // Neto consolidado en EUR y CLP (según la tasa del día)
  // Si netBalanceEur > 0: B le debe a A. Si < 0: A le debe a B.
  netBalanceEur: number;
  netBalanceClp: number;
  
  // Resumen legible del neteo
  summaryText: string;
  debtorId: PeerEntityId | null; // Quién debe tras el neteo
  creditorId: PeerEntityId | null; // Quién debe cobrar
  netAmountEur: number;
  netAmountClp: number;
}

export interface EntityPerspectiveSummary {
  entityId: PeerEntityId;
  entityName: string;
  totalOwedToMeEur: number;
  totalOwedToMeClp: number;
  totalIOweEur: number;
  totalIOweClp: number;
  netBalanceEur: number; // Positivo: a mi favor. Negativo: debo.
  netBalanceClp: number;
  balancesWithOthers: {
    otherEntityId: PeerEntityId;
    otherEntityName: string;
    theyOweMeEur: number;
    theyOweMeClp: number;
    iOweThemEur: number;
    iOweThemClp: number;
    netEur: number; // >0 ellos me deben, <0 yo les debo
    netClp: number;
    settlementProposal: string;
  }[];
}

// Lista de entidades predeterminadas
export const PEER_ENTITIES: PeerEntity[] = [
  {
    id: 'milenko',
    name: 'Milenko',
    email: 'brain@npr.cl',
    category: 'person',
    country: 'Chile',
    defaultCurrency: 'CLP',
    color: '#3b82f6',
    avatarIcon: '🧠',
    description: 'brain@npr.cl'
  },
  {
    id: 'julio',
    name: 'Julio',
    email: 'boss@npr.cl',
    category: 'person',
    country: 'Chile',
    defaultCurrency: 'CLP',
    color: '#8b5cf6',
    avatarIcon: '👑',
    description: 'boss@npr.cl'
  },
  {
    id: 'ivan',
    name: 'Iván',
    email: 'bladerunner@npr.cl',
    category: 'person',
    country: 'Chile',
    defaultCurrency: 'CLP',
    color: '#ec4899',
    avatarIcon: '⚡',
    description: 'bladerunner@npr.cl'
  },
  {
    id: 'artbpo_cl',
    name: 'ArtBPO',
    category: 'company',
    country: 'Chile',
    defaultCurrency: 'CLP',
    color: '#f59e0b',
    avatarIcon: '🏢',
    description: 'ArtBPO Chile'
  },
  {
    id: 'npr_cl',
    name: 'NPR Chile',
    category: 'company',
    country: 'Chile',
    defaultCurrency: 'CLP',
    color: '#10b981',
    avatarIcon: '🇨🇱',
    description: 'NPR SpA (Chile)'
  },
  {
    id: 'npr_eu',
    name: 'NPR Europa',
    category: 'company',
    country: 'España',
    defaultCurrency: 'EUR',
    color: '#06b6d4',
    avatarIcon: '🇪🇺',
    description: 'NPR Europa (España)'
  }
];

export const PEER_AUTHORIZED_EMAILS = [
  'brain@npr.cl',
  'boss@npr.cl',
  'bladerunner@npr.cl'
] as const;

export function isUserAuthorizedForPeerBalance(email?: string | null): boolean {
  if (!email) return false;
  const clean = email.toLowerCase().trim();
  return PEER_AUTHORIZED_EMAILS.some((auth) => auth.toLowerCase() === clean);
}
