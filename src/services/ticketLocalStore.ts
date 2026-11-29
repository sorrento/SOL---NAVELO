import { Ticket, TicketComment } from '../types/ticket';
import { getTicketWaitingFor } from '../utils/ticketFlow';

export const LOCAL_STORAGE_KEY = 'navelo_local_tickets';
export const LOCAL_COMMENTS_KEY = 'navelo_local_comments';

let firebaseOnline = false;

export const isFirebaseConnected = (): boolean => firebaseOnline;

export const checkFirebaseConnection = async (): Promise<boolean> => {
  try {
    if (import.meta.env.VITE_FIREBASE_API_KEY) {
      firebaseOnline = true;
      return true;
    }
  } catch {
    console.warn('Using local demo storage');
  }
  firebaseOnline = false;
  return false;
};

function buildDemoSeedTickets(): Ticket[] {
  const now = Date.now();
  const hoursAgo = (h: number) => new Date(now - h * 3600 * 1000).toISOString();

  return [
    {
      id: 'NAV-0101',
      title: 'Starboard towing winch hydraulic hose leak',
      description: 'High-pressure hose near starboard drum showing steady weeping during STS fender deployment. Needs replacement before next tanker operation.',
      category: 'maintenance',
      priority: 'urgent',
      isUserUrgent: true,
      status: 'quote_approval',
      vesselName: 'Ledra Ena',
      companyName: 'Ledra Ena',
      initialTarget: 'tech',
      authorId: 'captain_1',
      authorName: 'Capt. Ledra Ena',
      authorEmail: 'capt.ledra.ena@navelo.fleet',
      waitingFor: 'owner',
      lastActorRole: 'tech',
      lastActorName: 'Technical Superintendent',
      lastActivityAt: hoursAgo(2),
      lastActivityType: 'quote',
      clipDuration: 38,
      commentCount: 2,
      createdAt: hoursAgo(14),
      updatedAt: hoursAgo(2),
      quotes: [
        {
          id: 'q_101_a',
          supplier: 'Limassol Marine Hydraulics',
          amount: 1450,
          currency: 'EUR',
          leadTime: '24 hours (on-site)',
          notes: 'Includes Parker SAE100R12 hose assembly + pressure test',
          submittedBy: 'Technical Superintendent',
          submittedAt: hoursAgo(2),
          status: 'pending'
        },
        {
          id: 'q_101_b',
          supplier: 'MedPort Engineering Ltd',
          amount: 1620,
          currency: 'USD',
          leadTime: '48 hours',
          notes: 'Full hose & fitting kit, OEM certified',
          submittedBy: 'Technical Superintendent',
          submittedAt: hoursAgo(2),
          status: 'pending'
        }
      ]
    },
    {
      id: 'NAV-0102',
      title: 'Main engine port turbocharger exhaust temp sensor',
      description: 'Sensor intermittent alarm at 1400 RPM. Requesting spare PT100 probe and calibration check.',
      category: 'spare_parts',
      priority: 'high',
      status: 'tech_review',
      vesselName: 'Pavlos T',
      companyName: 'Pavlos T',
      initialTarget: 'tech',
      authorId: 'captain_4',
      authorName: 'Capt. Pavlos T',
      authorEmail: 'capt.pavlos.t@navelo.fleet',
      waitingFor: 'tech',
      lastActorRole: 'owner',
      lastActorName: 'Fleet Owner',
      lastActivityAt: hoursAgo(4),
      lastActivityType: 'status_change',
      commentCount: 1,
      createdAt: hoursAgo(9),
      updatedAt: hoursAgo(4)
    },
    {
      id: 'NAV-0103',
      title: 'Weekly fresh provisions & galley potable water',
      description: 'Standard 7-day crew provisions for 6 crew members plus 40 cases bottled drinking water.',
      category: 'provisions',
      priority: 'normal',
      status: 'submitted',
      vesselName: 'Ledra Pride',
      companyName: 'Ledra Pride',
      initialTarget: 'owner',
      authorId: 'captain_6',
      authorName: 'Capt. Ledra Pride',
      authorEmail: 'capt.ledra.pride@navelo.fleet',
      waitingFor: 'owner',
      lastActorRole: 'captain',
      lastActorName: 'Capt. Ledra Pride',
      lastActivityAt: hoursAgo(3),
      lastActivityType: 'created',
      createdAt: hoursAgo(3),
      updatedAt: hoursAgo(3)
    },
    {
      id: 'NAV-0104',
      title: 'Bow fender chain shackle replacement (2x 35T)',
      description: 'Port bow Yokohama fender chain shackle showing pin wear. Need two 35T galvanized shackles.',
      category: 'spare_parts',
      priority: 'high',
      status: 'needs_info',
      vesselName: 'Ledra II',
      companyName: 'Ledra II',
      initialTarget: 'owner',
      authorId: 'captain_2',
      authorName: 'Capt. Ledra II',
      authorEmail: 'capt.ledra.ii@navelo.fleet',
      waitingFor: 'captain',
      lastActorRole: 'tech',
      lastActorName: 'Technical Superintendent',
      lastActivityAt: hoursAgo(5),
      lastActivityType: 'status_change',
      commentCount: 1,
      createdAt: hoursAgo(18),
      updatedAt: hoursAgo(5)
    },
    {
      id: 'NAV-0105',
      title: 'Radar X-Band magnetron & tuning service',
      description: 'Bridge X-band radar losing target echo beyond 6 NM. Technician scheduled for anchorage attendance.',
      category: 'maintenance',
      priority: 'high',
      status: 'in_execution',
      vesselName: 'Othello',
      companyName: 'Othello',
      initialTarget: 'tech',
      authorId: 'captain_9',
      authorName: 'Capt. Othello',
      authorEmail: 'capt.othello@navelo.fleet',
      waitingFor: 'tech',
      lastActorRole: 'owner',
      lastActorName: 'Fleet Owner',
      lastActivityAt: hoursAgo(6),
      lastActivityType: 'quote',
      approvedQuoteId: 'q_105_a',
      quotes: [
        {
          id: 'q_105_a',
          supplier: 'Aegean Navionics',
          amount: 2150,
          currency: 'EUR',
          leadTime: 'Tomorrow 08:00',
          notes: 'Furuno magnetron + attendance launch',
          submittedBy: 'Technical Superintendent',
          submittedAt: hoursAgo(10),
          status: 'approved'
        }
      ],
      createdAt: hoursAgo(26),
      updatedAt: hoursAgo(6)
    },
    {
      id: 'NAV-0106',
      title: 'Engine room bilge pump mechanical seal kit',
      description: 'Seal kit delivered to vessel by service launch. Please confirm installation and test.',
      category: 'spare_parts',
      priority: 'normal',
      status: 'captain_validation',
      vesselName: 'Ledra Express',
      companyName: 'Ledra Express',
      initialTarget: 'owner',
      authorId: 'captain_5',
      authorName: 'Capt. Ledra Express',
      authorEmail: 'capt.ledra.express@navelo.fleet',
      waitingFor: 'captain',
      lastActorRole: 'tech',
      lastActorName: 'Technical Superintendent',
      lastActivityAt: hoursAgo(1),
      lastActivityType: 'status_change',
      createdAt: hoursAgo(40),
      updatedAt: hoursAgo(1)
    },
    {
      id: 'NAV-0107',
      title: 'Crew PPE & mooring gloves restock',
      description: '12 pairs heavy-duty mooring gloves and 4 lifejacket strobe batteries.',
      category: 'provisions',
      priority: 'normal',
      status: 'closed',
      vesselName: 'Ledra Pioneer',
      companyName: 'Ledra Pioneer',
      initialTarget: 'owner',
      authorId: 'captain_8',
      authorName: 'Capt. Ledra Pioneer',
      authorEmail: 'capt.ledra.pioneer@navelo.fleet',
      waitingFor: 'none',
      lastActorRole: 'captain',
      lastActorName: 'Capt. Ledra Pioneer',
      lastActivityAt: hoursAgo(20),
      lastActivityType: 'status_change',
      finalResolvedAt: hoursAgo(20),
      createdAt: hoursAgo(72),
      updatedAt: hoursAgo(20)
    }
  ];
}

