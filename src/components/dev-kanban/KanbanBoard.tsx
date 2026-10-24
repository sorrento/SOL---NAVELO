import React, { useState, useMemo } from 'react';
import { DragDropContext, Droppable, Draggable, DropResult } from '@hello-pangea/dnd';
import { Ticket, TicketStatus, STATUS_CONFIG } from '../../types/ticket';
import { ticketService } from '../../services/ticketService';
import { emailService } from '../../services/emailService';
import { useAuth } from '../../context/AuthContext';
import { Clock, MessageSquare, Play, Video, User, Trash2, BellRing, Check, Filter, Building2, Eye, EyeOff, Timer, Search, X } from 'lucide-react';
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
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [isSearchFocused, setIsSearchFocused] = useState<boolean>(false);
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

  // Determina si la última actividad del ticket vino de un cliente/usuario y por ende espera acción del equipo dev
  const isTicketWaitingDev = (t: Ticket): boolean => {
    if (t.status === 'resuelto' || t.status === 'cerrado') return false;

    const actorEmail = (t.lastActorEmail || '').toLowerCase().trim();
    const actorName = (t.lastActorName || '').toLowerCase().trim();
    const authorEmail = (t.authorEmail || '').toLowerCase().trim();
    const devEmail = 'brain@npr.cl';

    // 1. Si explícitamente se guardó rol de usuario
    if (t.lastActorRole === 'user') return true;

    // 2. Si el último en interactuar fue claramente el dev brain@npr.cl
    if (actorEmail === devEmail) return false;

    // 3. Si el último en interactuar fue un usuario conocido (Iván, Julio, autor del ticket, etc.)
    if (
      actorEmail === 'bladerunner@npr.cl' ||
      actorEmail === 'boss@npr.cl' ||
      actorName.includes('ivan') ||
      actorName.includes('iván') ||
      actorName.includes('julio')
    ) {
      return true;
    }

    // 4. Si el autor del ticket fue quien interactuó por última vez
    if (actorEmail && authorEmail && actorEmail === authorEmail && authorEmail !== devEmail) {
      return true;
    }

    // 5. Fallback por defecto si no hubo comentarios posteriores o no hay rol definido
    if (!t.lastActorRole && t.authorId) {
      return authorEmail !== devEmail;
    }

    return t.lastActorRole !== 'dev';
  };


  // Top empresas que tienen tickets esperando respuesta del equipo dev (máx 4, ordenadas de mayor a menor)
  const topWaitingCompanies = useMemo(() => {
    const countsByCompany: Record<string, number> = {};
    tickets.forEach(t => {
      if (isTicketWaitingDev(t) && t.companyName && t.companyName.trim()) {
        const comp = t.companyName.trim();
        countsByCompany[comp] = (countsByCompany[comp] || 0) + 1;
      }
    });

    return Object.entries(countsByCompany)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 4);
  }, [tickets]);

  const filteredTickets = tickets.filter(t => {
    // 0. Search term filter
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase().trim();
      const idMatch = String(t.id).toLowerCase().includes(q.replace(/^#/, ''));
      const titleMatch = (t.title || '').toLowerCase().includes(q);
      const companyMatch = (t.companyName || '').toLowerCase().includes(q);
      const authorMatch = (t.authorName || '').toLowerCase().includes(q) || (t.authorEmail || '').toLowerCase().includes(q);
      const descMatch = (t.description || '').toLowerCase().includes(q);
      if (!idMatch && !titleMatch && !companyMatch && !authorMatch && !descMatch) {
        return false;
      }
    }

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
      return isTicketWaitingDev(t);
    }
    if (activityFilter === 'waiting_user') {
      return !isTicketWaitingDev(t) && t.status !== 'resuelto' && t.status !== 'cerrado';
    }
    return true;
  });

  const waitingDevCount = tickets.filter(t => {
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase().trim();
      const idMatch = String(t.id).toLowerCase().includes(q.replace(/^#/, ''));
      const titleMatch = (t.title || '').toLowerCase().includes(q);
      const companyMatch = (t.companyName || '').toLowerCase().includes(q);
      const authorMatch = (t.authorName || '').toLowerCase().includes(q) || (t.authorEmail || '').toLowerCase().includes(q);
      if (!idMatch && !titleMatch && !companyMatch && !authorMatch) return false;
    }
    if (companyFilter !== 'all') {
      if (companyFilter === '__none__') {
        if (t.companyName && t.companyName.trim()) return false;
      } else if ((t.companyName || '').trim() !== companyFilter) {
        return false;
      }
    }
    return isTicketWaitingDev(t);
  }).length;

  const waitingUserCount = tickets.filter(t => {
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase().trim();
      const idMatch = String(t.id).toLowerCase().includes(q.replace(/^#/, ''));
      const titleMatch = (t.title || '').toLowerCase().includes(q);
      const companyMatch = (t.companyName || '').toLowerCase().includes(q);
      const authorMatch = (t.authorName || '').toLowerCase().includes(q) || (t.authorEmail || '').toLowerCase().includes(q);
      if (!idMatch && !titleMatch && !companyMatch && !authorMatch) return false;
    }
    if (companyFilter !== 'all') {
      if (companyFilter === '__none__') {
        if (t.companyName && t.companyName.trim()) return false;
      } else if ((t.companyName || '').trim() !== companyFilter) {
        return false;
      }
    }
    return !isTicketWaitingDev(t) && t.status !== 'resuelto' && t.status !== 'cerrado';
  }).length;

  const totalFilteredCount = tickets.filter(t => {
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase().trim();
      const idMatch = String(t.id).toLowerCase().includes(q.replace(/^#/, ''));
      const titleMatch = (t.title || '').toLowerCase().includes(q);
      const companyMatch = (t.companyName || '').toLowerCase().includes(q);
      const authorMatch = (t.authorName || '').toLowerCase().includes(q) || (t.authorEmail || '').toLowerCase().includes(q);
      if (!idMatch && !titleMatch && !companyMatch && !authorMatch) return false;
    }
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
            <option value="all">Todas ({tickets.length})</option>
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
              onClick={() => {
                setCompanyFilter('all');
              }}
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

          {/* Quick buttons: Empresas con tickets esperando respuesta dev */}
          {topWaitingCompanies.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap', marginLeft: '0.25rem' }}>
              {topWaitingCompanies.map(({ name, count }) => {
                const isSelected = companyFilter === name && activityFilter === 'waiting_dev';
                return (
                  <button
                    key={name}
                    type="button"
                    title={`Filtrar ${name} con respuesta pendiente (${count})`}
                    onClick={() => {
                      if (isSelected) {
                        setCompanyFilter('all');
                        setActivityFilter('all');
                      } else {
                        setCompanyFilter(name);
                        setActivityFilter('waiting_dev');
                      }
                    }}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      padding: '0.25rem 0.6rem',
                      borderRadius: '16px',
                      fontSize: '0.75rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                      border: isSelected ? '1px solid #0f766e' : '1px solid #cbd5e1',
                      backgroundColor: isSelected ? '#0f766e' : '#f8fafc',
                      color: isSelected ? '#ffffff' : '#334155',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <span>{name}</span>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        minWidth: '16px',
                        height: '16px',
                        padding: '0 4px',
                        borderRadius: '10px',
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        backgroundColor: isSelected ? 'rgba(255,255,255,0.25)' : '#fef3c7',
                        color: isSelected ? '#ffffff' : '#b45309'
                      }}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Center/Search: Quick real-time ticket search (compact / expand) */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          position: 'relative',
          width: (isSearchFocused || searchTerm.trim()) ? '260px' : '145px',
          transition: 'width 0.25s cubic-bezier(0.4, 0, 0.2, 1)'
        }}>
          <Search
            size={14}
            color={isSearchFocused ? '#0284c7' : '#94a3b8'}
            style={{
              position: 'absolute',
              left: '10px',
              pointerEvents: 'none',
              transition: 'color 0.2s ease'
            }}
          />
          <input
            type="text"
            placeholder={isSearchFocused || searchTerm.trim() ? "Buscar #ID, título, autor..." : "Buscar ticket..."}
            value={searchTerm}
            onFocus={() => setIsSearchFocused(true)}
            onBlur={() => setIsSearchFocused(false)}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{
              padding: '0.35rem 1.75rem 0.35rem 2rem',
              fontSize: '0.8rem',
              borderRadius: '6px',
              border: isSearchFocused
                ? '1px solid #0284c7'
                : searchTerm.trim()
                ? '1px solid #38bdf8'
                : '1px solid #cbd5e1',
              backgroundColor: isSearchFocused ? '#ffffff' : searchTerm.trim() ? '#f0f9ff' : '#f8fafc',
              boxShadow: isSearchFocused ? '0 0 0 3px rgba(2, 132, 199, 0.15)' : 'none',
              color: '#334155',
              outline: 'none',
              width: '100%',
              transition: 'all 0.2s ease'
            }}
          />
          {searchTerm.trim() && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              title="Limpiar búsqueda"
              style={{
                position: 'absolute',
                right: '6px',
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                padding: '2px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#64748b'
              }}
            >
              <X size={13} />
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
            Esperando Dev (Último: Usuario)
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
                        const isWaitingDev = isTicketWaitingDev(ticket);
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
                                  padding: '0.75rem 0.85rem',
                                  boxShadow: dragSnapshot.isDragging 
                                    ? '0 10px 15px -3px rgba(0, 0, 0, 0.2)' 
                                    : '0 1px 3px rgba(0, 0, 0, 0.05)',
                                  border: '1px solid #e2e8f0',
                                  borderLeft: isWaitingDev && isNotClosed ? '4px solid #f59e0b' : '1px solid #e2e8f0',
                                  cursor: 'grab',
                                  userSelect: 'none',
                                  position: 'relative',
                                  transition: 'box-shadow 0.15s ease, border-color 0.15s ease',
                                  ...dragProvided.draggableProps.style
                                }}
                              >
                                {/* Top Header: Empresa (protagonista), #id discreto, Badges clave y delete */}
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem', gap: '6px' }}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0, overflow: 'hidden' }}>
                                    {/* Empresa destacada como protagonista */}
                                    <span style={{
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
                                    }} title={ticket.companyName || 'General'}>
                                      <Building2 size={13} color="#475569" style={{ flexShrink: 0 }} />
                                      {ticket.companyName || 'General'}
                                    </span>

                                    {/* Número de ticket sutil */}
                                    <span style={{
                                      fontSize: '0.7rem',
                                      color: '#94a3b8',
                                      fontFamily: 'monospace',
                                      fontWeight: 600,
                                      flexShrink: 0
                                    }}>
                                      #{ticket.id}
                                    </span>
                                  </div>

                                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
                                    {/* SLA Status Badge (sobrio) */}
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
                                                padding: '0.08rem 0.3rem',
                                                borderRadius: '4px',
                                                backgroundColor: '#fef3c7',
                                                color: '#b45309',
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
                                              title="SLA excedido"
                                              style={{
                                                fontSize: '0.62rem',
                                                fontWeight: 700,
                                                padding: '0.08rem 0.3rem',
                                                borderRadius: '4px',
                                                backgroundColor: '#fee2e2',
                                                color: '#dc2626',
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

                                    {/* Prioridad solo si es urgente o alta */}
                                    {ticket.priority && ticket.priority !== 'normal' && (
                                      <span style={{
                                        fontSize: '0.62rem',
                                        fontWeight: 800,
                                        padding: '0.08rem 0.32rem',
                                        borderRadius: '4px',
                                        textTransform: 'uppercase',
                                        backgroundColor: ticket.priority === 'urgent' ? '#fee2e2' : '#ffedd5',
                                        color: ticket.priority === 'urgent' ? '#dc2626' : '#c2410c'
                                      }}>
                                        {ticket.priority}
                                      </span>
                                    )}

                                    {isDev && (
                                      <button
                                        type="button"
                                        onClick={(e) => handleDelete(e, ticket.id)}
                                        title="Eliminar ticket"
                                        style={{
                                          background: 'none',
                                          border: 'none',
                                          color: '#cbd5e1',
                                          cursor: 'pointer',
                                          padding: '2px',
                                          borderRadius: '4px',
                                          display: 'flex',
                                          alignItems: 'center',
                                          justifyContent: 'center',
                                          transition: 'color 0.15s ease'
                                        }}
                                        onMouseEnter={(e) => {
                                          e.currentTarget.style.color = '#ef4444';
                                        }}
                                        onMouseLeave={(e) => {
                                          e.currentTarget.style.color = '#cbd5e1';
                                        }}
                                      >
                                        <Trash2 size={12} />
                                      </button>
                                    )}
                                  </div>
                                </div>

                                {/* Título del Ticket */}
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
                                  {ticket.title}
                                </h4>

                                {/* Timestamps y metadata sobria */}
                                <div style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                  borderTop: '1px solid #f1f5f9',
                                  paddingTop: '0.4rem',
                                  fontSize: '0.68rem',
                                  color: '#64748b'
                                }}>
                                  {/* Izquierda: Autor y tiempos (creación | última interacción) */}
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', minWidth: 0, overflow: 'hidden' }}>
                                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', color: '#64748b', fontWeight: 500 }}>
                                      <User size={11} /> {ticket.authorName.split(' ')[0]}
                                    </span>
                                    <span style={{ color: '#cbd5e1' }}>•</span>
                                    <span
                                      title={`Creado: ${formatDateTime(ticket.createdAt)}${ticket.lastActivityAt && ticket.lastActivityAt !== ticket.createdAt ? ` | Última interacción: ${formatDateTime(ticket.lastActivityAt)}` : ''}`}
                                      style={{ color: '#94a3b8', whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                                    >
                                      <span>hace {formatElapsed(ticket.createdAt)}</span>
                                      {ticket.lastActivityAt && ticket.lastActivityAt !== ticket.createdAt && (
                                        <>
                                          <span style={{ color: '#cbd5e1' }}>|</span>
                                          <span style={{ color: '#64748b', fontWeight: 600 }}>act. {formatElapsed(ticket.lastActivityAt)}</span>
                                        </>
                                      )}
                                    </span>
                                  </div>

                                  {/* Derecha: Indicador si espera dev + media counters */}
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexShrink: 0 }}>
                                    {isNotClosed && isWaitingDev && (
                                      <span
                                        title={`Esperando respuesta de Dev (último mensaje de ${ticket.lastActorName || ticket.authorName})`}
                                        style={{
                                          fontSize: '0.62rem',
                                          fontWeight: 700,
                                          color: '#d97706',
                                          backgroundColor: '#fffbeb',
                                          padding: '0.05rem 0.3rem',
                                          borderRadius: '3px'
                                        }}
                                      >
                                        dev
                                      </span>
                                    )}
                                    {ticket.videoUrl && (
                                      <span style={{ color: '#0284c7', display: 'flex', alignItems: 'center', gap: '2px' }} title="Video adjunto">
                                        <Video size={11} />
                                      </span>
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
