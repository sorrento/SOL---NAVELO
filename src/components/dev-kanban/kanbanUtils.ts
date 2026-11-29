import { Ticket } from '../../types/ticket';
import { getTicketWaitingFor } from '../../utils/ticketFlow';
import { normalizeCompanyName } from '../../utils/companyUtils';

export function formatKanbanDateTime(dateStr?: string): string {
  if (!dateStr) return '';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    const time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    return `${day}/${month}/${year} ${time}`;
  } catch {
    return dateStr;
  }
}

export function formatKanbanElapsed(dateStr?: string): string {
  if (!dateStr) return '';
  try {
    const d = new Date(dateStr);
    const diffMs = Date.now() - d.getTime();
    if (diffMs < 0) return 'now';
    const totalMinutes = Math.floor(diffMs / (1000 * 60));
    if (totalMinutes < 60) return `${Math.max(1, totalMinutes)}m`;
    const totalHours = Math.floor(totalMinutes / 60);
    const days = Math.floor(totalHours / 24);
    const remainingHours = totalHours % 24;
    if (days === 0) return `${remainingHours}h`;
    return remainingHours > 0 ? `${days}d ${remainingHours}h` : `${days}d`;
  } catch {
    return '';
  }
}

export function isTicketWaitingForRole(t: Ticket, role?: string): boolean {
  if (!role) return false;
  if (t.status === 'closed' || t.status === 'rejected') return false;
  return getTicketWaitingFor(t) === role;
}

export function matchesKanbanBaseFilters(
  t: Ticket,
  searchTerm: string,
  vesselFilter: string,
  categoryFilter: string,
  includeDescriptionInSearch = true
): boolean {
  const vessel = t.vesselName || t.companyName || '';

  if (searchTerm.trim()) {
    const q = searchTerm.toLowerCase().trim();
    const idMatch = String(t.id).toLowerCase().includes(q.replace(/^#/, ''));
    const titleMatch = (t.title || '').toLowerCase().includes(q);
    const vesselMatch = vessel.toLowerCase().includes(q);
    const authorMatch = (t.authorName || '').toLowerCase().includes(q) || (t.authorEmail || '').toLowerCase().includes(q);
    const descMatch = includeDescriptionInSearch ? (t.description || '').toLowerCase().includes(q) : false;
    if (!idMatch && !titleMatch && !vesselMatch && !authorMatch && !descMatch) {
      return false;
    }
  }

  if (vesselFilter !== 'all') {
    if (normalizeCompanyName(vessel) !== normalizeCompanyName(vesselFilter)) {
      return false;
    }
  }

  if (categoryFilter !== 'all' && t.category !== categoryFilter) {
    return false;
  }

  return true;
}
