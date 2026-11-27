import React, { useState, useMemo, useEffect } from 'react';
import { DragDropContext, Droppable, DropResult } from '@hello-pangea/dnd';
import { Ticket, TicketStatus, STATUS_CONFIG } from '../../types/ticket';
import { ticketService } from '../../services/ticketService';
import { useAuth } from '../../context/AuthContext';
import { ChevronLeft, EyeOff, Rocket } from 'lucide-react';
import { renderStatusIcon } from '../common/statusIcons';
import { useConfirm } from '../../context/ConfirmContext';
import { useToast } from '../../context/ToastContext';
import { normalizeCompanyName, uniqueCompanyNames } from '../../utils/companyUtils';
import { BatchDeployModal } from './BatchDeployModal';
import { isTicketWaitingDev, matchesKanbanBaseFilters } from './kanbanUtils';
import { KanbanFiltersBar } from './KanbanFiltersBar';
import { KanbanCollapsedColumn } from './KanbanCollapsedColumn';
import { KanbanTicketCard } from './KanbanTicketCard';

interface KanbanBoardProps {
  tickets: Ticket[];
  onSelectTicket: (ticket: Ticket) => void;
}

const ALL_COLUMNS: TicketStatus[] = [
  'abierto',
  'en_revision',
  'requiere_info',
  'pendiente_despliegue',
  'validar_usuario',
  'backlog',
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
  const [subSectionFilter, setSubSectionFilter] = useState<string>('all');
  const [configuredSubSections, setConfiguredSubSections] = useState<string[]>([]);
  const [showClosed, setShowClosed] = useState<boolean>(false);
  const [showBacklog, setShowBacklog] = useState<boolean>(false);
  const [collapseDeploy, setCollapseDeploy] = useState<boolean>(true);
  const [collapseResolved, setCollapseResolved] = useState<boolean>(true);
  const [isBatchDeployOpen, setIsBatchDeployOpen] = useState<boolean>(false);
  const [silentDragNotify, setSilentDragNotify] = useState<boolean>(false);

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
      } catch {
        toast.error('No se pudo archivar el ticket', 'Error');
      }
    }
  };

  const handleDragEnd = async (result: DropResult) => {
    const { destination, source, draggableId } = result;
    if (!destination) return;
    if (destination.droppableId === source.droppableId && destination.index === source.index) return;

    const newStatus = destination.droppableId as TicketStatus;
    const ticket = tickets.find((t) => t.id === draggableId);

    if (ticket && ticket.status !== newStatus) {
      try {
        await ticketService.updateTicketStatus(
          ticket.id,
          newStatus,
          { id: currentUser.id, name: currentUser.name, email: currentUser.email, role: currentUser.role },
          { suppressEmail: silentDragNotify }
        );
      } catch (err: any) {
        console.error('Error actualizando estado en drag & drop:', err);
        toast.error(err?.message || 'No se pudo actualizar el estado del ticket', 'Error');
      }
    }
  };

  const companies = useMemo(() => uniqueCompanyNames(tickets.map((ticket) => ticket.companyName)), [tickets]);

  useEffect(() => {
    let active = true;
    if (companyFilter === 'all' || companyFilter === '__none__') {
      setConfiguredSubSections([]);
      return;
    }

    const loadCompanySubs = () => {
      ticketService.getSubSections(companyFilter)
        .then((subs) => { if (active) setConfiguredSubSections(subs); })
        .catch((err) => {
          console.warn('Error cargando subsecciones del proyecto:', err);
          if (active) {
            setConfiguredSubSections([]);
            toast.error('No se pudieron cargar los subtipos del proyecto', 'Error');
          }
        });
    };

    loadCompanySubs();

    const handleSubSectionsUpdated = (e: Event) => {
      const customEvent = e as CustomEvent<{ projectName?: string }>;
      if (!customEvent.detail?.projectName || normalizeCompanyName(customEvent.detail.projectName) === normalizeCompanyName(companyFilter)) {
        loadCompanySubs();
      }
    };

    window.addEventListener('ticketator_subsections_updated', handleSubSectionsUpdated);
    return () => {
      active = false;
      window.removeEventListener('ticketator_subsections_updated', handleSubSectionsUpdated);
    };
  }, [companyFilter]);

  const availableSubSections = useMemo(() => {
    const listFromTickets = tickets
      .filter((t) => {
        if (companyFilter === 'all') return true;
        if (companyFilter === '__none__') return !t.companyName || !t.companyName.trim();
        return normalizeCompanyName(t.companyName) === normalizeCompanyName(companyFilter);
      })
      .map((t) => t.subSection)
      .filter((s): s is string => Boolean(s && s.trim()));

    return uniqueCompanyNames([...configuredSubSections, ...listFromTickets]);
  }, [tickets, companyFilter, configuredSubSections]);

  const topWaitingCompanies = useMemo(() => {
    const countsByCompany = new Map<string, { name: string; count: number }>();
    tickets.forEach((t) => {
      if (isTicketWaitingDev(t) && t.companyName && t.companyName.trim()) {
        const comp = t.companyName.trim();
        const key = normalizeCompanyName(comp);
        const existing = countsByCompany.get(key);
        if (existing) existing.count += 1;
        else countsByCompany.set(key, { name: comp, count: 1 });
      }
    });

    return Array.from(countsByCompany.values()).sort((a, b) => b.count - a.count).slice(0, 4);
  }, [tickets]);

  const baseFilteredForCounts = useMemo(
    () => tickets.filter((t) => matchesKanbanBaseFilters(t, searchTerm, companyFilter, subSectionFilter, false)),
    [tickets, searchTerm, companyFilter, subSectionFilter]
  );

  const filteredTickets = useMemo(
    () =>
      tickets.filter((t) => {
        if (!matchesKanbanBaseFilters(t, searchTerm, companyFilter, subSectionFilter, true)) return false;
        if (activityFilter === 'waiting_dev') return isTicketWaitingDev(t);
        if (activityFilter === 'waiting_user') return !isTicketWaitingDev(t) && t.status !== 'resuelto' && t.status !== 'cerrado';
        return true;
      }),
    [tickets, searchTerm, companyFilter, subSectionFilter, activityFilter]
  );

  const waitingDevCount = useMemo(() => baseFilteredForCounts.filter(isTicketWaitingDev).length, [baseFilteredForCounts]);
  const waitingUserCount = useMemo(
    () => baseFilteredForCounts.filter((t) => !isTicketWaitingDev(t) && t.status !== 'resuelto' && t.status !== 'cerrado').length,
    [baseFilteredForCounts]
  );
  const totalFilteredCount = baseFilteredForCounts.length;

  const closedTicketsCount = filteredTickets.filter((t) => t.status === 'cerrado').length;
  const deployTicketsCount = filteredTickets.filter((t) => t.status === 'pendiente_despliegue').length;
  const backlogTicketsCount = filteredTickets.filter((t) => t.status === 'backlog').length;
  const resolvedTicketsCount = filteredTickets.filter((t) => t.status === 'resuelto').length;

  const readyTickets = useMemo(() => filteredTickets.filter((t) => t.status === 'pendiente_despliegue'), [filteredTickets]);

  const handleBatchDeploy = async (selectedTickets: Ticket[], releaseNotes: string, deployVersion?: string) => {
    const actor = {
      id: currentUser?.id || 'dev_1',
      name: currentUser?.name || 'Tech Lead',
      email: currentUser?.email || 'brain@npr.cl',
      role: (currentUser?.role || 'dev') as 'dev'
    };

    try {
      await ticketService.batchDeployTickets(selectedTickets, releaseNotes, actor, deployVersion);
      toast.success(
        `Se desplegaron ${selectedTickets.length} tickets y se envió la notificación unificada al usuario.`,
        '¡Despliegue Exitoso!'
      );
    } catch (err: any) {
      console.error('Error batch deploy:', err);
      toast.error(err.message || 'No se pudo completar el despliegue agrupado.', 'Error en Despliegue');
      throw err;
    }
  };

  const activeColumns = useMemo(
    () =>
      ALL_COLUMNS.filter((col) => {
        if (col === 'cerrado' && !showClosed) return false;
        if (col === 'backlog' && !showBacklog) return false;
        return true;
      }),
    [showClosed, showBacklog]
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <KanbanFiltersBar
        tickets={tickets}
        companies={companies}
        availableSubSections={availableSubSections}
        topWaitingCompanies={topWaitingCompanies}
        companyFilter={companyFilter}
        setCompanyFilter={setCompanyFilter}
        subSectionFilter={subSectionFilter}
        setSubSectionFilter={setSubSectionFilter}
        searchTerm={searchTerm}
        setSearchTerm={setSearchTerm}
        isSearchFocused={isSearchFocused}
        setIsSearchFocused={setIsSearchFocused}
        activityFilter={activityFilter}
        setActivityFilter={setActivityFilter}
        totalFilteredCount={totalFilteredCount}
        waitingDevCount={waitingDevCount}
        waitingUserCount={waitingUserCount}
        deployTicketsCount={deployTicketsCount}
        backlogTicketsCount={backlogTicketsCount}
        resolvedTicketsCount={resolvedTicketsCount}
        closedTicketsCount={closedTicketsCount}
        collapseDeploy={collapseDeploy}
        setCollapseDeploy={setCollapseDeploy}
        showBacklog={showBacklog}
        setShowBacklog={setShowBacklog}
        collapseResolved={collapseResolved}
        setCollapseResolved={setCollapseResolved}
        showClosed={showClosed}
        setShowClosed={setShowClosed}
        isDev={isDev}
        silentDragNotify={silentDragNotify}
        onToggleSilentDrag={() => {
          const nextState = !silentDragNotify;
          setSilentDragNotify(nextState);
          toast.info(
            nextState
              ? 'Modo silencioso activado: los cambios de columna por arrastre no enviarán email'
              : 'Modo silencioso desactivado: los cambios de columna por arrastre enviarán email'
          );
        }}
        onOpenBatchDeploy={() => setIsBatchDeployOpen(true)}
      />

      <DragDropContext onDragEnd={handleDragEnd}>
        <div style={{
          display: 'grid',
          gridTemplateColumns: activeColumns.map((col) => {
            if (col === 'pendiente_despliegue' && collapseDeploy) return '52px';
            if (col === 'resuelto' && collapseResolved) return '52px';
            return 'minmax(250px, 1fr)';
          }).join(' '),
          gap: '0.85rem',
          overflowX: 'auto',
          paddingBottom: '1rem',
          minHeight: '600px',
          transition: 'grid-template-columns 0.25s ease'
        }}>
          {activeColumns.map((statusKey) => {
            const colConf = STATUS_CONFIG[statusKey];
            const colTickets = filteredTickets.filter((t) => t.status === statusKey);
            const isDeployCol = statusKey === 'pendiente_despliegue';
            const isResolvedCol = statusKey === 'resuelto';
            const isBacklogCol = statusKey === 'backlog';
            const isClosedCol = statusKey === 'cerrado';
            const isCollapsed = (isDeployCol && collapseDeploy) || (isResolvedCol && collapseResolved);

            if (isCollapsed) {
              return (
                <KanbanCollapsedColumn
                  key={statusKey}
                  statusKey={statusKey}
                  ticketCount={colTickets.length}
                  isResolvedCol={isResolvedCol}
                  onExpand={() => (isResolvedCol ? setCollapseResolved(false) : setCollapseDeploy(false))}
                />
              );
            }

            return (
              <div key={statusKey} style={{ backgroundColor: '#f1f5f9', borderRadius: '12px', padding: '0.75rem', display: 'flex', flexDirection: 'column', minWidth: '240px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem', paddingBottom: '0.5rem', borderBottom: `2px solid ${colConf.color}` }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 700, fontSize: '0.85rem', color: colConf.color }}>
                    {renderStatusIcon(statusKey, 14)}
                    <span>{colConf.label}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <span style={{ fontSize: '0.75rem', fontWeight: 800, backgroundColor: 'white', color: '#475569', padding: '0.15rem 0.5rem', borderRadius: '10px' }}>
                      {colTickets.length}
                    </span>
                    {isDeployCol && colTickets.length > 0 && isDev && (
                      <button
                        type="button"
                        onClick={() => setIsBatchDeployOpen(true)}
                        title="Desplegar estos tickets a los usuarios con un correo unificado"
                        style={{ background: '#7c3aed', border: 'none', padding: '2px 8px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px', color: '#ffffff', borderRadius: '6px', fontSize: '0.72rem', fontWeight: 700 }}
                      >
                        <Rocket size={12} />
                        <span>Deploy</span>
                      </button>
                    )}
                    {isDeployCol && (
                      <button type="button" onClick={() => setCollapseDeploy(true)} title="Colapsar esta columna horizontalmente para ganar espacio" style={{ background: 'none', border: 'none', padding: '2px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#7c3aed', borderRadius: '4px' }}>
                        <ChevronLeft size={16} />
                      </button>
                    )}
                    {isResolvedCol && (
                      <button type="button" onClick={() => setCollapseResolved(true)} title="Colapsar esta columna horizontalmente para ganar espacio" style={{ background: 'none', border: 'none', padding: '2px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#059669', borderRadius: '4px' }}>
                        <ChevronLeft size={16} />
                      </button>
                    )}
                    {isBacklogCol && (
                      <button type="button" onClick={() => setShowBacklog(false)} title="Ocultar columna Backlog del tablero" style={{ background: 'none', border: 'none', padding: '2px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b', borderRadius: '4px' }}>
                        <EyeOff size={16} />
                      </button>
                    )}
                    {isClosedCol && (
                      <button type="button" onClick={() => setShowClosed(false)} title="Ocultar columna Cerrados del tablero" style={{ background: 'none', border: 'none', padding: '2px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b', borderRadius: '4px' }}>
                        <EyeOff size={16} />
                      </button>
                    )}
                  </div>
                </div>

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
                        <KanbanTicketCard
                          key={ticket.id}
                          ticket={ticket}
                          index={index}
                          isDev={isDev}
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

      <BatchDeployModal
        isOpen={isBatchDeployOpen}
        onClose={() => setIsBatchDeployOpen(false)}
        readyTickets={readyTickets}
        onConfirmDeploy={handleBatchDeploy}
        initialCompany={companyFilter}
      />
    </div>
  );
};
