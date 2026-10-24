export type Role = 'user' | 'dev';
export type UserStatus = 'pending' | 'approved' | 'rejected';

export interface UserProfile {
  id: string; // Firebase UID o ID mock
  name: string;
  email: string;
  role: Role;
  status: UserStatus;
  avatar: string;
  department?: string;
  companyName?: string;
  phone?: string;
  createdAt?: string;
  updatedAt?: string;
  approvedAt?: string;
  approvedBy?: string;
}

export const DEV_ADMIN_EMAIL = 'brain@npr.cl';
export const ADMIN_EMAILS = [
  'brain@npr.cl',
  'boss@npr.cl',
  'bladerunner@npr.cl'
];

export const isDevAdminEmail = (email?: string | null): boolean => {
  if (!email) return false;
  return email.toLowerCase().trim() === DEV_ADMIN_EMAIL.toLowerCase().trim();
};

export const isSystemAdminEmail = (email?: string | null): boolean => {
  if (!email) return false;
  const normalized = email.toLowerCase().trim();
  return ADMIN_EMAILS.some(admin => admin.toLowerCase().trim() === normalized);
};

export const MOCK_USERS: UserProfile[] = [
  {
    id: 'user_1',
    name: 'Ana García',
    email: 'ana.garcia@empresa.com',
    role: 'user',
    status: 'approved',
    avatar: '👩‍💼',
    companyName: 'Facturación',
    department: 'Finanzas & Facturación'
  },
  {
    id: 'user_2',
    name: 'Carlos Ruiz',
    email: 'carlos.ruiz@empresa.com',
    role: 'user',
    status: 'approved',
    avatar: '👨‍💻',
    companyName: 'ArtBPO',
    department: 'Ventas & Operaciones'
  },
  {
    id: 'dev_1',
    name: 'Milenko (brain@npr.cl)',
    email: 'brain@npr.cl',
    role: 'dev',
    status: 'approved',
    avatar: '🧠',
    companyName: 'NPR Core',
    department: 'Software & AI'
  },
  {
    id: 'user_boss',
    name: 'Julio (boss@npr.cl)',
    email: 'boss@npr.cl',
    role: 'user',
    status: 'approved',
    avatar: '👑',
    companyName: 'NPR Core',
    department: 'Management'
  },
  {
    id: 'user_bladerunner',
    name: 'Iván (bladerunner@npr.cl)',
    email: 'bladerunner@npr.cl',
    role: 'user',
    status: 'approved',
    avatar: '⚡',
    companyName: 'NPR Core',
    department: 'Operations'
  }
];
