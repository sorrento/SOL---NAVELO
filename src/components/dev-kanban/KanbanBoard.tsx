import React, { useState, useMemo, useEffect } from 'react';
import { DragDropContext, Droppable, DropResult } from '@hello-pangea/dnd';
import { Ticket, TicketStatus, STATUS_CONFIG } from '../../types/ticket';
import { INITIAL_VESSELS } from '../../types/user';
import { ticketService } from '../../services/ticketService';
import { useAuth } from '../../context/AuthContext';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { renderStatusIcon } from '../common/statusIcons';
import { useConfirm } from '../../context/ConfirmContext';
import { useToast } from '../../context/ToastContext';
import { getTicketWaitingFor } from '../../utils/ticketFlow';
import { uniqueCompanyNames } from '../../utils/companyUtils';
import { matchesKanbanBaseFilters } from './kanbanUtils';
import { KanbanFiltersBar, TurnFilter } from './KanbanFiltersBar';
import { KanbanTicketCard } from './KanbanTicketCard';

interface KanbanBoardProps {
  tickets: Ticket[];
  onSelectTicket: (ticket: Ticket) => void;
}

const ACTIVE_COLUMNS: TicketStatus[] = [
  'submitted',
  'needs_info',
  'tech_review',
  'quote_approval',
  'in_execution',
  'captain_validation'
];

const ARCHIVED_STATE_COLUMNS: TicketStatus[] = ['closed', 'rejected'];

