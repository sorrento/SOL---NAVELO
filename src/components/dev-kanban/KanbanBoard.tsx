import React, { useState, useMemo } from 'react';
import { DragDropContext, Droppable, Draggable, DropResult } from '@hello-pangea/dnd';
import { Ticket, TicketStatus, STATUS_CONFIG } from '../../types/ticket';
import { ticketService } from '../../services/ticketService';
import { emailService } from '../../services/emailService';
import { useAuth } from '../../context/AuthContext';
import { Clock, MessageSquare, Play, Video, User, Trash2, BellRing, Check, Filter, Building2, Eye, EyeOff, Timer } from 'lucide-react';
import { renderStatusIcon } from '../../utils/statusIcons';
import { useConfirm } from '../../context/ConfirmContext';
import { useToast } from '../../context/ToastContext';
import { calculateTicketSla } from '../../utils/slaUtils';

interface KanbanBoardProps {
  tickets: Ticket[];
  onSelectTicket: (ticket: Ticket) => void;
}

const ALL_COLUMNS: TicketStatus[] = [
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
  const [companyFilter, setCompanyFilter] = useState<string>('all');
  const [showClosed, setShowClosed] = useState<boolean>(false);

  // Helper para formatear fecha completa con hora: DD/MM/AAAA HH:mm
  const formatDateTime = (dateStr?: string) => {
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
  };

  // Helper para calcular tiempo transcurrido en días y horas (ej: "2d 4h", "5h", "18m")
  const formatElapsed = (dateStr?: string) => {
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
  };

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

  // Extract unique companies from tickets
  const companies = useMemo(() => {
    const set = new Set<string>();
    tickets.forEach(t => {
      if (t.companyName && t.companyName.trim()) {
        set.add(t.companyName.trim());
      }
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [tickets]);

  // Filter tickets according to selected activity filter and company filter
  const filteredTickets = tickets.filter(t => {
    // 1. Company filter
    if (companyFilter !== 'all') {
      if (companyFilter === '__none__') {
        if (t.companyName && t.companyName.trim()) return false;
      } else {
        if ((t.companyName || '').trim() !== companyFilter) return false;
      }
    }

    // 2. Activity filter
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
    if (companyFilter !== 'all') {
      if (companyFilter === '__none__') {
        if (t.companyName && t.companyName.trim()) return false;
      } else if ((t.companyName || '').trim() !== companyFilter) {
        return false;
      }
    }
    const isUserLast = (t.lastActorRole === 'user') || (!t.lastActorRole && t.authorId);
    return isUserLast && t.status !== 'resuelto' && t.status !== 'cerrado';
  }).length;

  const waitingUserCount = tickets.filter(t => {
    if (companyFilter !== 'all') {
      if (companyFilter === '__none__') {
        if (t.companyName && t.companyName.trim()) return false;
      } else if ((t.companyName || '').trim() !== companyFilter) {
        return false;
      }
    }
    return t.lastActorRole === 'dev' && t.status !== 'resuelto' && t.status !== 'cerrado';
  }).length;

  const totalFilteredCount = tickets.filter(t => {
    if (companyFilter === 'all') return true;
    if (companyFilter === '__none__') return !t.companyName || !t.companyName.trim();
    return (t.companyName || '').trim() === companyFilter;
  }).length;

  const closedTicketsCount = filteredTickets.filter(t => t.status === 'cerrado').length;

  const activeColumns = useMemo(() => {
    return showClosed ? ALL_COLUMNS : ALL_COLUMNS.filter(col => col !== 'cerrado');
  }, [showClosed]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {/* Filters Header Bar */}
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
        {/* Left: Company Filter Selector */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-muted)' }}>
            <Building2 size={16} color="#0f766e" />
            <span>Empresa:</span>
          </div>
          <select
            value={companyFilter}
            onChange={(e) => setCompanyFilter(e.target.value)}
            style={{
              padding: '0.35rem 0.65rem',
              borderRadius: '6px',
              border: companyFilter !== 'all' ? '1.5px solid #0f766e' : '1px solid #cbd5e1',
              backgroundColor: companyFilter !== 'all' ? '#f0fdfa' : '#ffffff',
              color: companyFilter !== 'all' ? '#0f766e' : '#334155',
              fontSize: '0.8rem',
              fontWeight: 700,
              cursor: 'pointer',
              outline: 'none',
              minWidth: '160px'
            }}
          >
            <option value="all">🏢 Todas las empresas ({tickets.length})</option>
            {companies.map((comp) => {
              const compCount = tickets.filter(t => (t.companyName || '').trim() === comp).length;
              return (
                <option key={comp} value={comp}>
                  {comp} ({compCount})
                </option>
              );
            })}
            {tickets.some(t => !t.companyName || !t.companyName.trim()) && (
              <option value="__none__">
                Sin empresa asignada ({tickets.filter(t => !t.companyName || !t.companyName.trim()).length})
              </option>
            )}
          </select>

          {companyFilter !== 'all' && (
            <button
              type="button"
              onClick={() => setCompanyFilter('all')}
              style={{
                background: 'none',
                border: 'none',
                color: '#64748b',
                fontSize: '0.75rem',
                textDecoration: 'underline',
                cursor: 'pointer',
                padding: '0 4px'
              }}
            >
              Limpiar filtro
            </button>
          )}
        </div>

        {/* Right: Activity Filter */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-muted)' }}>
            <Filter size={15} />
            <span>Atención:</span>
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
            Todos ({totalFilteredCount})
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

          {/* Separador vertical */}
          <div style={{ width: '1px', height: '22px', backgroundColor: '#e2e8f0', margin: '0 2px' }} />

          {/* Toggle columna Cerrados */}
          <button
            type="button"
            onClick={() => setShowClosed(prev => !prev)}
            title={showClosed ? 'Ocultar columna Cerrados para expandir las demás' : 'Mostrar columna de tickets Cerrados'}
            style={{
              padding: '0.35rem 0.75rem',
              borderRadius: '6px',
              border: showClosed ? '1px solid #64748b' : '1px dashed #cbd5e1',
              backgroundColor: showClosed ? '#f8fafc' : '#ffffff',
              color: showClosed ? '#334155' : '#64748b',
              fontSize: '0.8rem',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              transition: 'all 0.15s ease'
            }}
          >
            {showClosed ? <EyeOff size={14} color="#64748b" /> : <Eye size={14} color="#64748b" />}
            <span>{showClosed ? 'Ocultar Closed' : 'Ver Closed'}</span>
            <span style={{
              backgroundColor: showClosed ? '#e2e8f0' : '#f1f5f9',
              color: '#475569',
              padding: '1px 6px',
              borderRadius: '10px',
              fontSize: '0.72rem'
            }}>
              {closedTicketsCount}
            </span>
          </button>
        </div>
      </div>

      {/* Kanban Drag & Drop Columns */}
      <DragDropContext onDragEnd={handleDragEnd}>
        <div style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${activeColumns.length}, minmax(260px, 1fr))`,
          gap: '1.15rem',
          overflowX: 'auto',
          paddingBottom: '1rem',
          minHeight: '600px'
        }}>
          {activeColumns.map((statusKey) => {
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
                                    {/* SLA Status Badge */}
                                    {(() => {
                                      const sla = calculateTicketSla(ticket);
                                      if (ticket.status === 'cerrado') return null;

                                      const isWaitingClient = ticket.status === 'requiere_info' || ticket.status === 'validar_usuario';
                                      const clientWaitMs = sla.clientWaitMs;
                                      const clientWaitOverOneDay = isWaitingClient && clientWaitMs >= 24 * 60 * 60 * 1000;

                                      return (
                                        <>
                                          {clientWaitOverOneDay && (
                                            <span
                                              title={`Esperando feedback/validación del cliente por ${sla.clientWaitFormatted}`}
                                              style={{
                                                fontSize: '0.62rem',
                                                fontWeight: 700,
                                                padding: '0.1rem 0.35rem',
                                                borderRadius: '4px',
                                                backgroundColor: '#fef3c7',
                                                color: '#b45309',
                                                border: '1px solid #fde68a',
                                                display: 'inline-flex',
                                                alignItems: 'center',
                                                gap: '2px'
                                              }}
                                            >
                                              👤 {sla.clientWaitFormatted}
                                            </span>
                                          )}
                                          {sla.hasBreachedSla && (
                                            <span
                                              title="Uno o más SLAs excedieron el tiempo objetivo (descontando tiempo del cliente)"
                                              style={{
                                                fontSize: '0.62rem',
                                                fontWeight: 700,
                                                padding: '0.1rem 0.35rem',
                                                borderRadius: '4px',
                                                backgroundColor: '#fee2e2',
                                                color: '#dc2626',
                                                border: '1px solid #fecaca',
                                                display: 'inline-flex',
                                                alignItems: 'center',
                                                gap: '2px'
                                              }}
                                            >
                                              <Timer size={10} /> SLA
                                            </span>
                                          )}
                                        </>
                                      );
                                    })()}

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

                                {/* Timestamps and elapsed tracking */}
                                <div style={{
                                  display: 'flex',
                                  flexDirection: 'column',
                                  gap: '0.25rem',
                                  borderTop: '1px solid #f1f5f9',
                                  paddingTop: '0.45rem',
                                  marginTop: '0.45rem',
                                  fontSize: '0.68rem',
                                  color: '#64748b'
                                }}>
                                  {/* Row 1: Creation date & time + Elapsed since creation */}
                                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '4px' }}>
                                    <span
                                      title={`Creado el ${formatDateTime(ticket.createdAt)} (${formatElapsed(ticket.createdAt)} atrás)`}
                                      style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', color: '#475569', fontWeight: 600 }}
                                    >
                                      <Clock size={11} color="#64748b" />
                                      {formatDateTime(ticket.createdAt)}
                                    </span>
                                    <span style={{
                                      backgroundColor: '#f1f5f9',
                                      color: '#334155',
                                      padding: '0.05rem 0.35rem',
                                      borderRadius: '4px',
                                      fontWeight: 700,
                                      fontSize: '0.64rem'
                                    }} title={`Tiempo transcurrido desde creación: ${formatElapsed(ticket.createdAt)}`}>
                                      hace {formatElapsed(ticket.createdAt)}
                                    </span>
                                  </div>

                                  {/* Row 2: Author, Last interaction elapsed & Media counters */}
                                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '0.15rem' }}>
                                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', color: '#64748b' }}>
                                      <User size={11} /> {ticket.authorName.split(' ')[0]}
                                    </span>

                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                                      {ticket.lastActivityAt && ticket.lastActivityAt !== ticket.createdAt && (
                                        <span
                                          title={`Última interacción: ${formatDateTime(ticket.lastActivityAt)} (hace ${formatElapsed(ticket.lastActivityAt)})`}
                                          style={{
                                            fontSize: '0.64rem',
                                            color: '#0369a1',
                                            backgroundColor: '#f0f9ff',
                                            border: '1px solid #e0f2fe',
                                            padding: '0.05rem 0.3rem',
                                            borderRadius: '4px',
                                            fontWeight: 600
                                          }}
                                        >
                                          act. hace {formatElapsed(ticket.lastActivityAt)}
                                        </span>
                                      )}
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
