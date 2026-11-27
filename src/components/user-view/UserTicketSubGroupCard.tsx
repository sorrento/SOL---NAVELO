import React from 'react';
import { CheckCircle2, ChevronDown, ChevronRight, Clock, PackageCheck } from 'lucide-react';
import { Ticket } from '../../types/ticket';
import { UserTicketCard } from './UserTicketCard';
import { getWaitingTimeHours, UserTicketSubGroup } from './userTicketGrouping';

interface UserTicketSubGroupCardProps {
  group: UserTicketSubGroup;
  isExpanded: boolean;
  onToggleExpand: (groupKey: string) => void;
  onSelectTicket: (ticket: Ticket) => void;
  onDeleteTicket: (e: React.MouseEvent, ticketId: string) => void;
  showOldestWaiting?: boolean;
  showDeployReadyAction?: boolean;
  isDeploying?: boolean;
  isDeployRequested?: boolean;
  onRequestDeploy?: (e: React.MouseEvent, group: UserTicketSubGroup) => void;
}

export const UserTicketSubGroupCard: React.FC<UserTicketSubGroupCardProps> = ({
  group,
  isExpanded,
  onToggleExpand,
  onSelectTicket,
  onDeleteTicket,
  showOldestWaiting,
  showDeployReadyAction,
  isDeploying,
  isDeployRequested,
  onRequestDeploy
}) => {
  let oldestDays = 0;
  let waitingStyle: { bg: string; color: string; border: string; accent: string } | null = null;
  if (showOldestWaiting && group.tickets.length > 0) {
    const maxHours = Math.max(...group.tickets.map(getWaitingTimeHours));
    if (maxHours >= 48) {
      oldestDays = Math.floor(maxHours / 24);
      if (oldestDays >= 7) {
        waitingStyle = { bg: '#fee2e2', color: '#b91c1c', border: '#fecaca', accent: '#ef4444' };
      } else if (oldestDays >= 4) {
        waitingStyle = { bg: '#ffedd5', color: '#c2410c', border: '#fed7aa', accent: '#f97316' };
      } else {
        waitingStyle = { bg: '#fef3c7', color: '#b45309', border: '#fde68a', accent: '#f59e0b' };
      }
    }
  }

  const allReadyToDeploy = Boolean(
    showDeployReadyAction &&
    group.tickets.length > 0 &&
    group.tickets.every((t) => t.status === 'pendiente_despliegue')
  );

  return (
    <div
      style={{
        backgroundColor: '#ffffff',
        borderRadius: '8px',
        border: '1px solid #e2e8f0',
        borderLeft: waitingStyle
          ? `3px solid ${waitingStyle.accent}`
          : allReadyToDeploy
          ? '3px solid #22c55e'
          : '1px solid #e2e8f0',
        overflow: 'hidden'
      }}
    >
      <div
        onClick={() => onToggleExpand(group.key)}
        style={{
          padding: '0.5rem 0.75rem',
          backgroundColor: isExpanded ? '#f8fafc' : '#ffffff',
          borderBottom: isExpanded ? '1px solid #e2e8f0' : 'none',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.5rem',
          cursor: 'pointer',
          userSelect: 'none',
          transition: 'background-color 0.15s ease'
        }}
        onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#f8fafc')}
        onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = isExpanded ? '#f8fafc' : '#ffffff')}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', minWidth: 0 }}>
          {isExpanded ? <ChevronDown size={14} color="#64748b" /> : <ChevronRight size={14} color="#64748b" />}
          {group.icon}
          <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#1e293b' }}>
            {group.title}
          </span>
          {allReadyToDeploy && (
            <span
              title="Todos los tickets de este grupo están en Ready to Deploy"
              style={{ display: 'inline-flex', alignItems: 'center', flexShrink: 0 }}
            >
              <CheckCircle2 size={14} color="#16a34a" />
            </span>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexShrink: 0 }}>
          {waitingStyle && (
            <span
              title={`El ticket más antiguo de este grupo lleva ${oldestDays} días esperando tu respuesta`}
              style={{
                fontSize: '0.68rem',
                fontWeight: 700,
                backgroundColor: waitingStyle.bg,
                color: waitingStyle.color,
                border: `1px solid ${waitingStyle.border}`,
                padding: '0.08rem 0.42rem',
                borderRadius: '9999px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '3px'
              }}
            >
              <Clock size={10} />
              {oldestDays}d
            </span>
          )}

          {allReadyToDeploy && onRequestDeploy && (
            <button
              type="button"
              onClick={(e) => onRequestDeploy(e, group)}
              disabled={isDeploying || isDeployRequested}
              title={
                isDeployRequested
                  ? 'Ya has solicitado el despliegue de este grupo'
                  : 'Todos los tickets están listos: enviar aviso al equipo para desplegar'
              }
              style={{
                fontSize: '0.68rem',
                fontWeight: 700,
                backgroundColor: isDeployRequested ? '#f0fdf4' : '#dcfce7',
                color: '#15803d',
                border: '1px solid #86efac',
                padding: '0.12rem 0.5rem',
                borderRadius: '9999px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                cursor: isDeploying || isDeployRequested ? 'default' : 'pointer',
                opacity: isDeploying ? 0.7 : 1
              }}
            >
              <PackageCheck size={11} />
              {isDeploying ? 'Enviando...' : isDeployRequested ? 'Despliegue pedido' : 'Pedir despliegue'}
            </button>
          )}

          <span style={{
            fontSize: '0.7rem',
            fontWeight: 800,
            backgroundColor: '#f1f5f9',
            color: '#475569',
            padding: '0.08rem 0.45rem',
            borderRadius: '9999px',
            border: '1px solid #e2e8f0'
          }}>
            {group.tickets.length}
          </span>
        </div>
      </div>

      {isExpanded && (
        <div style={{ padding: '0.55rem', display: 'flex', flexDirection: 'column', gap: '0.45rem', backgroundColor: '#f8fafc' }}>
          {group.tickets.map((ticket) => (
            <UserTicketCard
              key={ticket.id}
              ticket={ticket}
              onSelect={onSelectTicket}
              onDelete={onDeleteTicket}
            />
          ))}
        </div>
      )}
    </div>
  );
};
