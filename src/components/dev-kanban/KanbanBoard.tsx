import React, { useState, useMemo, useEffect } from 'react';
import { DragDropContext, Droppable, DropResult } from '@hello-pangea/dnd';
import { Ticket, TicketStatus, STATUS_CONFIG } from '../../types/ticket';
import { INITIAL_VESSELS } from '../../types/user';
import { ticketService } from '../../services/ticketService';
import { useAuth } from '../../context/AuthContext';
import { ChevronLeft } from 'lucide-react';
import { renderStatusIcon } from '../common/statusIcons';
import { useConfirm } from '../../context/ConfirmContext';
import { useToast } from '../../context/ToastContext';
import { getTicketWaitingFor } from '../../utils/ticketFlow';
import { uniqueCompanyNames } from '../../utils/companyUtils';
import { matchesKanbanBaseFilters } from './kanbanUtils';
import { KanbanFiltersBar, TurnFilter } from './KanbanFiltersBar';
import { KanbanCollapsedColumn } from './KanbanCollapsedColumn';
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

            if (collapsedColumns[statusKey]) {
              return (
                <KanbanCollapsedColumn
                  key={statusKey}
                  statusKey={statusKey}
                  ticketCount={colTickets.length}
                  onExpand={() => toggleColumnCollapse(statusKey)}
                />
              );
            }

            return (
              <div
                key={statusKey}
                style={{
                  backgroundColor: '#f8fafc',
                  borderRadius: '12px',
                  border: '1px solid #e2e8f0',
                  display: 'flex',
                  flexDirection: 'column',
                  minHeight: '420px',
                  minWidth: '260px',
                  flex: '1 1 260px'
                }}
              >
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
                  </div>
                  );
          })}
                </div>
              </DragDropContext>
    </div>
        );
};
