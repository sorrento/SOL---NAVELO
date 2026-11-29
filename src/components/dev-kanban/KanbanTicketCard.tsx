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

const WAITING_TEXT_COLORS: Record<'captain' | 'owner' | 'tech' | 'none', string> = {
    captain: '#0369a1',
    owner: '#b45309',
    tech: '#6d28d9',
    none: '#64748b'
};

export const KanbanTicketCard: React.FC<KanbanTicketCardProps> = ({
  ticket,
  index,
  isFleetManager,
  isMyTurn,
  onSelect,
  onDelete
}) => {
  const vessel = ticket.vesselName || ticket.companyName || 'Unassigned';
  const waitingFor = getTicketWaitingFor(ticket);
  const waitingLabel = getWaitingForLabel(waitingFor, vessel);
  const waitingColor = WAITING_TEXT_COLORS[waitingFor];
  const catConfig = CATEGORY_CONFIG[ticket.category] || CATEGORY_CONFIG.maintenance;
  const isUrgent = ticket.priority === 'urgent' || ticket.isUserUrgent;
  const isNotClosed = ticket.status !== 'closed' && ticket.status !== 'rejected';

  let borderLeftStyle = '1px solid #e2e8f0';
  if (isUrgent && isNotClosed) {
    borderLeftStyle = '3px solid #ef4444';
  } else if (isMyTurn && isNotClosed) {
    borderLeftStyle = '3px solid #f59e0b';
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
            padding: '0.65rem 0.75rem',
            boxShadow: dragSnapshot.isDragging
              ? '0 10px 15px -3px rgba(0, 0, 0, 0.16)'
            : '0 1px 2px rgba(0, 0, 0, 0.04)',
            border: '1px solid #e2e8f0',
      borderLeft: borderLeftStyle,
      cursor: 'grab',
      userSelect: 'none',
      position: 'relative',
      display: 'flex',
      flexDirection: 'column',
      gap: '0.35rem',
      ...dragProvided.draggableProps.style
          }}
        >
          {/* Top Header: Vessel + subtle #ID + subtle Category + Delete */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '4px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '5px', minWidth: 0, overflow: 'hidden' }}>
              {isUrgent && (
                <span
                  title="Urgent"
                  style={{ width: '7px', height: '7px', borderRadius: '50%', backgroundColor: '#dc2626', flexShrink: 0 }}
                />
              )}
              <span
                style={{
                  fontSize: '0.76rem',
                  fontWeight: 700,
                  color: '#0f172a',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis'
                }}
              >
                <Ship size={12} color="#64748b" style={{ flexShrink: 0 }} />
                {vessel}
              </span>
              <span style={{ fontSize: '0.66rem', color: '#94a3b8', fontFamily: 'monospace', fontWeight: 500, flexShrink: 0 }}>
                #{ticket.id}
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
              <span style={{
                fontSize: '0.62rem',
                fontWeight: 600,
                padding: '1px 5px',
                borderRadius: '4px',
                backgroundColor: '#f8fafc',
                color: '#64748b',
                border: '1px solid #e2e8f0'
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
                    color: '#cbd5e1',
                    cursor: 'pointer',
                    padding: '1px',
                    display: 'flex'
                  }}
                >
                  <Trash2 size={12} />
                </button>
              )}
            </div>
          </div>

          {/* Title */}
            <div style={{ fontSize: '0.82rem', fontWeight: 600, color: '#1e293b', lineHeight: 1.35 }}>
              {ticket.title}
            </div>

            {/* Footer metadata: subtle Who Has the Ball + media/comments/time */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontSize: '0.68rem',
              color: '#94a3b8',
              paddingTop: '0.25rem',
            borderTop: '1px solid #f1f5f9',
              gap: '6px'
            }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', minWidth: 0, overflow: 'hidden' }}>
                  {isNotClosed && (
                    <span
                      style={{
                        fontSize: '0.67rem',
                        fontWeight: 600,
                        color: waitingColor,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis'
                      }}
                      title={`Waiting on: ${waitingLabel}`}
                    >
                      {isMyTurn ? '● ' : ''}
                      {waitingLabel}
                    </span>
                  )}
                  {ticket.videoUrl && (
                      <span title="60s Video Attached" style={{ display: 'inline-flex', alignItems: 'center', gap: '2px', color: '#64748b' }}>
                        <Video size={11} />
                      </span>
              )}
                      {ticket.quotes && ticket.quotes.length > 0 && (
                <span title="Quotes Attached" style={{ display: 'inline-flex', alignItems: 'center', gap: '2px', color: '#6d28d9', fontWeight: 600 }}>
                  <DollarSign size={11} />{ticket.quotes.length}
                </span>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexShrink: 0 }}>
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
