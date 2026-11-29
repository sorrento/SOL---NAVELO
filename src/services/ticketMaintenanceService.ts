import { getApiAuthHeaders, getApiUrl } from '../config/firebase';
import { Ticket, TicketStatus } from '../types/ticket';

export const ticketMaintenanceService = {
  async autoCloseResolvedTickets(
    tickets: Ticket[],
    updateTicketStatus: (
      ticketId: string,
      newStatus: TicketStatus,
      actor: { id: string; name: string; email?: string; role: 'captain' | 'owner' | 'tech' }
    ) => Promise<void>
  ): Promise<number> {
    const LAST_CHECK_KEY = 'ticketator_last_autoclose_check';
    const ONE_DAY_MS = 24 * 60 * 60 * 1000;
    const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;

    const lastCheck = localStorage.getItem(LAST_CHECK_KEY);
    const now = Date.now();

    if (lastCheck && now - parseInt(lastCheck, 10) < ONE_DAY_MS) {
      return 0;
    }

    const candidates = tickets.filter((t) => {
      if (t.status !== 'captain_validation') return false;
      const refDateStr = t.lastActivityAt || t.updatedAt || t.createdAt;
      if (!refDateStr) return false;
      const refTime = new Date(refDateStr).getTime();
      return now - refTime >= THREE_DAYS_MS;
    });

    if (candidates.length === 0) {
      localStorage.setItem(LAST_CHECK_KEY, String(now));
      return 0;
    }

    let closedCount = 0;
    for (const ticket of candidates) {
      try {
        await updateTicketStatus(ticket.id, 'closed', {
          id: 'system_auto_close',
          name: 'System (Auto-close)',
          email: 'system@navelo.fleet',
          role: 'captain'
        });
        closedCount++;
      } catch (err) {
        console.warn(`[AutoClose] No se pudo cerrar automáticamente ticket #${ticket.id}:`, err);
      }
    }

    localStorage.setItem(LAST_CHECK_KEY, String(now));
    return closedCount;
  },

  async checkAndSendClientReminders(): Promise<{ sentCount: number; error?: string }> {
    const LAST_REMINDER_CHECK_KEY = 'ticketator_last_client_reminders_check';
    const ONE_DAY_MS = 24 * 60 * 60 * 1000;
    const now = Date.now();

    const lastCheck = localStorage.getItem(LAST_REMINDER_CHECK_KEY);
    if (lastCheck && now - parseInt(lastCheck, 10) < ONE_DAY_MS) {
      return { sentCount: 0 };
    }

    try {
      const endpoint = getApiUrl('/api/v1/tickets/reminders/send');
      const headers = await getApiAuthHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch(endpoint, {
        method: 'POST',
        headers
      });
      if (res.ok) {
        const data = await res.json();
        localStorage.setItem(LAST_REMINDER_CHECK_KEY, String(now));
        return { sentCount: data.emailsSent || 0 };
      }
      const errMsg = `Error HTTP ${res.status} al ejecutar recordatorios de clientes`;
      console.warn(`⚠️ ${errMsg}`);
      return { sentCount: 0, error: errMsg };
    } catch (err: any) {
      console.warn('⚠️ No se pudo disparar recordatorios automáticos de clientes:', err);
      return { sentCount: 0, error: err?.message || 'Error de red' };
    }
  }
};
