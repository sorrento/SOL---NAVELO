import React from 'react';
import { Building2, Clock } from 'lucide-react';
import { STATUS_CONFIG, Ticket } from '../../types/ticket';
import { normalizeCompanyName } from '../../utils/companyUtils';
import { renderStatusIcon } from '../common/statusIcons';

export type SubGroupCriteria = 'company' | 'status' | 'waiting_time' | 'none';

export interface UserTicketSubGroup {
  key: string;
  title: string;
  tickets: Ticket[];
  icon?: React.ReactNode;
  badgeColor?: string;
}

export function formatTicketDateTime(dateStr: string): string {
  try {
    const d = new Date(dateStr);
    return `${d.toLocaleDateString([], { day: '2-digit', month: '2-digit' })} ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  } catch {
    return dateStr;
  }
}

export function getWaitingTimeHours(ticket: Ticket): number {
  const dateToCompare = ticket.updatedAt || ticket.createdAt;
  const diffMs = Date.now() - new Date(dateToCompare).getTime();
  return Math.max(0, diffMs / (1000 * 60 * 60));
}

export function formatWaitingTime(ticket: Ticket): string {
  const hours = getWaitingTimeHours(ticket);
  if (hours < 1) return 'Hace <1h';
  if (hours < 24) return `Hace ${Math.floor(hours)}h`;
  const days = Math.floor(hours / 24);
  return `Hace ${days}d`;
}

export function groupTicketsByCriteria(
  ticketList: Ticket[],
  criteria: SubGroupCriteria,
  prefix: string
): UserTicketSubGroup[] {
  if (criteria === 'none') {
    return [{
      key: `${prefix}_all`,
      title: 'Todos los tickets',
      tickets: ticketList
    }];
  }

  if (criteria === 'company') {
    const map = new Map<string, { name: string; tickets: Ticket[] }>();
    ticketList.forEach((t) => {
      const comp = t.companyName?.trim() || 'General';
      const key = normalizeCompanyName(comp);
      const group = map.get(key);
      if (group) group.tickets.push(t);
      else map.set(key, { name: comp, tickets: [t] });
    });

    return Array.from(map.values())
      .sort((a, b) => a.name.localeCompare(b.name))
      .map(({ name, tickets }) => ({
        key: `${prefix}_comp_${normalizeCompanyName(name)}`,
        title: name,
        tickets,
        icon: <Building2 size={13} color="#475569" />,
        badgeColor: '#475569'
      }));
  }

  if (criteria === 'status') {
    const map: Record<string, Ticket[]> = {};
    ticketList.forEach((t) => {
      const s = t.status || 'abierto';
      if (!map[s]) map[s] = [];
      map[s].push(t);
    });

    const order = ['validar_usuario', 'requiere_info', 'pendiente_despliegue', 'en_revision', 'abierto', 'backlog'];
    const presentOrder = order
      .filter((s) => map[s] && map[s].length > 0)
      .concat(Object.keys(map).filter((s) => !order.includes(s)));

    return presentOrder.map((s) => {
      const conf = STATUS_CONFIG[s as keyof typeof STATUS_CONFIG] || STATUS_CONFIG.abierto;
      return {
        key: `${prefix}_status_${s}`,
        title: conf.label,
        tickets: map[s],
        icon: renderStatusIcon(s as any, 12),
        badgeColor: conf.color
      };
    });
  }

  if (criteria === 'waiting_time') {
    const overWeek: Ticket[] = [];
    const urgent: Ticket[] = [];
    const medium: Ticket[] = [];
    const recent: Ticket[] = [];

    ticketList.forEach((t) => {
      const hours = getWaitingTimeHours(t);
      if (hours >= 168) overWeek.push(t);
      else if (hours >= 48) urgent.push(t);
      else if (hours >= 24) medium.push(t);
      else recent.push(t);
    });

    const sortByWaitingDesc = (list: Ticket[]) =>
      [...list].sort((a, b) => getWaitingTimeHours(b) - getWaitingTimeHours(a));

    const groups: UserTicketSubGroup[] = [];
    if (overWeek.length > 0) {
      groups.push({
        key: `${prefix}_over_week_time`,
        title: 'Más de una semana',
        tickets: sortByWaitingDesc(overWeek),
        icon: <Clock size={13} color="#b91c1c" />,
        badgeColor: '#b91c1c'
      });
    }
    if (urgent.length > 0) {
      groups.push({
        key: `${prefix}_urgent_time`,
        title: '2 a 7 días',
        tickets: sortByWaitingDesc(urgent),
        icon: <Clock size={13} color="#ea580c" />,
        badgeColor: '#ea580c'
      });
    }
    if (medium.length > 0) {
      groups.push({
        key: `${prefix}_medium_time`,
        title: '24 a 48 horas',
        tickets: sortByWaitingDesc(medium),
        icon: <Clock size={13} color="#d97706" />,
        badgeColor: '#d97706'
      });
    }
    if (recent.length > 0) {
      groups.push({
        key: `${prefix}_recent_time`,
        title: 'Últimas 24 horas',
        tickets: sortByWaitingDesc(recent),
        icon: <Clock size={13} color="#0284c7" />,
        badgeColor: '#0284c7'
      });
    }
    return groups;
  }

  return [];
}
