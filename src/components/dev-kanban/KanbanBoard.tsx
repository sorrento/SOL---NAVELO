import React, { useState } from 'react';
import { DragDropContext, Droppable, Draggable, DropResult } from '@hello-pangea/dnd';
import { Ticket, TicketStatus, STATUS_CONFIG } from '../../types/ticket';
import { ticketService } from '../../services/ticketService';
import { emailService } from '../../services/emailService';
import { useAuth } from '../../context/AuthContext';
import { Clock, MessageSquare, Play, Video, User, Trash2, BellRing, Check, Filter } from 'lucide-react';
import { renderStatusIcon } from '../../utils/statusIcons';
import { useConfirm } from '../../context/ConfirmContext';
import { useToast } from '../../context/ToastContext';

interface KanbanBoardProps {
  tickets: Ticket[];
  onSelectTicket: (ticket: Ticket) => void;
}

const COLUMNS: TicketStatus[] = [
  'abierto',
  'en_revision',
  'requiere_info',
  'validar_usuario',
  'resuelto',
  'cerrado'
];

export const KanbanBoard: React.FC<KanbanBoardProps> = ({ tickets, onSelectTicket }) => {
  const { currentUser, isDev } = useAuth();
  const { confirm } = useConfirm();
  const { toast } = useToast();
  const [activityFilter, setActivityFilter] = useState<'all' | 'waiting_dev' | 'waiting_user'>('all');

  const handleDelete = async (e: React.MouseEvent, ticketId: string) => {
    e.stopPropagation();
    const ok = await confirm({
      title: 'Archivar Ticket',
      message: `¿Deseas archivar el ticket #${ticketId}? Se moverá a la Papelera de tickets archivados.`,
      confirmText: 'Archivar Ticket',
      cancelText: 'Cancelar',
      type: 'warning'
    });
    if (ok) {
      try {
        await ticketService.archiveTicket(ticketId, {
          name: currentUser?.name || 'Dev Team',
          email: currentUser?.email || ''
        });
        toast.success(`Ticket #${ticketId} movido a la papelera`, 'Ticket Archivado');
      } catch (err) {
        toast.error('No se pudo archivar el ticket', 'Error');
      }
    }
  };

  const handleDragEnd = async (result: DropResult) => {
    const { destination, source, draggableId } = result;

    if (!destination) return;
    if (destination.droppableId === source.droppableId && destination.index === source.index) return;

    const newStatus = destination.droppableId as TicketStatus;
    const ticket = tickets.find(t => t.id === draggableId);

    if (ticket && ticket.status !== newStatus) {
      await ticketService.updateTicketStatus(ticket.id, newStatus, {
        id: currentUser.id,
        name: currentUser.name,
        email: currentUser.email,
        role: currentUser.role
      });
      await emailService.notifyStatusChanged(ticket, ticket.status, newStatus, currentUser.name);
    }
  };

  // Filter tickets according to selected activity filter
  const filteredTickets = tickets.filter(t => {
    if (activityFilter === 'waiting_dev') {
      const isUserLast = (t.lastActorRole === 'user') || (!t.lastActorRole && t.authorId);
      const isNotClosed = t.status !== 'resuelto' && t.status !== 'cerrado';
      return isUserLast && isNotClosed;
    }
    if (activityFilter === 'waiting_user') {
      return t.lastActorRole === 'dev' && t.status !== 'resuelto' && t.status !== 'cerrado';
    }
    return true;
  });

  const waitingDevCount = tickets.filter(t => {
    const isUserLast = (t.lastActorRole === 'user') || (!t.lastActorRole && t.authorId);
    return isUserLast && t.status !== 'resuelto' && t.status !== 'cerrado';
  }).length;

  const waitingUserCount = tickets.filter(t => t.lastActorRole === 'dev' && t.status !== 'resuelto' && t.status !== 'cerrado').length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {/* Activity Filter Header Bar */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '0.75rem',
        backgroundColor: '#ffffff',
        padding: '0.65rem 1rem',
        borderRadius: '10px',
        border: '1px solid var(--border)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-muted)' }}>
          <Filter size={15} />
          <span>Filtro de Atención:</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => setActivityFilter('all')}
            style={{
              padding: '0.35rem 0.75rem',
              borderRadius: '6px',
              border: activityFilter === 'all' ? '1px solid #0284c7' : '1px solid #e2e8f0',
              backgroundColor: activityFilter === 'all' ? '#e0f2fe' : '#ffffff',
              color: activityFilter === 'all' ? '#0369a1' : '#475569',
              fontSize: '0.8rem',
              fontWeight: 700,
              cursor: 'pointer',
              transition: 'all 0.15s ease'
            }}
          >
            Todos ({tickets.length})
          </button>

          <button
            type="button"
            onClick={() => setActivityFilter('waiting_dev')}
            style={{
              padding: '0.35rem 0.75rem',
              borderRadius: '6px',
              border: activityFilter === 'waiting_dev' ? '1px solid #f59e0b' : '1px solid #e2e8f0',
              backgroundColor: activityFilter === 'waiting_dev' ? '#fef3c7' : '#ffffff',
              color: activityFilter === 'waiting_dev' ? '#b45309' : '#475569',
              fontSize: '0.8rem',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              transition: 'all 0.15s ease'
            }}
          >
            <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#f59e0b', display: 'inline-block' }} />
            🔥 Esperando Dev (Último: Usuario)
            <span style={{
              backgroundColor: activityFilter === 'waiting_dev' ? '#fde68a' : '#f1f5f9',
              color: '#92400e',
              padding: '1px 6px',
              borderRadius: '10px',
              fontSize: '0.75rem'
            }}>
              {waitingDevCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActivityFilter('waiting_user')}
            style={{
              padding: '0.35rem 0.75rem',
              borderRadius: '6px',
              border: activityFilter === 'waiting_user' ? '1px solid #6366f1' : '1px solid #e2e8f0',
              backgroundColor: activityFilter === 'waiting_user' ? '#eef2ff' : '#ffffff',
              color: activityFilter === 'waiting_user' ? '#4338ca' : '#475569',
              fontSize: '0.8rem',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              transition: 'all 0.15s ease'
            }}
          >
            <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#6366f1', display: 'inline-block' }} />
            Esperando Usuario
            <span style={{
              backgroundColor: activityFilter === 'waiting_user' ? '#e0e7ff' : '#f1f5f9',
              color: '#3730a3',
              padding: '1px 6px',
              borderRadius: '10px',
              fontSize: '0.75rem'
            }}>
              {waitingUserCount}
            </span>
          </button>
        </div>
      </div>

      {/* Kanban Drag & Drop Columns */}
      <DragDropContext onDragEnd={handleDragEnd}>
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(6, minmax(240px, 1fr))',
          gap: '1rem',
          overflowX: 'auto',
          paddingBottom: '1rem',
          minHeight: '600px'
        }}>
          {COLUMNS.map((statusKey) => {
            const colConf = STATUS_CONFIG[statusKey];
            const colTickets = filteredTickets.filter(t => t.status === statusKey);

            return (
              <div
                key={statusKey}
                style={{
                  backgroundColor: '#f1f5f9',
                  borderRadius: '12px',
                  padding: '0.75rem',
                  display: 'flex',
                  flexDirection: 'column',
                  minWidth: '240px'
                }}
              >
                {/* Column Header */}
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: '0.75rem',
                  paddingBottom: '0.5rem',
                  borderBottom: `2px solid ${colConf.color}`
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 700, fontSize: '0.85rem', color: colConf.color }}>
                    {renderStatusIcon(statusKey, 14)}
                    <span>{colConf.label}</span>
                  </div>
                  <span style={{
                    fontSize: '0.75rem',
                    fontWeight: 800,
                    backgroundColor: 'white',
                    color: '#475569',
                    padding: '0.15rem 0.5rem',
                    borderRadius: '10px'
                  }}>
                    {colTickets.length}
                  </span>
                </div>

                {/* Droppable Area */}
                <Droppable droppableId={statusKey}>
                  {(provided, snapshot) => (
                    <div
                      ref={provided.innerRef}
                      {...provided.droppableProps}
                      style={{
                        flex: 1,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.65rem',
                        minHeight: '150px',
                        backgroundColor: snapshot.isDraggingOver ? 'rgba(2, 132, 199, 0.05)' : 'transparent',
                        borderRadius: '8px',
                        transition: 'background-color 0.2s'
                      }}
                    >
                      {colTickets.map((ticket, index) => {
                        const isUserLast = (ticket.lastActorRole === 'user') || (!ticket.lastActorRole && ticket.authorId);
                        const isNotClosed = ticket.status !== 'resuelto' && ticket.status !== 'cerrado';

                        return (
                          <Draggable key={ticket.id} draggableId={ticket.id} index={index}>
                            {(dragProvided, dragSnapshot) => (
                              <div
                                ref={dragProvided.innerRef}
                                {...dragProvided.draggableProps}
                                {...dragProvided.dragHandleProps}
                                onClick={() => onSelectTicket(ticket)}
                                style={{
                                  backgroundColor: 'white',
                                  borderRadius: '8px',
                                  padding: '0.85rem',
                                  boxShadow: dragSnapshot.isDragging 
                                    ? '0 10px 15px -3px rgba(0, 0, 0, 0.2)' 
                                    : '0 1px 3px rgba(0, 0, 0, 0.05)',
                                  border: isUserLast && isNotClosed ? '1px solid #fcd34d' : '1px solid #e2e8f0',
                                  cursor: 'grab',
                                  userSelect: 'none',
                                  position: 'relative',
                                  ...dragProvided.draggableProps.style
                                }}
                              >
                                {/* Top Badges */}
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem', flexWrap: 'wrap', gap: '2px' }}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                                    <span style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--primary)' }}>
                                      #{ticket.id}
                                    </span>
                                    {ticket.companyName && (
                                      <span style={{
                                        fontSize: '0.65rem',
                                        fontWeight: 700,
                                        color: '#0f766e',
                                        backgroundColor: '#ccfbf1',
                                        border: '1px solid #99f6e4',
                                        padding: '0.05rem 0.35rem',
                                        borderRadius: '3px'
                                      }}>
                                        🏢 {ticket.companyName}
                                      </span>
                                    )}
                                  </div>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                                    <span style={{
                                      fontSize: '0.65rem',
                                      fontWeight: 700,
                                      padding: '0.1rem 0.35rem',
                                      borderRadius: '4px',
                                      textTransform: 'uppercase',
                                      backgroundColor: ticket.priority === 'urgent' ? '#fee2e2' : ticket.priority === 'high' ? '#ffedd5' : '#f1f5f9',
                                      color: ticket.priority === 'urgent' ? '#dc2626' : ticket.priority === 'high' ? '#c2410c' : '#475569'
                                    }}>
                                      {ticket.priority}
                                    </span>
                                    {isDev && (
                                      <button
                                        type="button"
                                        onClick={(e) => handleDelete(e, ticket.id)}
                                        title="Eliminar ticket"
                                        style={{
                                          background: 'none',
                                          border: 'none',
                                          color: '#94a3b8',
                                          cursor: 'pointer',
                                          padding: '2px 4px',
                                          borderRadius: '4px',
                                          display: 'flex',
                                          alignItems: 'center',
                                          justifyContent: 'center',
                                          transition: 'all 0.15s ease'
                                        }}
                                        onMouseEnter={(e) => {
                                          e.currentTarget.style.color = '#ef4444';
                                          e.currentTarget.style.backgroundColor = '#fee2e2';
                                        }}
                                        onMouseLeave={(e) => {
                                          e.currentTarget.style.color = '#94a3b8';
                                          e.currentTarget.style.backgroundColor = 'transparent';
                                        }}
                                      >
                                        <Trash2 size={12} />
                                      </button>
                                    )}
                                  </div>
                                </div>

                                {/* Last Actor Status Tag */}
                                {isNotClosed && (
                                  <div style={{ marginBottom: '0.4rem' }}>
                                    {isUserLast ? (
                                      <span style={{
                                        fontSize: '0.65rem',
                                        fontWeight: 700,
                                        backgroundColor: '#fef3c7',
                                        color: '#92400e',
                                        border: '1px solid #fde68a',
                                        padding: '0.1rem 0.4rem',
                                        borderRadius: '4px',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '3px'
                                      }}>
                                        🟡 Pendiente Dev (Último: {ticket.lastActorName?.split(' ')[0] || ticket.authorName.split(' ')[0]})
                                      </span>
                                    ) : (
                                      <span style={{
                                        fontSize: '0.65rem',
                                        fontWeight: 600,
                                        backgroundColor: '#eef2ff',
                                        color: '#4338ca',
                                        border: '1px solid #e0e7ff',
                                        padding: '0.1rem 0.4rem',
                                        borderRadius: '4px',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '3px'
                                      }}>
                                        🔵 Respondido por Dev
                                      </span>
                                    )}
                                  </div>
                                )}

                                <h4 style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '0.5rem', lineHeight: '1.3' }}>
                                  {ticket.title}
                                </h4>

                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.7rem', color: '#64748b', borderTop: '1px solid #f1f5f9', paddingTop: '0.4rem', marginTop: '0.4rem' }}>
                                  <span style={{ display: 'flex', alignItems: 'center', gap: '3px' }}>
                                    <User size={11} /> {ticket.authorName.split(' ')[0]}
                                  </span>
                                  
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                    <span style={{ fontSize: '0.65rem', color: '#94a3b8' }}>
                                      {new Date(ticket.lastActivityAt || ticket.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                    </span>
                                    {ticket.videoUrl && (
                                      <span style={{ color: '#0284c7', display: 'flex', alignItems: 'center', gap: '2px' }}>
                                        <Video size={11} /> {ticket.clipDuration?.toFixed(0)}s
                                      </span>
                                    )}
                                    {ticket.commentCount ? (
                                      <span style={{ color: '#6366f1', display: 'flex', alignItems: 'center', gap: '2px' }}>
                                        <MessageSquare size={11} /> {ticket.commentCount}
                                      </span>
                                    ) : null}
                                  </div>
                                </div>
                              </div>
                            )}
                          </Draggable>
                        );
                      })}
                      {provided.placeholder}
                    </div>
                  )}
                </Droppable>

              </div>
            );
          })}
        </div>
      </DragDropContext>
    </div>
  );
};
