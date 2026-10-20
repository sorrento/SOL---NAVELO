export interface SystemSettings {
  videoMaxDurationSeconds: number; // Duración máxima de grabación en segundos (default 120s)
  updatedAt?: string;
  updatedBy?: string;
}

export const DEFAULT_SYSTEM_SETTINGS: SystemSettings = {
  videoMaxDurationSeconds: 120
};

// Los 3 administradores con permisos de configuración general del sistema
export const SYSTEM_ADMIN_EMAILS = [
  'brain@npr.cl',
  'boss@npr.cl',
  'bladerunner@npr.cl'
] as const;

export function isUserSystemAdmin(email?: string | null): boolean {
  if (!email) return false;
  const clean = email.toLowerCase().trim();
  return SYSTEM_ADMIN_EMAILS.some((adm) => adm.toLowerCase() === clean);
}
