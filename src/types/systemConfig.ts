export interface SystemSettings {
  videoMaxDurationSeconds: number; // Duración máxima de grabación en segundos (default 120s)
  copyPromptPrefix?: string; // Prompt que antecede al contenido al copiar transcripción/ticket
  hourlyRateEur?: number; // Tarifa por hora en euros para control de costes de desarrollo
  updatedAt?: string;
  updatedBy?: string;
}

export const DEFAULT_COPY_PROMPT_PREFIX = 'Analiza este ticket, dime  qué entiendes y si tienes dudas';

export const DEFAULT_SYSTEM_SETTINGS: SystemSettings = {
  videoMaxDurationSeconds: 120,
  copyPromptPrefix: DEFAULT_COPY_PROMPT_PREFIX,
  hourlyRateEur: 50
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