export function getLocalTickets(): Ticket[] {
  const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
  if (!raw) {
    const seeded = buildDemoSeedTickets();
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(seeded));
    return seeded;
  }
  try {
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

export function saveLocalTickets(tickets: Ticket[]): void {
  localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(tickets));
  window.dispatchEvent(new Event('ticketator_storage_updated'));
}

export function getLocalComments(ticketId: string): TicketComment[] {
  const raw = localStorage.getItem(`${LOCAL_COMMENTS_KEY}_${ticketId}`);
  if (!raw) return [];
  try {
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

export function saveLocalComments(ticketId: string, comments: TicketComment[]): void {
  localStorage.setItem(`${LOCAL_COMMENTS_KEY}_${ticketId}`, JSON.stringify(comments));
}

export function computeAccumulatedClientWaitMs(
  ticket: Parameters<typeof getTicketWaitingFor>[0] &
    Pick<Ticket, 'clientWaitTimeMs' | 'clientEnteredAt' | 'lastActivityAt' | 'createdAt'>,
  nowIso: string
): number {
  let accumulatedClientWait = ticket.clientWaitTimeMs || 0;
  if (getTicketWaitingFor(ticket) === 'captain') {
    const entered = new Date(
      ticket.clientEnteredAt || ticket.lastActivityAt || ticket.createdAt
    ).getTime();
    const nowTime = new Date(nowIso).getTime();
    if (Number.isFinite(entered) && nowTime > entered) {
      accumulatedClientWait += nowTime - entered;
    }
  }
  return accumulatedClientWait;
}
