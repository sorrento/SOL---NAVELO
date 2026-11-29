import React from 'react';
import { Ship, MessageSquare, Trash2, Video, DollarSign, Clock } from 'lucide-react';
import { CATEGORY_CONFIG, STATUS_CONFIG, Ticket } from '../../types/ticket';
import { getTicketWaitingFor, getWaitingForLabel } from '../../utils/ticketFlow';
import { renderStatusIcon } from '../common/statusIcons';
import { useAuth } from '../../context/AuthContext';
import { formatKanbanElapsed } from '../dev-kanban/kanbanUtils';

interface UserTicketCardProps {
  ticket: Ticket;
  onSelect: (ticket: Ticket) => void;
  onDelete: (e: React.MouseEvent, ticketId: string) => void;
}

const WAITING_STYLES: Record<'captain' | 'owner' | 'tech' | 'none', { bg: string; color: string; border: string }> = {
  captain: { bg: '#e0f2fe', color: '#0369a1', border: '#bae6fd' },
  owner: { bg: '#fef3c7', color: '#b45309', border: '#fde68a' },
  tech: { bg: '#ede9fe', color: '#6d28d9', border: '#ddd6fe' },
  none: { bg: '#f1f5f9', color: '#475569', border: '#e2e8f0' }
};

export const UserTicketCard: React.FC<UserTicketCardProps> = ({ ticket, onSelect, onDelete }) => {
  const { currentUser, isFleetManager } = useAuth();
  const vessel = ticket.vesselName || ticket.companyName || 'Unassigned Vessel';
  const waitingFor = getTicketWaitingFor(ticket);
  const waitingLabel = getWaitingForLabel(waitingFor, vessel);
  const waitingStyle = WAITING_STYLES[waitingFor];
  const isMyTurn = waitingFor === currentUser?.role;
  const isClosed = ticket.status === 'closed' || ticket.status === 'rejected';
  const statusConfig = STATUS_CONFIG[ticket.status] || STATUS_CONFIG.submitted;
  const catConfig = CATEGORY_CONFIG[ticket.category] || CATEGORY_CONFIG.maintenance;
  const isUrgent = ticket.priority === 'urgent' || ticket.isUserUrgent;

  return (
    <div
      onClick={() => onSelect(ticket)}
      style={{
        padding: '0.85rem 1rem',
        backgroundColor: '#ffffff',
        borderRadius: '10px',
        border: '1px solid #e2e8f0',
        borderLeft: isUrgent && !isClosed
          ? '4px solid #ef4444'
          : isMyTurn && !isClosed
          ? '4px solid #0284c7'
          : '1px solid #e2e8f0',
        boxShadow: '0 1px 2px rgba(0,0,0,0.03)',
        cursor: 'pointer',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.5rem'
      }}
    >
      {/* Top Row: Vessel + ID + Category + Delete */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '0.8rem', fontWeight: 800, color: '#0f172a', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
            <Ship size={14} color="#0284c7" /> {vessel}
          </span>
          <span style={{ fontSize: '0.72rem', color: '#64748b', fontFamily: 'monospace', fontWeight: 700 }}>
            #{ticket.id}
          </span>
          <span style={{
            fontSize: '0.68rem',
            fontWeight: 700,
            padding: '1px 6px',
            borderRadius: '4px',
            backgroundColor: catConfig.bg,
            color: catConfig.color,
            border: `1px solid ${catConfig.border}`
          }}>
            {catConfig.shortLabel}
          </span>
          {isUrgent && !isClosed && (
            <span style={{
              fontSize: '0.66rem',
              fontWeight: 800,
              padding: '1px 6px',
              borderRadius: '4px',
              backgroundColor: '#fef2f2',
              color: '#dc2626',
              border: '1px solid #fecaca'
            }}>
              URGENT
            </span>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <span style={{ fontSize: '0.72rem', color: '#64748b', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
            <Clock size={12} /> {formatKanbanElapsed(ticket.lastActivityAt || ticket.createdAt)}
          </span>
          {isFleetManager && (
            <button
              type="button"
              onClick={(e) => onDelete(e, ticket.id)}
              title="Archive Request"
              style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: '2px', display: 'flex' }}
            >
              <Trash2 size={14} />
            </button>
          )}
        </div>
      </div>

      {/* Title */}
      <div style={{ fontSize: '0.92rem', fontWeight: 700, color: '#0f172a', lineHeight: 1.35 }}>
        {ticket.title}
      </div>

      {/* Bottom Row: Status + 3-Way Ball + Media/Quote Badges */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
          <span style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
            fontSize: '0.72rem',
            fontWeight: 700,
            padding: '2px 8px',
            borderRadius: '9999px',
            backgroundColor: statusConfig.bg,
            color: statusConfig.color,
            border: `1px solid ${statusConfig.border}`
          }}>
            {renderStatusIcon(statusConfig.iconName, 12)}
            {statusConfig.label}
          </span>

          {!isClosed && (
            <span style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              fontSize: '0.72rem',
              fontWeight: 800,
              padding: '2px 8px',
              borderRadius: '9999px',
              backgroundColor: waitingStyle.bg,
              color: waitingStyle.color,
              border: `1px solid ${waitingStyle.border}`
            }}>
              {isMyTurn ? '● Your Turn — ' : 'Waiting on: '}
              {waitingLabel}
            </span>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', fontSize: '0.74rem', color: '#64748b' }}>
          {ticket.videoUrl && (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', color: '#0284c7', fontWeight: 700 }}>
              <Video size={13} /> {ticket.clipDuration ? `${ticket.clipDuration}s` : 'Video'}
            </span>
          )}
          {ticket.quotes && ticket.quotes.length > 0 && (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '2px', color: '#7c3aed', fontWeight: 700 }}>
              <DollarSign size={13} /> {ticket.quotes.length} quote{ticket.quotes.length > 1 ? 's' : ''}
            </span>
          )}
          {(ticket.commentCount || 0) > 0 && (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
              <MessageSquare size={13} /> {ticket.commentCount}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
