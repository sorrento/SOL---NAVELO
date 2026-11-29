export type Role = 'captain' | 'owner' | 'tech';
export type UserStatus = 'pending' | 'approved' | 'rejected';

export interface UserProfile {
  id: string; // Firebase UID or Demo/Mock ID
  name: string;
  email: string;
  role: Role;
  status: UserStatus;
  avatar: string;
  vesselName?: string;
  department?: string;
  companyName?: string; // Alias for vesselName / fleet unit
  phone?: string;
  createdAt?: string;
  updatedAt?: string;
  approvedAt?: string;
  approvedBy?: string;
}

export const INITIAL_VESSELS: string[] = [
  'Ledra Ena',
  'Ledra II',
  'Ledra III',
  'Pavlos T',
  'Ledra Express',
  'Ledra Pride',
  'Ledra Explorer',
  'Ledra Pioneer',
  'Othello'
];

export const DEV_ADMIN_EMAIL = 'tech@navelo.fleet';
export const ADMIN_EMAILS = [
  'owner@navelo.fleet',
  'tech@navelo.fleet',
  'brain@npr.cl'
];

export const isDevAdminEmail = (email?: string | null): boolean => {
  if (!email) return false;
  const normalized = email.toLowerCase().trim();
  return normalized === DEV_ADMIN_EMAIL.toLowerCase().trim() || normalized === 'brain@npr.cl';
};

export const isSystemAdminEmail = (email?: string | null): boolean => {
  if (!email) return false;
  const normalized = email.toLowerCase().trim();
  return ADMIN_EMAILS.some((admin) => admin.toLowerCase().trim() === normalized);
};

export const getRoleLabel = (role?: Role): string => {
  switch (role) {
    case 'captain':
      return 'Captain';
    case 'owner':
      return 'Owner';
    case 'tech':
      return 'Tech Dept';
    default:
      return 'Captain';
  }
};

const vesselSlug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.+|\.+$/g, '');

export const MOCK_USERS: UserProfile[] = [
  {
    id: 'owner_1',
    name: 'Fleet Owner',
    email: 'owner@navelo.fleet',
    role: 'owner',
    status: 'approved',
    avatar: '👑',
    department: 'Fleet Management'
  },
  {
    id: 'tech_1',
    name: 'Technical Superintendent',
    email: 'tech@navelo.fleet',
    role: 'tech',
    status: 'approved',
    avatar: '🔧',
    department: 'Technical Department'
  },
  ...INITIAL_VESSELS.map((vessel, idx) => ({
    id: `captain_${idx + 1}`,
    name: `Capt. ${vessel}`,
    email: `capt.${vesselSlug(vessel)}@navelo.fleet`,
    role: 'captain' as Role,
    status: 'approved' as UserStatus,
    avatar: '⚓',
    vesselName: vessel,
    companyName: vessel,
    department: 'Bridge & Deck'
  }))
];