export const KanbanBoard: React.FC<KanbanBoardProps> = ({ tickets, onSelectTicket }) => {
  const { currentUser, isFleetManager } = useAuth();
  const { confirm } = useConfirm();
  const { toast } = useToast();

  const [searchTerm, setSearchTerm] = useState('');
  const [vesselFilter, setVesselFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [turnFilter, setTurnFilter] = useState<TurnFilter>('all');
  const [showClosed, setShowClosed] = useState(false);
  const [catalogVessels, setCatalogVessels] = useState<string[]>(INITIAL_VESSELS);
  const [collapsedColumns, setCollapsedColumns] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem('navelo_kanban_collapsed_cols');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const toggleColumnCollapse = (statusKey: TicketStatus) => {
    setCollapsedColumns((prev) => {
      const next = { ...prev, [statusKey]: !prev[statusKey] };
      try {
        localStorage.setItem('navelo_kanban_collapsed_cols', JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  useEffect(() => {
    ticketService.getCompanies().then((list) => {
      if (list.length > 0) setCatalogVessels(list);
    });
  }, []);

  const allVessels = useMemo(() => {
    const fromTickets = tickets.map((t) => t.vesselName || t.companyName).filter(Boolean) as string[];
    return uniqueCompanyNames([...catalogVessels, ...fromTickets]);
  }, [catalogVessels, tickets]);

  const baseFilteredTickets = useMemo(() => {
    return tickets.filter((t) => matchesKanbanBaseFilters(t, searchTerm, vesselFilter, categoryFilter, true));
  }, [tickets, searchTerm, vesselFilter, categoryFilter]);

  const counts = useMemo(() => {
    let myTurn = 0;
    let captain = 0;
    let owner = 0;
    let tech = 0;
    let closed = 0;

    for (const t of baseFilteredTickets) {
      if (t.status === 'closed' || t.status === 'rejected') {
        closed++;
        continue;
      }
      const w = getTicketWaitingFor(t);
      if (w === currentUser?.role) myTurn++;
      if (w === 'captain') captain++;
      if (w === 'owner') owner++;
      if (w === 'tech') tech++;
    }

    return { myTurn, captain, owner, tech, closed };
  }, [baseFilteredTickets, currentUser?.role]);

  const filteredTickets = useMemo(() => {
    return baseFilteredTickets.filter((t) => {
      if (turnFilter === 'all') return true;
      if (t.status === 'closed' || t.status === 'rejected') return false;
      const w = getTicketWaitingFor(t);
      if (turnFilter === 'my_turn') return w === currentUser?.role;
      return w === turnFilter;
    });
  }, [baseFilteredTickets, turnFilter, currentUser?.role]);

  const columnsToRender = showClosed
    ? [...ACTIVE_COLUMNS, ...ARCHIVED_STATE_COLUMNS]
    : ACTIVE_COLUMNS;

  const handleDelete = async (e: React.MouseEvent, ticketId: string) => {
    e.stopPropagation();
    const ok = await confirm({
      title: 'Archive Request',
      message: `Archive request #${ticketId}? You can restore it later from Archived Requests.`,
      confirmText: 'Archive',
      cancelText: 'Cancel',
      type: 'warning'
    });
    if (ok) {
      try {
        await ticketService.archiveTicket(ticketId, {
          name: currentUser?.name || 'Fleet Manager',
          email: currentUser?.email || ''
        });
        toast.success(`Request #${ticketId} archived`, 'Archived');
      } catch {
        toast.error('Failed to archive request', 'Error');
      }
    }
  };

  const handleDragEnd = async (result: DropResult) => {
    const { destination, source, draggableId } = result;
    if (!destination) return;
    if (destination.droppableId === source.droppableId && destination.index === source.index) return;

    const newStatus = destination.droppableId as TicketStatus;
    const ticket = tickets.find((t) => t.id === draggableId);

    if (ticket && ticket.status !== newStatus && currentUser) {
      try {
        await ticketService.updateTicketStatus(
          ticket.id,
          newStatus,
          { id: currentUser.id, name: currentUser.name, email: currentUser.email, role: currentUser.role },
          { suppressEmail: true }
        );
      } catch (err: any) {
        toast.error(err?.message || 'Failed to update request status', 'Error');
      }
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <KanbanFiltersBar
        vessels={allVessels}
        vesselFilter={vesselFilter}
        setVesselFilter={setVesselFilter}
        categoryFilter={categoryFilter}
        setCategoryFilter={setCategoryFilter}
        searchTerm={searchTerm}
        setSearchTerm={setSearchTerm}
        turnFilter={turnFilter}
        setTurnFilter={setTurnFilter}
        currentRole={currentUser?.role}
        myTurnCount={counts.myTurn}
        captainCount={counts.captain}
        ownerCount={counts.owner}
        techCount={counts.tech}
        totalFilteredCount={baseFilteredTickets.filter((t) => t.status !== 'closed' && t.status !== 'rejected').length}
        showClosed={showClosed}
        setShowClosed={setShowClosed}
        closedCount={counts.closed}
      />

      <DragDropContext onDragEnd={handleDragEnd}>
        <div
          style={{
            display: 'flex',
            gap: '0.85rem',
            overflowX: 'auto',
            paddingBottom: '0.5rem',
            alignItems: 'stretch'
          }}
        >
          {columnsToRender.map((statusKey) => {
            const config = STATUS_CONFIG[statusKey];
            const colTickets = filteredTickets.filter((t) => t.status === statusKey);
            const isCollapsed = Boolean(collapsedColumns[statusKey]);

            return (
              <div
                key={statusKey}
                onClick={isCollapsed ? () => toggleColumnCollapse(statusKey) : undefined}
                title={isCollapsed ? `"${config.label}" column collapsed. Click to expand or drop a request here.` : undefined}
                style={{
                  backgroundColor: '#f8fafc',
                  borderRadius: '12px',
                  border: isCollapsed ? '1px dashed #cbd5e1' : '1px solid #e2e8f0',
                  display: 'flex',
                  flexDirection: 'column',
                  minHeight: '420px',
                  minWidth: isCollapsed ? '44px' : '260px',
                  maxWidth: isCollapsed ? '44px' : '520px',
                  flex: isCollapsed ? '0 0 44px' : '1 1 260px',
                  overflow: 'hidden',
                  cursor: isCollapsed ? 'pointer' : 'default',
                  transition: 'flex 0.24s cubic-bezier(0.4, 0, 0.2, 1), min-width 0.24s cubic-bezier(0.4, 0, 0.2, 1), max-width 0.24s cubic-bezier(0.4, 0, 0.2, 1), border-color 0.2s ease'
                }}
              >
                {isCollapsed ? (
                  <div style={{
                    padding: '0.75rem 0.3rem',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    flex: 1,
                    userSelect: 'none'
                  }}>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.45rem', width: '100%' }}>
                      <div style={{ color: '#94a3b8' }} title="Expand column">
                        <ChevronRight size={15} />
                      </div>
                      <div style={{ color: config.color, opacity: 0.85 }}>
                        {renderStatusIcon(config.iconName, 14)}
                      </div>
                      <span style={{
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        backgroundColor: colTickets.length > 0 ? config.color : '#ffffff',
                        color: colTickets.length > 0 ? '#ffffff' : '#64748b',
                        border: colTickets.length > 0 ? 'none' : '1px solid #e2e8f0',
                        padding: '0.1rem 0.4rem',
                        borderRadius: '9999px'
                      }}>
                        {colTickets.length}
                      </span>
                    </div>

                    <div style={{
                      writingMode: 'vertical-rl',
                      transform: 'rotate(180deg)',
                      margin: '1.25rem auto 0 auto',
                      fontSize: '0.7rem',
                      fontWeight: 700,
                      letterSpacing: '0.05em',
                      color: '#64748b',
                      textTransform: 'uppercase',
                      whiteSpace: 'nowrap'
                    }}>
                      {config.label}
                    </div>

                    <Droppable droppableId={statusKey}>
                      {(provided, snapshot) => (
                        <div
                          ref={provided.innerRef}
                          {...provided.droppableProps}
                          style={{
                            flex: 1,
                            width: '100%',
                            minHeight: '80px',
                            marginTop: '0.5rem',
                            borderRadius: '6px',
                            backgroundColor: snapshot.isDraggingOver ? 'rgba(2, 132, 199, 0.14)' : 'transparent',
                            transition: 'background-color 0.15s ease'
                          }}
                        >
                          {provided.placeholder}
                        </div>
                      )}
                    </Droppable>
                  </div>
                ) : (
                  <>
                <div
                  style={{
                    padding: '0.65rem 0.8rem',
                    borderBottom: `2px solid ${config.color}`,
                    backgroundColor: 'transparent',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.4rem'
                  }}
                >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: config.color, fontWeight: 800, fontSize: '0.82rem', minWidth: 0 }}>
                      {renderStatusIcon(config.iconName, 14)}
                      <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{config.label}</span>
                    </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', flexShrink: 0 }}>
                        <span style={{
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          padding: '0.1rem 0.45rem',
                          borderRadius: '9999px',
                          backgroundColor: '#ffffff',
                      color: '#475569',
                          border: '1px solid #e2e8f0'
                        }}>
                          {colTickets.length}
                        </span>
                        <button
                          type="button"
                          onClick={() => toggleColumnCollapse(statusKey)}
                          title={`Collapse "${config.label}" column`}
                          aria-label={`Collapse ${config.label} column`}
                          style={{
                            background: 'transparent',
                            border: 'none',
                            color: '#94a3b8',
                            cursor: 'pointer',
                            padding: '2px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center'
                          }}
                        >
                          <ChevronLeft size={14} />
                        </button>
                      </div>
                    </div>

                    <Droppable droppableId={statusKey}>
                      {(provided, snapshot) => (
                        <div
                          ref={provided.innerRef}
                          {...provided.droppableProps}
                          style={{
                            padding: '0.6rem',
                            flex: 1,
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '0.55rem',
                            backgroundColor: snapshot.isDraggingOver ? '#e0f2fe' : 'transparent',
                            transition: 'background-color 0.15s ease'
                          }}
                        >
                          {colTickets.map((ticket, index) => (
                            <KanbanTicketCard
                              key={ticket.id}
                              ticket={ticket}
                              index={index}
                              isFleetManager={isFleetManager}
                              isMyTurn={getTicketWaitingFor(ticket) === currentUser?.role}
                              onSelect={onSelectTicket}
                              onDelete={handleDelete}
                            />
                          ))}
                          {provided.placeholder}
                        </div>
                      )}
                    </Droppable>
                  </>
                )}
              </div>
            );
          })}
                </div>
              </DragDropContext>
    </div>
        );
};
