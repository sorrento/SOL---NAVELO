import React from 'react';
import { Draggable } from '@hello-pangea/dnd';
import { Ship, MessageSquare, Trash2, Video, DollarSign, Clock } from 'lucide-react';
import { Ticket, CATEGORY_CONFIG } from '../../types/ticket';
import { getTicketWaitingFor, getWaitingForLabel } from '../../utils/ticketFlow';
import { formatKanbanElapsed } from './kanbanUtils';

interface KanbanTicketCardProps {
  ticket: Ticket;
  index: number;
  isFleetManager: boolean;
  isMyTurn: boolean;
  onSelect: (ticket: Ticket) => void;
  onDelete: (e: React.MouseEvent, ticketId: string) => void;
}

const WAITING_BADGE_STYLES: Record<'captain' | 'owner' | 'tech' | 'none', { bg: string; color: string; border: string }> = {
  captain: { bg: '#e0f2fe', color: '#0369a1', border: '#bae6fd' },
  owner: { bg: '#fef3c7', color: '#b45309', border: '#fde68a' },
  tech: { bg: '#ede9fe', color: '#6d28d9', border: '#ddd6fe' },
  none: { bg: '#f1f5f9', color: '#475569', border: '#e2e8f0' }
};

export const KanbanTicketCard: React.FC<KanbanTicketCardProps> = ({
  ticket,
  index,
  isFleetManager,
  isMyTurn,
  onSelect,
  onDelete
}) => {
  const vessel = ticket.vesselName || ticket.companyName || 'Unassigned Vessel';
  const waitingFor = getTicketWaitingFor(ticket);
  const waitingLabel = getWaitingForLabel(waitingFor, vessel);
  const waitingStyle = WAITING_BADGE_STYLES[waitingFor];
  const catConfig = CATEGORY_CONFIG[ticket.category] || CATEGORY_CONFIG.maintenance;
  const isUrgent = ticket.priority === 'urgent' || ticket.isUserUrgent;
  const isNotClosed = ticket.status !== 'closed' && ticket.status !== 'rejected';

  let borderLeftStyle = '1px solid #e2e8f0';
  if (isUrgent && isNotClosed) {
    borderLeftStyle = '4px solid #ef4444';
  } else if (isMyTurn && isNotClosed) {
    borderLeftStyle = '4px solid #0284c7';
  }

  return (
    <Draggable draggableId={ticket.id} index={index}>
      {(dragProvided, dragSnapshot) => (
        <div
          ref={dragProvided.innerRef}
          {...dragProvided.draggableProps}
          {...dragProvided.dragHandleProps}
          onClick={() => onSelect(ticket)}
          style={{
            backgroundColor: 'white',
            borderRadius: '8px',
            padding: '0.75rem 0.85rem',
            boxShadow: dragSnapshot.isDragging
              ? '0 10px 15px -3px rgba(0, 0, 0, 0.2)'
              : '0 1px 3px rgba(0, 0, 0, 0.05)',
            border: '1px solid #e2e8f0',
            borderLeft: borderLeftStyle,
            cursor: 'grab',
            userSelect: 'none',
            position: 'relative',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.45rem',
            ...dragProvided.draggableProps.style
          }}
        >
          {/* Top Header: Vessel + Category + Delete */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0, overflow: 'hidden' }}>
              {isUrgent && (
                <span
                  title="Urgent"
                  style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#dc2626', boxShadow: '0 0 0 2px #fee2e2', flexShrink: 0 }}
                />
              )}
              <span
                style={{
                  fontSize: '0.78rem',
                  fontWeight: 800,
                  color: '#0f172a',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis'
                }}
              >
                <Ship size={13} color="#0284c7" style={{ flexShrink: 0 }} />
                {vessel}
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
              <span style={{
                fontSize: '0.65rem',
                fontWeight: 700,
                padding: '1px 6px',
                borderRadius: '4px',
                backgroundColor: catConfig.bg,
                color: catConfig.color,
                border: `1px solid ${catConfig.border}`
              }}>
                {catConfig.shortLabel}
              </span>
              {isFleetManager && (
                <button
                  type="button"
                  onClick={(e) => onDelete(e, ticket.id)}
                  title="Archive Request"
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#94a3b8',
                    cursor: 'pointer',
                    padding: '2px',
                    display: 'flex'
                  }}
                >
                  <Trash2 size={13} />
                </button>
              )}
            </div>
          </div>

          {/* Title */}
          <div style={{ fontSize: '0.84rem', fontWeight: 700, color: '#1e293b', lineHeight: 1.35 }}>
            {ticket.title}
          </div>

          {/* 3-Way "Who Has the Ball" Badge */}
          {isNotClosed && (
            <div style={{
              display: 'inline-flex',
              alignItems: 'center',
              alignSelf: 'flex-start',
              gap: '4px',
              padding: '2px 7px',
              borderRadius: '9999px',
              fontSize: '0.68rem',
              fontWeight: 800,
              backgroundColor: waitingStyle.bg,
              color: waitingStyle.color,
              border: `1px solid ${waitingStyle.border}`
            }}>
              {isMyTurn ? '● Your Turn — ' : 'Waiting on: '}
              {waitingLabel}
            </div>
          )}

          {/* Footer metadata */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: '0.7rem',
            color: '#64748b',
            paddingTop: '0.25rem',
            borderTop: '1px solid #f1f5f9'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span style={{ fontWeight: 700, color: '#475569' }}>#{ticket.id}</span>
              {ticket.videoUrl && (
                <span title="60s Video Attached" style={{ display: 'inline-flex', alignItems: 'center', gap: '2px', color: '#0284c7', fontWeight: 700 }}>
                  <Video size={12} /> {ticket.clipDuration ? `${ticket.clipDuration}s` : 'Video'}
                </span>
              )}
              {ticket.quotes && ticket.quotes.length > 0 && (
                <span title="Quotes Attached" style={{ display: 'inline-flex', alignItems: 'center', gap: '2px', color: '#7c3aed', fontWeight: 700 }}>
                  <DollarSign size={12} /> {ticket.quotes.length}
                </span>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              {(ticket.commentCount || 0) > 0 && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '2px' }}>
                  <MessageSquare size={11} /> {ticket.commentCount}
                </span>
              )}
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '2px' }}>
                <Clock size={11} /> {formatKanbanElapsed(ticket.lastActivityAt || ticket.createdAt)}
              </span>
            </div>
          </div>
        </div>
      )}
    </Draggable>
  );
};
