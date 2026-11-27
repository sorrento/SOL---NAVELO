import { Ticket } from '../types/ticket';
import { ticketMaintenanceService } from './ticketMaintenanceService';
import { ticketService } from './ticketService';

export const maintenanceService = {
  /**
   * Ejecuta tareas periódicas de mantenimiento (auto-cierre diario y recordatorios a clientes)
   * sin acoplar App.tsx a reglas de negocio.
   */
  runPeriodicMaintenance(tickets: Ticket[], isDev: boolean): void {
    ticketMaintenanceService
      .autoCloseResolvedTickets(tickets, ticketService.updateTicketStatus)
      .then((closedCount) => {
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
  }
};
