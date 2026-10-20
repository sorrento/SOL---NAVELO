export interface PartnerNotificationOption {
  email: string;
  name: string;
  role: string;
  avatarIcon: string;
}

export const PARTNER_NOTIFICATION_OPTIONS: PartnerNotificationOption[] = [
  {
    email: 'boss@npr.cl',
    name: 'Boss',
    role: 'Socio / Director',
    avatarIcon: '👔'
  },
  {
    email: 'bladerunner@npr.cl',
    name: 'Bladerunner',
    role: 'Socio / Operaciones',
    avatarIcon: '⚡'
  }
];

export interface ProjectNotificationConfig {
  id: string; // Sanitized company/project name
  companyName: string; // Display name
  ccEmails: string[]; // ['boss@npr.cl', 'bladerunner@npr.cl']
  updatedAt?: string;
  updatedBy?: string;
}

// Emails allowed to manage project partner notifications (brain, boss, bladerunner)
export const PROJECT_NOTIFICATION_AUTHORIZED_EMAILS = [
  'brain@npr.cl',
  'boss@npr.cl',
  'bladerunner@npr.cl'
] as const;

export function isUserAuthorizedForProjectNotifications(email?: string | null): boolean {
  if (!email) return false;
  const clean = email.toLowerCase().trim();
  return PROJECT_NOTIFICATION_AUTHORIZED_EMAILS.some((auth) => auth.toLowerCase() === clean);
}
