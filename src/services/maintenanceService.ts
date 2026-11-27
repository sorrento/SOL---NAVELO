import { Ticket } from '../types/ticket';
import { ticketService } from './ticketService';
import { userService } from './userService';

const LEGACY_USER_ROLE_MIGRATION_KEY = 'ticketator_user_roles_migrated_v3';
const LEGACY_USER_EMAILS = ['boss@npr.cl', 'bladerunner@npr.cl'] as const;

function runLegacyUserRoleMigration(): void {
  if (localStorage.getItem(LEGACY_USER_ROLE_MIGRATION_KEY)) return;

  Promise.all(
    LEGACY_USER_EMAILS.map((email) => userService.fixUserCommentsToUserRole(email))
  )
    .then((counts) => {
      localStorage.setItem(LEGACY_USER_ROLE_MIGRATION_KEY, 'true');
      const totalMigrated = counts.reduce((sum, count) => sum + count, 0);
      if (totalMigrated > 0) {
        console.info(
          `[UserRoleSync] Se migraron ${totalMigrated} comentarios de Julio/Iván a rol USUARIO en Firestore.`
        );
      }
    })
    .catch((err) => console.warn('Error en migración automática de roles:', err));
}

export const maintenanceService = {
  /**
   * Ejecuta tareas periódicas de mantenimiento (auto-cierre diario, recordatorios a clientes
   * y migración puntual de roles heredados) sin acoplar App.tsx a reglas de negocio.
   */
  runPeriodicMaintenance(tickets: Ticket[], isDev: boolean): void {
    ticketService.autoCloseResolvedTickets(tickets).then((closedCount) => {
      if (closedCount > 0) {
        console.info(
          `[AutoClose] Se cerraron automáticamente ${closedCount} ticket(s) resueltos por inactividad > 3 días.`
        );
      }
    });

    if (!isDev) return;

    ticketService.checkAndSendClientReminders().then((res) => {
      if (res.sentCount > 0) {
        console.info(`[ClientReminders] Se despacharon ${res.sentCount} correos de recordatorio a clientes.`);
      }
    });

    runLegacyUserRoleMigration();
  }
};
