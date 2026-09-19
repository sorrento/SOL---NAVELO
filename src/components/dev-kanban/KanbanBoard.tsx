import React from 'react';
import { DragDropContext, Droppable, Draggable, DropResult } from '@hello-pangea/dnd';
import { Ticket, TicketStatus, STATUS_CONFIG } from '../../types/ticket';
import { ticketService } from '../../services/ticketService';
import { emailService } from '../../services/emailService';
import { useAuth } from '../../context/AuthContext';
import { Clock, MessageSquare, Play, Video, User, Trash2 } from 'lucide-react';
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

  const handleDelete = async (e: React.MouseEvent, ticketId: string) => {
    e.stopPropagation();
    const ok = await confirm({
      title: 'Delete Ticket',
      message: `Are you sure you want to permanently delete ticket #${ticketId}? This action cannot be undone.`,
      confirmText: 'Delete Ticket',
      cancelText: 'Cancel',
      type: 'danger'
    });
    if (ok) {
      try {
        await ticketService.deleteTicket(ticketId);
        toast.success(`Ticket #${ticketId} deleted successfully`, 'Ticket Deleted');
      } catch (err) {
        toast.error('Could not delete ticket', 'Error');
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
      await ticketService.updateTicketStatus(ticket.id, newStatus, currentUser.id);
      await emailService.notifyStatusChanged(ticket, ticket.status, newStatus, currentUser.name);
    }
  };

  return (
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
          const colTickets = tickets.filter(t => t.status === statusKey);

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
                    {colTickets.map((ticket, index) => (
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
                              border: '1px solid #e2e8f0',
                              cursor: 'grab',
                              userSelect: 'none',
                              ...dragProvided.draggableProps.style
                            }}
                          >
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

                            <h4 style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '0.5rem', lineHeight: '1.3' }}>
                              {ticket.title}
                            </h4>

                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.7rem', color: '#64748b', borderTop: '1px solid #f1f5f9', paddingTop: '0.4rem', marginTop: '0.4rem' }}>
                              <span style={{ display: 'flex', alignItems: 'center', gap: '3px' }}>
                                <User size={11} /> {ticket.authorName.split(' ')[0]}
                              </span>
                              
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                <span style={{ fontSize: '0.65rem', color: '#94a3b8' }}>
                                  {new Date(ticket.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                </span>
                                {ticket.videoUrl && (
                                  <span style={{ color: '#0284c7', display: 'flex', alignItems: 'center', gap: '2px' }}>
                                    <Video size={11} /> {ticket.clipDuration?.toFixed(0)}s
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        )}
                      </Draggable>
                    ))}
                    {provided.placeholder}
                  </div>
                )}
              </Droppable>

            </div>
          );
        })}
      </div>
    </DragDropContext>
  );
};
