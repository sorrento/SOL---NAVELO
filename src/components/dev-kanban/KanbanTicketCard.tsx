import React from 'react';
import { Draggable } from '@hello-pangea/dnd';
import { Building2, CheckSquare, MessageSquare, Pause, Play, Timer, Trash2, User, Video } from 'lucide-react';
import { Ticket } from '../../types/ticket';
import { ticketService } from '../../services/ticketService';
import { calculateTicketSla } from '../../utils/slaUtils';
import { formatKanbanDateTime, formatKanbanElapsed, isTicketWaitingDev } from './kanbanUtils';

interface KanbanTicketCardProps {
  ticket: Ticket;
  index: number;
  isDev: boolean;
  onSelect: (ticket: Ticket) => void;
  onDelete: (e: React.MouseEvent, ticketId: string) => void;
}

export const KanbanTicketCard: React.FC<KanbanTicketCardProps> = ({
  ticket,
  index,
  isDev,
  onSelect,
  onDelete
}) => {
  const isWaitingDev = isTicketWaitingDev(ticket);
  const isNotClosed = ticket.status !== 'resuelto' && ticket.status !== 'cerrado';
  const isUrgent = ticket.isUserUrgent || ticket.priority === 'urgent';
  const isUntouchedOpen =
    ticket.status === 'abierto' &&
    !ticket.takenAt &&
    !ticket.assignedDevId &&
    !ticket.commentCount &&
    ticket.lastActorRole !== 'dev' &&
    (!ticket.lastActivityType || ticket.lastActivityType === 'created');

  let borderLeftStyle = '1px solid #e2e8f0';
  if (isUrgent && isNotClosed) {
    borderLeftStyle = '4px solid #ef4444';
  } else if (isWaitingDev && isNotClosed) {
    borderLeftStyle = '4px solid #f59e0b';
  }

  const sla = ticket.status !== 'cerrado' ? calculateTicketSla(ticket) : null;
  const isWaitingClient = ticket.status === 'requiere_info' || ticket.status === 'validar_usuario';
  const clientWaitOverOneDay = Boolean(sla && isWaitingClient && sla.clientWaitMs >= 24 * 60 * 60 * 1000);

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
            transition: 'box-shadow 0.15s ease, border-color 0.15s ease',
            ...dragProvided.draggableProps.style
          }}
        >
          {/* Top Header */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem', gap: '6px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0, overflow: 'hidden' }}>
              {isUrgent && (
                <span
                  title="Ticket Urgente"
                  style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#dc2626', boxShadow: '0 0 0 2px #fee2e2', flexShrink: 0 }}
                />
              )}
              <span
                style={{
                  fontSize: '0.8rem',
                  fontWeight: 800,
                  color: '#0f172a',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  letterSpacing: '-0.01em',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis'
                }}
                title={ticket.companyName || 'General'}
              >
                <Building2 size={13} color="#475569" style={{ flexShrink: 0 }} />
                {ticket.companyName || 'General'}
              </span>

              {ticket.subSection && (
                <span
                  title={`Subsección: ${ticket.subSection}`}
                  style={{
                    fontSize: '0.68rem',
                    fontWeight: 700,
                    color: '#0f766e',
                    backgroundColor: '#ccfbf1',
                    border: '1px solid #99f6e4',
                    borderRadius: '4px',
                    padding: '1px 5px',
                    whiteSpace: 'nowrap',
                    flexShrink: 0
                  }}
                >
                  {ticket.subSection}
                </span>
              )}

              <span style={{ fontSize: '0.7rem', color: '#94a3b8', fontFamily: 'monospace', fontWeight: 600, flexShrink: 0 }}>
                #{ticket.id}
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
              {sla && clientWaitOverOneDay && (
                <span
                  title={`Esperando feedback/validación del cliente por ${sla.clientWaitFormatted}`}
                  style={{ fontSize: '0.62rem', fontWeight: 700, padding: '0.08rem 0.3rem', borderRadius: '4px', backgroundColor: '#fef3c7', color: '#b45309', display: 'inline-flex', alignItems: 'center', gap: '2px' }}
                >
                  👤 {sla.clientWaitFormatted}
                </span>
              )}
              {sla && sla.hasBreachedSla && (
                <span
                  title="SLA excedido"
                  style={{ fontSize: '0.62rem', fontWeight: 700, padding: '0.08rem 0.3rem', borderRadius: '4px', backgroundColor: '#fee2e2', color: '#dc2626', display: 'inline-flex', alignItems: 'center', gap: '2px' }}
                >
                  <Timer size={10} /> SLA
                </span>
              )}

              {isUrgent && (
                <span
                  title="Urgente indicado por el usuario"
                  style={{ fontSize: '0.62rem', fontWeight: 800, padding: '0.08rem 0.35rem', borderRadius: '4px', textTransform: 'uppercase', backgroundColor: '#fee2e2', color: '#dc2626', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                >
                  <span style={{ width: '5px', height: '5px', borderRadius: '50%', backgroundColor: '#dc2626', display: 'inline-block' }} />
                  URGENTE
                </span>
              )}

              {isDev && (
                <button
                  type="button"
                  onClick={(e) => onDelete(e, ticket.id)}
                  title="Eliminar ticket"
                  style={{ background: 'none', border: 'none', color: '#cbd5e1', cursor: 'pointer', padding: '2px', borderRadius: '4px', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'color 0.15s ease' }}
                  onMouseEnter={(e) => { e.currentTarget.style.color = '#ef4444'; }}
                  onMouseLeave={(e) => { e.currentTarget.style.color = '#cbd5e1'; }}
                >
                  <Trash2 size={12} />
                </button>
              )}
            </div>
          </div>

          {/* Título */}
          <h4 style={{
            fontSize: '0.85rem',
            fontWeight: 600,
            color: '#0f172a',
            marginBottom: '0.45rem',
            lineHeight: '1.35',
            display: '-webkit-box',
            WebkitLineClamp: 3,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden'
          }}>
            {isUntouchedOpen && (
              <span
                title="Sin interacción todavía"
                style={{
                  display: 'inline-block',
                  width: '7px',
                  height: '7px',
                  borderRadius: '50%',
                  backgroundColor: '#0284c7',
                  boxShadow: '0 0 0 2px #e0f2fe',
                  marginRight: '6px',
                  verticalAlign: 'middle',
                  transform: 'translateY(-1px)'
                }}
              />
            )}
            {ticket.title}
          </h4>

          {/* Footer metadata */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: '1px solid #f1f5f9', paddingTop: '0.4rem', fontSize: '0.68rem', color: '#64748b' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', minWidth: 0, overflow: 'hidden' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', color: '#64748b', fontWeight: 500 }}>
                <User size={11} /> {ticket.authorName.split(' ')[0]}
              </span>
              <span style={{ color: '#cbd5e1' }}>•</span>
              <span
                title={`Creado: ${formatKanbanDateTime(ticket.createdAt)}${ticket.lastActivityAt && ticket.lastActivityAt !== ticket.createdAt ? ` | Última interacción: ${formatKanbanDateTime(ticket.lastActivityAt)}` : ''}`}
                style={{ color: '#94a3b8', whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
              >
                <span>hace {formatKanbanElapsed(ticket.createdAt)}</span>
                {ticket.lastActivityAt && ticket.lastActivityAt !== ticket.createdAt && (
                  <>
                    <span style={{ color: '#cbd5e1' }}>|</span>
                    <span style={{ color: '#64748b', fontWeight: 600 }}>act. {formatKanbanElapsed(ticket.lastActivityAt)}</span>
                  </>
                )}
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexShrink: 0 }}>
              {isNotClosed && isWaitingDev && (
                <span
                  title={`Esperando respuesta de Dev (último mensaje de ${ticket.lastActorName || ticket.authorName})`}
                  style={{ fontSize: '0.62rem', fontWeight: 700, color: '#d97706', backgroundColor: '#fffbeb', padding: '0.05rem 0.3rem', borderRadius: '3px' }}
                >
                  dev
                </span>
              )}
              {ticket.checklist && ticket.checklist.length > 0 && (
                <span
                  title={`Checklist: ${ticket.checklist.filter((i) => i.completed).length}/${ticket.checklist.length} tareas completadas`}
                  style={{
                    fontSize: '0.62rem',
                    fontWeight: 700,
                    color: ticket.checklist.filter((i) => i.completed).length === ticket.checklist.length ? '#10b981' : '#6366f1',
                    backgroundColor: ticket.checklist.filter((i) => i.completed).length === ticket.checklist.length ? '#ecfdf5' : '#f5f3ff',
                    padding: '0.05rem 0.3rem',
                    borderRadius: '3px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '3px'
                  }}
                >
                  <CheckSquare size={10} />
                  <span>{ticket.checklist.filter((i) => i.completed).length}/{ticket.checklist.length}</span>
                </span>
              )}
              {ticket.videoUrl && (
                <span style={{ color: '#0284c7', display: 'flex', alignItems: 'center', gap: '2px' }} title="Video adjunto">
                  <Video size={11} />
                </span>
              )}
              {ticket.status === 'en_revision' && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    ticketService.toggleInReviewPause(ticket.id, !ticket.inReviewPaused);
                  }}
                  title={ticket.inReviewPaused ? 'Reanudar reloj de horas' : 'Pausar reloj de horas'}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '3px',
                    padding: '1px 6px',
                    borderRadius: '999px',
                    fontSize: '0.68rem',
                    fontWeight: 700,
                    border: ticket.inReviewPaused ? '1px solid #cbd5e1' : '1px solid #f59e0b',
                    backgroundColor: ticket.inReviewPaused ? '#f1f5f9' : '#fffbeb',
                    color: ticket.inReviewPaused ? '#475569' : '#b45309',
                    cursor: 'pointer'
                  }}
                >
                  {ticket.inReviewPaused ? <Play size={10} /> : <Pause size={10} />}
                  <span>{ticket.inReviewPaused ? 'Pausado' : 'Activo'}</span>
                </button>
              )}
              {ticket.commentCount ? (
                <span style={{ color: '#64748b', display: 'flex', alignItems: 'center', gap: '2px' }} title={`${ticket.commentCount} comentarios`}>
                  <MessageSquare size={11} /> {ticket.commentCount}
                </span>
              ) : null}
            </div>
          </div>
        </div>
      )}
    </Draggable>
  );
};
