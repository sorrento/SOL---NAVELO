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
    if (diffMs < 0) return 'ahora';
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

export function isTicketWaitingDev(t: Ticket): boolean {
  if (t.status === 'resuelto' || t.status === 'cerrado' || t.status === 'backlog') return false;
  return getTicketWaitingFor(t) === 'dev';
}

export function matchesKanbanBaseFilters(
  t: Ticket,
  searchTerm: string,
  companyFilter: string,
  subSectionFilter: string,
  includeDescriptionInSearch = true
): boolean {
  if (searchTerm.trim()) {
    const q = searchTerm.toLowerCase().trim();
    const idMatch = String(t.id).toLowerCase().includes(q.replace(/^#/, ''));
    const titleMatch = (t.title || '').toLowerCase().includes(q);
    const companyMatch = (t.companyName || '').toLowerCase().includes(q);
    const authorMatch = (t.authorName || '').toLowerCase().includes(q) || (t.authorEmail || '').toLowerCase().includes(q);
    const descMatch = includeDescriptionInSearch ? (t.description || '').toLowerCase().includes(q) : false;
    if (!idMatch && !titleMatch && !companyMatch && !authorMatch && !descMatch) {
      return false;
    }
  }

  if (companyFilter !== 'all') {
    if (companyFilter === '__none__') {
      if (t.companyName && t.companyName.trim()) return false;
    } else if (normalizeCompanyName(t.companyName) !== normalizeCompanyName(companyFilter)) {
      return false;
    }
  }

  if (subSectionFilter !== 'all') {
    if (subSectionFilter === '__none__') {
      if (t.subSection && t.subSection.trim()) return false;
    } else if (normalizeCompanyName(t.subSection) !== normalizeCompanyName(subSectionFilter)) {
      return false;
    }
  }

  return true;
}
