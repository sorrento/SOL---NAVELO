export type Role = 'user' | 'dev';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: Role;
  avatar: string;
  department: string;
}

export const MOCK_USERS: UserProfile[] = [
  {
    id: 'user_1',
    name: 'Ana García',
    email: 'ana.garcia@empresa.com',
    role: 'user',
    avatar: '👩‍💼',
    department: 'Finanzas & Facturación'
  },
  {
    id: 'user_2',
    name: 'Carlos Ruiz',
    email: 'carlos.ruiz@empresa.com',
    role: 'user',
    avatar: '👨‍💻',
    department: 'Ventas & Operaciones'
  },
  {
    id: 'dev_1',
    name: 'Tech Lead / Dev',
    email: 'dev.team@empresa.com',
    role: 'dev',
    avatar: '🛠️',
    department: 'Ingeniería de Software'
  }
];
