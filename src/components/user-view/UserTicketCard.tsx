import React from 'react';
import { ArrowRight, Ship, MessageSquare, Trash2, Video, DollarSign } from 'lucide-react';
import { CATEGORY_CONFIG, STATUS_CONFIG, Ticket } from '../../types/ticket';
import { getTicketWaitingFor, getWaitingForLabel } from '../../utils/ticketFlow';
import { renderStatusIcon } from '../common/statusIcons';
import { useAuth } from '../../context/AuthContext';
import { formatKanbanDateTime, formatKanbanElapsed } from '../dev-kanban/kanbanUtils';
import { TicketThumbnail } from './TicketThumbnail';

interface UserTicketCardProps {
  ticket: Ticket;
  onSelect: (ticket: Ticket) => void;
  onDelete: (e: React.MouseEvent, ticketId: string) => void;
}

export const UserTicketCard: React.FC<UserTicketCardProps> = ({ ticket, onSelect, onDelete }) => {
  const { currentUser, isFleetManager } = useAuth();
  const vessel = ticket.vesselName || ticket.companyName || 'Unassigned Vessel';
  const waitingFor = getTicketWaitingFor(ticket);
  const waitingLabel = getWaitingForLabel(waitingFor, vessel);
  const isMyTurn = waitingFor === currentUser?.role;
  const isClosed = ticket.status === 'closed' || ticket.status === 'rejected';
  const statusConfig = STATUS_CONFIG[ticket.status] || STATUS_CONFIG.submitted;
  const catConfig = CATEGORY_CONFIG[ticket.category] || CATEGORY_CONFIG.maintenance;
  const isUrgent = ticket.priority === 'urgent' || ticket.isUserUrgent;

  const hasMediaPreview = Boolean(
    ticket.imageUrl || ticket.videoUrl || (ticket.attachments && ticket.attachments.length > 0)
  );

  return (
    <div
      onClick={() => onSelect(ticket)}
      style={{
        padding: '0.75rem 0.9rem',
        backgroundColor: '#ffffff',
        borderRadius: '8px',
        border: '1px solid #e2e8f0',
        borderLeft: isUrgent && !isClosed
          ? '3px solid #ef4444'
          : isMyTurn && !isClosed
          ? '3px solid #4f46e5'
          : '1px solid #e2e8f0',
        boxShadow: '0 1px 2px rgba(0,0,0,0.03)',
        cursor: 'pointer',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.5rem',
        transition: 'border-color 0.15s ease, background-color 0.15s ease'
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.backgroundColor = '#fafafa';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.backgroundColor = '#ffffff';
      }}
    >
      {/* Top Row: Vessel + subtle Category + #ID + Date + Delete */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', minWidth: 0, flexWrap: 'wrap' }}>
          <span style={{ fontSize: '0.78rem', fontWeight: 800, color: '#0f172a', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
            <Ship size={13} color="#475569" /> {vessel}
          </span>
          <span style={{
            fontSize: '0.65rem',
            fontWeight: 600,
            padding: '1px 6px',
            borderRadius: '4px',
            backgroundColor: '#f8fafc',
            color: '#64748b',
            border: '1px solid #e2e8f0'
          }}>
            {catConfig.shortLabel}
          </span>
          <span style={{ fontSize: '0.7rem', color: '#94a3b8', fontFamily: 'monospace', fontWeight: 600 }}>
            #{ticket.id}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexShrink: 0 }}>
          <span style={{ fontSize: '0.7rem', color: '#94a3b8' }}>
            {formatKanbanDateTime(ticket.createdAt)}
          </span>
          {isFleetManager && (
            <button
              type="button"
              onClick={(e) => onDelete(e, ticket.id)}
              title="Archive Request"
              style={{ background: 'none', border: 'none', color: '#cbd5e1', cursor: 'pointer', padding: '2px', display: 'flex' }}
            >
              <Trash2 size={13} />
            </button>
          )}
        </div>
      </div>

      {/* Body: Thumbnail + Title + 2-line Description Preview */}
      <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-start' }}>
        {hasMediaPreview && <TicketThumbnail ticket={ticket} />}
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
          <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#0f172a', lineHeight: 1.35 }}>
            {ticket.title}
          </div>
          {(ticket.description || ticket.transcription) && (
            <div style={{
              fontSize: '0.78rem',
              color: '#64748b',
              lineHeight: 1.4,
              display: '-webkit-box',
              WebkitLineClamp: 2,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden'
            }}>
              {ticket.transcription || ticket.description}
            </div>
          )}
        </div>
      </div>

      {/* Footer: Subtle status + elapsed + turn + counts + arrow */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '0.5rem',
        paddingTop: '0.35rem',
        borderTop: '1px solid #f1f5f9',
        fontSize: '0.73rem',
        color: '#64748b'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: '#475569', fontWeight: 600 }}>
            {renderStatusIcon(statusConfig.iconName, 13)}
            {statusConfig.label}
          </span>
          <span style={{ color: '#94a3b8' }}>
            • {formatKanbanElapsed(ticket.lastActivityAt || ticket.createdAt)} ago
          </span>
          {!isClosed && !isMyTurn && (
            <span style={{
              fontSize: '0.68rem',
              fontWeight: 600,
              padding: '1px 6px',
              borderRadius: '4px',
              backgroundColor: '#f8fafc',
              color: '#64748b',
              border: '1px solid #e2e8f0'
            }}>
              Waiting: {waitingLabel}
            </span>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', color: '#94a3b8' }}>
          {ticket.videoUrl && (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '2px', color: '#64748b' }}>
              <Video size={12} /> {ticket.clipDuration ? `${ticket.clipDuration}s` : ''}
            </span>
          )}
          {ticket.quotes && ticket.quotes.length > 0 && (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '2px', color: '#64748b', fontWeight: 600 }}>
              <DollarSign size={12} /> {ticket.quotes.length}
            </span>
          )}
          {(ticket.commentCount || 0) > 0 && (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '2px' }}>
              <MessageSquare size={12} /> {ticket.commentCount}
            </span>
          )}
          <ArrowRight size={13} color="#94a3b8" />
        </div>
      </div>
    </div>
  );
};
