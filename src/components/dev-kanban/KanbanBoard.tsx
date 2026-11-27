import React, { useState, useMemo, useEffect } from 'react';
import { DragDropContext, Droppable, Draggable, DropResult } from '@hello-pangea/dnd';
import { Ticket, TicketStatus, STATUS_CONFIG } from '../../types/ticket';
import { ticketService } from '../../services/ticketService';
import { getTicketWaitingFor } from '../../utils/ticketFlow';
import { emailService } from '../../services/emailService';
import { useAuth } from '../../context/AuthContext';
import { Clock, MessageSquare, Play, Pause, Video, User, Trash2, BellRing, Check, Filter, Building2, Eye, EyeOff, Timer, Search, X, ChevronLeft, ChevronRight, PackageCheck, Rocket, BellOff, CheckSquare } from 'lucide-react';
import { renderStatusIcon } from '../../utils/statusIcons';
import { useConfirm } from '../../context/ConfirmContext';
import { useToast } from '../../context/ToastContext';
import { calculateTicketSla } from '../../utils/slaUtils';
import { normalizeCompanyName, uniqueCompanyNames } from '../../utils/companyUtils';
import { BatchDeployModal } from './BatchDeployModal';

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
      }, { suppressEmail: silentDragNotify });
      if (!silentDragNotify) {
        await emailService.notifyStatusChanged(ticket, ticket.status, newStatus, currentUser.name);
      }
    }
  };

  // Extract unique companies from tickets
  const companies = useMemo(() => {
    return uniqueCompanyNames(tickets.map((ticket) => ticket.companyName));
  }, [tickets]);

  // Fetch configured subsections for currently selected company
  useEffect(() => {
    let active = true;
    if (companyFilter === 'all' || companyFilter === '__none__') {
      setConfiguredSubSections([]);
      return;
    }

    const loadCompanySubs = () => {
      ticketService.getSubSections(companyFilter)
        .then((subs) => {
          if (active) setConfiguredSubSections(subs);
        })
        .catch(() => {
          if (active) setConfiguredSubSections([]);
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

  // Extract unique subsections (filtered by selected company if one is chosen)
  // Combines both configured subsections from company catalog AND subsections found in existing tickets
  const availableSubSections = useMemo(() => {
    const listFromTickets = tickets
      .filter(t => {
        if (companyFilter === 'all') return true;
        if (companyFilter === '__none__') return !t.companyName || !t.companyName.trim();
        return normalizeCompanyName(t.companyName) === normalizeCompanyName(companyFilter);
      })
      .map(t => t.subSection)
      .filter((s): s is string => !!(s && s.trim()));

    const combined = [...configuredSubSections, ...listFromTickets];
    return uniqueCompanyNames(combined);
  }, [tickets, companyFilter, configuredSubSections]);

  // Determina si el próximo paso del ticket corresponde al equipo dev.
  const isTicketWaitingDev = (t: Ticket): boolean => {
    if (t.status === 'resuelto' || t.status === 'cerrado' || t.status === 'backlog') return false;
    return getTicketWaitingFor(t) === 'dev';
  };


  // Top empresas que tienen tickets esperando respuesta del equipo dev (máx 4, ordenadas de mayor a menor)
  const topWaitingCompanies = useMemo(() => {
    const countsByCompany = new Map<string, { name: string; count: number }>();
    tickets.forEach(t => {
      if (isTicketWaitingDev(t) && t.companyName && t.companyName.trim()) {
        const comp = t.companyName.trim();
        const key = normalizeCompanyName(comp);
        const existing = countsByCompany.get(key);
        if (existing) {
          existing.count += 1;
        } else {
          countsByCompany.set(key, { name: comp, count: 1 });
        }
      }
    });

    return Array.from(countsByCompany.values())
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
        if (normalizeCompanyName(t.companyName) !== normalizeCompanyName(companyFilter)) return false;
      }
    }

    // 1b. SubSection filter
    if (subSectionFilter !== 'all') {
      if (subSectionFilter === '__none__') {
        if (t.subSection && t.subSection.trim()) return false;
      } else {
        if (normalizeCompanyName(t.subSection) !== normalizeCompanyName(subSectionFilter)) return false;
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
      } else if (normalizeCompanyName(t.companyName) !== normalizeCompanyName(companyFilter)) {
        return false;
      }
    }
    if (subSectionFilter !== 'all') {
      if (subSectionFilter === '__none__') {
        if (t.subSection && t.subSection.trim()) return false;
      } else if (normalizeCompanyName(t.subSection) !== normalizeCompanyName(subSectionFilter)) {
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
      } else if (normalizeCompanyName(t.companyName) !== normalizeCompanyName(companyFilter)) {
        return false;
      }
    }
    if (subSectionFilter !== 'all') {
      if (subSectionFilter === '__none__') {
        if (t.subSection && t.subSection.trim()) return false;
      } else if (normalizeCompanyName(t.subSection) !== normalizeCompanyName(subSectionFilter)) {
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
    if (companyFilter !== 'all') {
      if (companyFilter === '__none__') {
        if (t.companyName && t.companyName.trim()) return false;
      } else if (normalizeCompanyName(t.companyName) !== normalizeCompanyName(companyFilter)) {
        return false;
      }
    }
    if (subSectionFilter !== 'all') {
      if (subSectionFilter === '__none__') {
        if (t.subSection && t.subSection.trim()) return false;
      } else if (normalizeCompanyName(t.subSection) !== normalizeCompanyName(subSectionFilter)) {
        return false;
      }
    }
    return true;
  }).length;

  const closedTicketsCount = filteredTickets.filter(t => t.status === 'cerrado').length;
  const deployTicketsCount = filteredTickets.filter(t => t.status === 'pendiente_despliegue').length;
  const backlogTicketsCount = filteredTickets.filter(t => t.status === 'backlog').length;
  const resolvedTicketsCount = filteredTickets.filter(t => t.status === 'resuelto').length;

  // Tickets actualmente en Ready to Deploy (respetando filtros si aplica, o todos los de la columna)
  const readyTickets = useMemo(() => {
    return filteredTickets.filter(t => t.status === 'pendiente_despliegue');
  }, [filteredTickets]);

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
      toast.error(
        err.message || 'No se pudo completar el despliegue agrupado.',
        'Error en Despliegue'
      );
      throw err;
    }
  };

  const activeColumns = useMemo(() => {
    return ALL_COLUMNS.filter(col => {
      if (col === 'cerrado' && !showClosed) return false;
      if (col === 'backlog' && !showBacklog) return false;
      return true;
    });
  }, [showClosed, showBacklog]);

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
            onChange={(e) => {
              setCompanyFilter(e.target.value);
              setSubSectionFilter('all');
            }}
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
              const compCount = tickets.filter(t => normalizeCompanyName(t.companyName) === normalizeCompanyName(comp)).length;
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

          {/* SubSection Filter Selector (sólo visible si hay una empresa seleccionada y dicha empresa tiene subtipos) */}
          {companyFilter !== 'all' && availableSubSections.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <select
                value={subSectionFilter}
                onChange={(e) => setSubSectionFilter(e.target.value)}
                style={{
                  padding: '0.35rem 0.65rem',
                  borderRadius: '6px',
                  border: subSectionFilter !== 'all' ? '1.5px solid #0d9488' : '1px solid #cbd5e1',
                  backgroundColor: subSectionFilter !== 'all' ? '#ccfbf1' : '#ffffff',
                  color: subSectionFilter !== 'all' ? '#0f766e' : '#334155',
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  outline: 'none'
                }}
              >
                <option value="all">subs</option>
                {availableSubSections.map((sub) => {
                  const subCount = tickets.filter(t => {
                    if (companyFilter !== 'all') {
                      if (companyFilter === '__none__') {
                        if (t.companyName && t.companyName.trim()) return false;
                      } else if (normalizeCompanyName(t.companyName) !== normalizeCompanyName(companyFilter)) {
                        return false;
                      }
                    }
                    return normalizeCompanyName(t.subSection) === normalizeCompanyName(sub);
                  }).length;
                  return (
                    <option key={sub} value={sub}>
                      {sub} ({subCount})
                    </option>
                  );
                })}
              </select>
            </div>
          )}

          {(companyFilter !== 'all' || subSectionFilter !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setCompanyFilter('all');
                setSubSectionFilter('all');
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
              Limpiar filtros
            </button>
          )}

          {/* Quick buttons: Empresas con tickets esperando respuesta dev */}
          {topWaitingCompanies.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap', marginLeft: '0.25rem' }}>
              {topWaitingCompanies.map(({ name, count }) => {
                const isSelected = normalizeCompanyName(companyFilter) === normalizeCompanyName(name) && activityFilter === 'waiting_dev';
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
              title={`Mostrar todos los tickets (${totalFilteredCount})`}
              style={{
                padding: '0.35rem 0.65rem',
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
              All ({totalFilteredCount})
            </button>

            <button
              type="button"
              onClick={() => setActivityFilter('waiting_dev')}
              title="Tickets esperando acción del desarrollador (último actor: usuario)"
              style={{
                padding: '0.35rem 0.65rem',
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
              Waiting dev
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
              title="Tickets esperando validación o respuesta del usuario"
              style={{
                padding: '0.35rem 0.65rem',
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
              Waiting user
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

          {/* Toggle columna Pendiente Despliegue */}
          <button
            type="button"
            onClick={() => setCollapseDeploy(prev => !prev)}
            title={collapseDeploy ? `Expandir columna Ready to Deploy (${deployTicketsCount})` : `Colapsar columna Ready to Deploy (${deployTicketsCount})`}
            style={{
              padding: '0.35rem 0.55rem',
              borderRadius: '6px',
              border: !collapseDeploy ? '1px solid #7c3aed' : '1px dashed #cbd5e1',
              backgroundColor: !collapseDeploy ? '#f5f3ff' : '#ffffff',
              color: !collapseDeploy ? '#6d28d9' : '#64748b',
              fontSize: '0.8rem',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '5px',
              transition: 'all 0.15s ease'
            }}
          >
            <PackageCheck size={16} color={!collapseDeploy ? '#7c3aed' : '#64748b'} />
            <span style={{
              backgroundColor: !collapseDeploy ? '#ede9fe' : (deployTicketsCount > 0 ? '#f3e8ff' : '#f1f5f9'),
              color: deployTicketsCount > 0 ? '#7c3aed' : '#64748b',
              padding: '1px 6px',
              borderRadius: '10px',
              fontSize: '0.72rem',
              fontWeight: deployTicketsCount > 0 ? 800 : 600
            }}>
              {deployTicketsCount}
            </span>
          </button>

          {/* Toggle columna Backlog (mostrar / ocultar totalmente) */}
          <button
            type="button"
            onClick={() => setShowBacklog(prev => !prev)}
            title={showBacklog ? `Ocultar columna Backlog (${backlogTicketsCount})` : `Ver columna Backlog (${backlogTicketsCount})`}
            style={{
              padding: '0.35rem 0.55rem',
              borderRadius: '6px',
              border: showBacklog ? '1.5px solid #64748b' : '1px dashed #cbd5e1',
              backgroundColor: showBacklog ? '#f1f5f9' : '#ffffff',
              color: showBacklog ? '#1e293b' : '#64748b',
              fontSize: '0.8rem',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '5px',
              transition: 'all 0.15s ease'
            }}
          >
            {renderStatusIcon('backlog', 15)}
            <span style={{
              backgroundColor: showBacklog ? '#cbd5e1' : (backlogTicketsCount > 0 ? '#f1f5f9' : '#f8fafc'),
              color: backlogTicketsCount > 0 ? '#1e293b' : '#64748b',
              padding: '1px 6px',
              borderRadius: '10px',
              fontSize: '0.72rem',
              fontWeight: backlogTicketsCount > 0 ? 800 : 600
            }}>
              {backlogTicketsCount}
            </span>
          </button>

          {/* Toggle columna Resuelto */}
          <button
            type="button"
            onClick={() => setCollapseResolved(prev => !prev)}
            title={collapseResolved ? `Expandir columna Resolved (${resolvedTicketsCount})` : `Colapsar columna Resolved (${resolvedTicketsCount})`}
            style={{
              padding: '0.35rem 0.55rem',
              borderRadius: '6px',
              border: !collapseResolved ? '1px solid #059669' : '1px dashed #cbd5e1',
              backgroundColor: !collapseResolved ? '#ecfdf5' : '#ffffff',
              color: !collapseResolved ? '#047857' : '#64748b',
              fontSize: '0.8rem',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '5px',
              transition: 'all 0.15s ease'
            }}
          >
            {renderStatusIcon('resuelto', 15)}
            <span style={{
              backgroundColor: !collapseResolved ? '#d1fae5' : (resolvedTicketsCount > 0 ? '#ecfdf5' : '#f1f5f9'),
              color: resolvedTicketsCount > 0 ? '#059669' : '#64748b',
              padding: '1px 6px',
              borderRadius: '10px',
              fontSize: '0.72rem',
              fontWeight: resolvedTicketsCount > 0 ? 800 : 600
            }}>
              {resolvedTicketsCount}
            </span>
          </button>

          {/* Botón directo de Despliegue Masivo cuando hay tickets pendientes */}
          {deployTicketsCount > 0 && isDev && (
            <button
              type="button"
              onClick={() => setIsBatchDeployOpen(true)}
              title={`Desplegar Solución (${deployTicketsCount} tickets pendientes) a producción`}
              style={{
                padding: '0.35rem 0.6rem',
                borderRadius: '6px',
                border: 'none',
                background: 'linear-gradient(135deg, #7c3aed 0%, #6d28d9 100%)',
                color: '#ffffff',
                fontSize: '0.8rem',
                fontWeight: 800,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '5px',
                boxShadow: '0 2px 6px rgba(124, 58, 237, 0.35)',
                transition: 'all 0.15s ease'
              }}
            >
              <Rocket size={15} />
              <span style={{
                backgroundColor: 'rgba(255, 255, 255, 0.25)',
                color: '#ffffff',
                padding: '1px 6px',
                borderRadius: '10px',
                fontSize: '0.72rem',
                fontWeight: 800
              }}>
                {deployTicketsCount}
              </span>
            </button>
          )}

          {/* Toggle columna Cerrados */}
          <button
            type="button"
            onClick={() => setShowClosed(prev => !prev)}
            title={showClosed ? `Ocultar columna Cerrados (${closedTicketsCount})` : `Ver columna Cerrados (${closedTicketsCount})`}
            style={{
              padding: '0.35rem 0.55rem',
              borderRadius: '6px',
              border: showClosed ? '1px solid #64748b' : '1px dashed #cbd5e1',
              backgroundColor: showClosed ? '#f8fafc' : '#ffffff',
              color: showClosed ? '#334155' : '#64748b',
              fontSize: '0.8rem',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '5px',
              transition: 'all 0.15s ease'
            }}
          >
            {showClosed ? <EyeOff size={16} color="#64748b" /> : <Eye size={16} color="#64748b" />}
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

          {/* Toggle Modo Silencioso / No avisar al arrastrar */}
          {isDev && (
            <button
              type="button"
              onClick={() => {
                const nextState = !silentDragNotify;
                setSilentDragNotify(nextState);
                if (nextState) {
                  toast.info('Modo silencioso activado: los cambios de columna por arrastre no enviarán email');
                } else {
                  toast.info('Modo silencioso desactivado: los cambios de columna por arrastre enviarán email');
                }
              }}
              title={silentDragNotify ? 'Modo Silencioso ACTIVO: No se envían emails al arrastrar tickets (clic para desactivar)' : 'Modo Silencioso INACTIVO: Clic para no enviar emails al arrastrar tickets'}
              style={{
                padding: '0.35rem 0.55rem',
                borderRadius: '6px',
                border: silentDragNotify ? '1px solid #f59e0b' : '1px dashed #cbd5e1',
                backgroundColor: silentDragNotify ? '#fffbeb' : '#ffffff',
                color: silentDragNotify ? '#b45309' : '#64748b',
                fontSize: '0.8rem',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'all 0.15s ease'
              }}
            >
              <BellOff size={16} color={silentDragNotify ? '#d97706' : '#94a3b8'} />
            </button>
          )}
        </div>
      </div>

      {/* Kanban Drag & Drop Columns */}
      <DragDropContext onDragEnd={handleDragEnd}>
        <div style={{
          display: 'grid',
          gridTemplateColumns: activeColumns.map(col => {
            if (col === 'pendiente_despliegue' && collapseDeploy) {
              return '52px';
            }
            if (col === 'resuelto' && collapseResolved) {
              return '52px';
            }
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
            const colTickets = filteredTickets.filter(t => t.status === statusKey);
            const isDeployCol = statusKey === 'pendiente_despliegue';
            const isResolvedCol = statusKey === 'resuelto';
            const isBacklogCol = statusKey === 'backlog';
            const isClosedCol = statusKey === 'cerrado';
            const isCollapsed = (isDeployCol && collapseDeploy) || (isResolvedCol && collapseResolved);

            if (isCollapsed) {
              const colTitle = isResolvedCol ? 'Resolved' : 'Ready to Deploy';
              const colAccentColor = isResolvedCol ? '#059669' : '#7c3aed';
              const colBorderColor = isResolvedCol ? '#a7f3d0' : '#c084fc';
              const colBgColor = isResolvedCol ? '#ecfdf5' : '#faf5ff';
              const colShadow = isResolvedCol
                ? (colTickets.length > 0 ? '0 0 0 2px rgba(5, 150, 105, 0.2)' : 'none')
                : (colTickets.length > 0 ? '0 0 0 2px rgba(124, 58, 237, 0.2)' : 'none');
              const dragOverBg = isResolvedCol ? 'rgba(5, 150, 105, 0.15)' : 'rgba(124, 58, 237, 0.15)';

              return (
                <div
                  key={statusKey}
                  onClick={() => {
                    if (isResolvedCol) {
                      setCollapseResolved(false);
                    } else {
                      setCollapseDeploy(false);
                    }
                  }}
                  title={`Columna '${colTitle}' colapsada. Haz clic para expandir o arrastra un ticket aquí.`}
                  style={{
                    backgroundColor: colBgColor,
                    border: `1.5px dashed ${colBorderColor}`,
                    borderRadius: '12px',
                    padding: '0.75rem 0.35rem',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    cursor: 'pointer',
                    minWidth: '50px',
                    width: '50px',
                    userSelect: 'none',
                    transition: 'all 0.2s ease',
                    boxShadow: colShadow
                  }}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem', width: '100%' }}>
                    <div style={{ color: colAccentColor }} title="Expandir columna">
                      <ChevronRight size={18} />
                    </div>
                    {renderStatusIcon(statusKey, 16)}
                    <span style={{
                      fontSize: '0.75rem',
                      fontWeight: 800,
                      backgroundColor: colTickets.length > 0 ? colAccentColor : '#ffffff',
                      color: colTickets.length > 0 ? '#ffffff' : '#64748b',
                      padding: '0.15rem 0.45rem',
                      borderRadius: '10px',
                      boxShadow: '0 1px 2px rgba(0,0,0,0.06)'
                    }}>
                      {colTickets.length}
                    </span>
                  </div>

                  {/* Texto vertical */}
                  <div style={{
                    writingMode: 'vertical-rl',
                    transform: 'rotate(180deg)',
                    margin: '1.5rem auto 0 auto',
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    letterSpacing: '0.05em',
                    color: colAccentColor,
                    textTransform: 'uppercase',
                    whiteSpace: 'nowrap'
                  }}>
                    {colTitle}
                  </div>

                  {/* Droppable oculto / receptivo para permitir arrastrar tickets a la columna colapsada */}
                  <Droppable droppableId={statusKey}>
                    {(provided, snapshot) => (
                      <div
                        ref={provided.innerRef}
                        {...provided.droppableProps}
                        style={{
                          flex: 1,
                          width: '100%',
                          minHeight: '100px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          marginTop: '0.5rem',
                          borderRadius: '6px',
                          backgroundColor: snapshot.isDraggingOver ? dragOverBg : 'transparent',
                          transition: 'background-color 0.15s ease'
                        }}
                      >
                        {provided.placeholder}
                      </div>
                    )}
                  </Droppable>
                </div>
              );
            }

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
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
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
                    {isDeployCol && colTickets.length > 0 && isDev && (
                      <button
                        type="button"
                        onClick={() => setIsBatchDeployOpen(true)}
                        title="Desplegar estos tickets a los usuarios con un correo unificado"
                        style={{
                          background: '#7c3aed',
                          border: 'none',
                          padding: '2px 8px',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '4px',
                          color: '#ffffff',
                          borderRadius: '6px',
                          fontSize: '0.72rem',
                          fontWeight: 700
                        }}
                      >
                        <Rocket size={12} />
                        <span>Deploy</span>
                      </button>
                    )}
                    {isDeployCol && (
                      <button
                        type="button"
                        onClick={() => setCollapseDeploy(true)}
                        title="Colapsar esta columna horizontalmente para ganar espacio"
                        style={{
                          background: 'none',
                          border: 'none',
                          padding: '2px',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: '#7c3aed',
                          borderRadius: '4px'
                        }}
                      >
                        <ChevronLeft size={16} />
                      </button>
                    )}
                    {isResolvedCol && (
                      <button
                        type="button"
                        onClick={() => setCollapseResolved(true)}
                        title="Colapsar esta columna horizontalmente para ganar espacio"
                        style={{
                          background: 'none',
                          border: 'none',
                          padding: '2px',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: '#059669',
                          borderRadius: '4px'
                        }}
                      >
                        <ChevronLeft size={16} />
                      </button>
                    )}
                    {isBacklogCol && (
                      <button
                        type="button"
                        onClick={() => setShowBacklog(false)}
                        title="Ocultar columna Backlog del tablero"
                        style={{
                          background: 'none',
                          border: 'none',
                          padding: '2px',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: '#64748b',
                          borderRadius: '4px'
                        }}
                      >
                        <EyeOff size={16} />
                      </button>
                    )}
                    {isClosedCol && (
                      <button
                        type="button"
                        onClick={() => setShowClosed(false)}
                        title="Ocultar columna Cerrados del tablero"
                        style={{
                          background: 'none',
                          border: 'none',
                          padding: '2px',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: '#64748b',
                          borderRadius: '4px'
                        }}
                      >
                        <EyeOff size={16} />
                      </button>
                    )}
                  </div>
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
                        const isUrgent = ticket.isUserUrgent || ticket.priority === 'urgent';
                        const isUntouchedOpen =
                          ticket.status === 'abierto' &&
                          !ticket.takenAt &&
                          !ticket.assignedDevId &&
                          !ticket.commentCount &&
                          ticket.lastActorRole !== 'dev' &&
                          (!ticket.lastActivityType || ticket.lastActivityType === 'created');

                        // Borde izquierdo: Urgente (rojo) prima sobre Espera Dev (ámbar)
                        let borderLeftStyle = '1px solid #e2e8f0';
                        if (isUrgent && isNotClosed) {
                          borderLeftStyle = '4px solid #ef4444';
                        } else if (isWaitingDev && isNotClosed) {
                          borderLeftStyle = '4px solid #f59e0b';
                        }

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
                                  borderLeft: borderLeftStyle,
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
                                    {/* Puntito de urgente en kanban */}
                                    {isUrgent && (
                                      <span
                                        title="Ticket Urgente"
                                        style={{
                                          width: '8px',
                                          height: '8px',
                                          borderRadius: '50%',
                                          backgroundColor: '#dc2626',
                                          boxShadow: '0 0 0 2px #fee2e2',
                                          flexShrink: 0
                                        }}
                                      />
                                    )}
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

                                    {/* Subsección vinculada si existe */}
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

                                    {/* Prioridad: Indicador de Urgente cuando el usuario lo marca */}
                                    {isUrgent && (
                                      <span
                                        title="Urgente indicado por el usuario"
                                        style={{
                                          fontSize: '0.62rem',
                                          fontWeight: 800,
                                          padding: '0.08rem 0.35rem',
                                          borderRadius: '4px',
                                          textTransform: 'uppercase',
                                          backgroundColor: '#fee2e2',
                                          color: '#dc2626',
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          gap: '4px'
                                        }}
                                      >
                                        <span style={{ width: '5px', height: '5px', borderRadius: '50%', backgroundColor: '#dc2626', display: 'inline-block' }} />
                                        URGENTE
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
                                    {ticket.checklist && ticket.checklist.length > 0 && (
                                      <span
                                        title={`Checklist: ${ticket.checklist.filter(i => i.completed).length}/${ticket.checklist.length} tareas completadas`}
                                        style={{
                                          fontSize: '0.62rem',
                                          fontWeight: 700,
                                          color: ticket.checklist.filter(i => i.completed).length === ticket.checklist.length ? '#10b981' : '#6366f1',
                                          backgroundColor: ticket.checklist.filter(i => i.completed).length === ticket.checklist.length ? '#ecfdf5' : '#f5f3ff',
                                          padding: '0.05rem 0.3rem',
                                          borderRadius: '3px',
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          gap: '3px'
                                        }}
                                      >
                                        <CheckSquare size={10} />
                                        <span>{ticket.checklist.filter(i => i.completed).length}/{ticket.checklist.length}</span>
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

      {/* Modal para Despliegue Masivo y Notificación Unificada */}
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
