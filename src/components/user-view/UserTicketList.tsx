import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Ticket } from '../../types/ticket';
import { getTicketWaitingFor } from '../../utils/ticketFlow';
import { normalizeCompanyName, uniqueCompanyNames } from '../../utils/companyUtils';
import { Inbox, Building2, CheckCircle2, ChevronDown, ChevronRight, Hourglass, Tag, List } from 'lucide-react';
import { ticketService } from '../../services/ticketService';
import { useConfirm } from '../../context/ConfirmContext';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
import { groupTicketsByCriteria, SubGroupCriteria } from './userTicketGrouping';
import { UserTicketCard } from './UserTicketCard';
import { UserTicketSubGroupCard } from './UserTicketSubGroupCard';

interface UserTicketListProps {
  tickets: Ticket[];
  onSelectTicket: (ticket: Ticket) => void;
}

export const UserTicketList: React.FC<UserTicketListProps> = ({ tickets, onSelectTicket }) => {
  const { currentUser } = useAuth();
  const { confirm } = useConfirm();
  const { toast } = useToast();

  const [companyFilter, setCompanyFilter] = useState<string>('all');
  const [subGroupBy, setSubGroupBy] = useState<SubGroupCriteria>('company');
  const [showResolved, setShowResolved] = useState<boolean>(false);
  const hasUserChangedGroupRef = useRef(false);
  const hasAutoSelectedGroupRef = useRef(false);

  useEffect(() => {
    if (hasUserChangedGroupRef.current || hasAutoSelectedGroupRef.current) return;
    if (tickets.length === 0) return;

    hasAutoSelectedGroupRef.current = true;
    const hasOverWeek = tickets.some((t) => {
      if (t.status === 'resuelto' || t.status === 'cerrado') return false;
      const dateToCompare = t.updatedAt || t.createdAt;
      const diffHours = (Date.now() - new Date(dateToCompare).getTime()) / (1000 * 60 * 60);
      return diffHours >= 168;
    });

    if (hasOverWeek) {
      setSubGroupBy('waiting_time');
    }
  }, [tickets]);

  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});
  const [deployingGroupKey, setDeployingGroupKey] = useState<string | null>(null);
  const [requestedDeployGroups, setRequestedDeployGroups] = useState<Record<string, boolean>>({});

  const handleRequestDeploy = async (
    e: React.MouseEvent,
    group: { key: string; title: string; tickets: Ticket[] }
  ) => {
    e.stopPropagation();
    if (deployingGroupKey || requestedDeployGroups[group.key]) return;

    const count = group.tickets.length;
    const ok = await confirm({
      title: 'Pedir despliegue',
      message: (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <span>
            Todos los tickets de <strong>"{group.title}"</strong> ({count}) están listos para desplegar (<em>Ready to Deploy</em>). ¿Quieres enviar una solicitud de despliegue al equipo técnico?
          </span>
          <div style={{
            backgroundColor: '#fef3c7',
            border: '1px solid #f59e0b',
            borderRadius: '8px',
            padding: '0.65rem 0.8rem',
            color: '#92400e',
            fontSize: '0.84rem',
            lineHeight: 1.45
          }}>
            <strong>⚠️ Antes de confirmar:</strong> considera si vas a hacer más tickets en breve o no, por si prefieres esperar y agruparlos en un único despliegue.
          </div>
        </div>
      ),
      confirmText: 'Pedir despliegue',
      cancelText: 'Cancelar',
      type: 'info'
    });

    if (!ok) return;

    setDeployingGroupKey(group.key);
    try {
      const now = new Date().toISOString();
      await Promise.all(
        group.tickets.map((ticket, idx) =>
          ticketService.addComment({
            id: `comment_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 7)}`,
            ticketId: ticket.id,
            authorId: currentUser?.id || currentUser?.email || 'user',
            authorName: currentUser?.name || 'Usuario',
            authorEmail: currentUser?.email,
            authorRole: 'user',
            content: `🚀 **Solicitud de despliegue (${group.title}):** Todos los tickets de este grupo están en *Ready to Deploy*. ¿Podemos planificar el despliegue?`,
            createdAt: now
          })
        )
      );
      setRequestedDeployGroups((prev) => ({ ...prev, [group.key]: true }));
      toast.success(
        `Se ha enviado la solicitud de despliegue para ${count} ticket${count > 1 ? 's' : ''} de ${group.title}.`,
        'Despliegue solicitado'
      );
    } catch {
      toast.error('No se pudo enviar la solicitud de despliegue.', 'Error');
    } finally {
      setDeployingGroupKey(null);
    }
  };

  const toggleGroupExpand = (groupKey: string) => {
    setExpandedGroups((prev) => ({ ...prev, [groupKey]: !prev[groupKey] }));
  };

  const expandAll = (keys: string[]) => {
    const updated: Record<string, boolean> = { ...expandedGroups };
    keys.forEach((k) => { updated[k] = true; });
    setExpandedGroups(updated);
  };

  const collapseAll = (keys: string[]) => {
    const updated: Record<string, boolean> = { ...expandedGroups };
    keys.forEach((k) => { updated[k] = false; });
    setExpandedGroups(updated);
  };

  const handleDelete = async (e: React.MouseEvent, ticketId: string) => {
    e.stopPropagation();
    const ok = await confirm({
      title: 'Archivar Ticket',
      message: `¿Estás seguro de que deseas archivar el ticket #${ticketId}? Se moverá a la papelera segura.`,
      confirmText: 'Archivar Ticket',
      cancelText: 'Cancelar',
      type: 'warning'
    });
    if (ok) {
      try {
        await ticketService.archiveTicket(ticketId, {
          name: currentUser?.name || 'Usuario',
          email: currentUser?.email || ''
        });
        toast.success(`Ticket #${ticketId} archivado en la papelera`, 'Ticket Archivado');
      } catch {
        toast.error('No se pudo archivar el ticket', 'Error');
      }
    }
  };

  const companies = useMemo(() => uniqueCompanyNames(tickets.map((ticket) => ticket.companyName)), [tickets]);

  const filteredTickets = useMemo(() => {
    if (companyFilter === 'all') return tickets;
    if (companyFilter === '__none__') {
      return tickets.filter((t) => !t.companyName || !t.companyName.trim());
    }
    return tickets.filter((t) => normalizeCompanyName(t.companyName) === normalizeCompanyName(companyFilter));
  }, [tickets, companyFilter]);

  const { ticketsWaitingUser, ticketsWaitingDev, ticketsResolved } = useMemo(() => {
    const waitingUser: Ticket[] = [];
    const waitingDev: Ticket[] = [];
    const resolved: Ticket[] = [];

    filteredTickets.forEach((t) => {
      if (t.status === 'resuelto' || t.status === 'cerrado') {
        resolved.push(t);
        return;
      }
      if (getTicketWaitingFor(t) === 'user') waitingUser.push(t);
      else waitingDev.push(t);
    });

    return { ticketsWaitingUser: waitingUser, ticketsWaitingDev: waitingDev, ticketsResolved: resolved };
  }, [filteredTickets]);

  const userSubGroups = useMemo(() => groupTicketsByCriteria(ticketsWaitingUser, subGroupBy, 'user'), [ticketsWaitingUser, subGroupBy]);
  const devSubGroups = useMemo(() => groupTicketsByCriteria(ticketsWaitingDev, subGroupBy, 'dev'), [ticketsWaitingDev, subGroupBy]);

  if (tickets.length === 0) {
    return (
      <div style={{ textAlign: 'center', padding: '3rem 1rem', color: 'var(--text-muted)' }}>
        <div style={{ display: 'inline-flex', padding: '1rem', borderRadius: '50%', backgroundColor: '#f1f5f9', color: '#64748b', marginBottom: '0.75rem' }}>
          <Inbox size={32} />
        </div>
        <h4 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '0.25rem' }}>
          No tienes tickets registrados aún
        </h4>
        <p style={{ fontSize: '0.8rem' }}>
          Usa el formulario a la izquierda para grabar un clip de pantalla o adjuntar capturas.
        </p>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
      {/* Barra de Filtros Superior */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '0.65rem',
        padding: '0.5rem 0.75rem',
        backgroundColor: '#ffffff',
        borderRadius: '8px',
        border: '1px solid #e2e8f0'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
          <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b' }}>Agrupar por:</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }} role="group" aria-label="Agrupar por">
            {(
              [
                { value: 'company', label: 'Agrupar por empresa', icon: <Building2 size={15} /> },
                { value: 'status', label: 'Agrupar por estado del ticket', icon: <Tag size={15} /> },
                { value: 'waiting_time', label: 'Agrupar por tiempo esperando (inactividad)', icon: <Hourglass size={15} /> },
                { value: 'none', label: 'Sin agrupar (lista directa)', icon: <List size={15} /> }
              ] as const
            ).map((opt) => {
              const isActive = subGroupBy === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    hasUserChangedGroupRef.current = true;
                    setSubGroupBy(opt.value);
                  }}
                  title={opt.label}
                  aria-label={opt.label}
                  aria-pressed={isActive}
                  style={{
                    width: '30px',
                    height: '30px',
                    borderRadius: '8px',
                    border: isActive ? '1px solid #7dd3fc' : '1px solid #e2e8f0',
                    backgroundColor: isActive ? '#f0f9ff' : '#ffffff',
                    color: isActive ? '#0284c7' : '#475569',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    padding: 0,
                    transition: 'all 0.15s ease'
                  }}
                >
                  {opt.icon}
                </button>
              );
            })}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
          {companies.length > 1 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#64748b' }}>Empresa:</span>
              <select
                value={companyFilter}
                onChange={(e) => setCompanyFilter(e.target.value)}
                style={{
                  padding: '0.25rem 0.5rem',
                  borderRadius: '6px',
                  border: companyFilter !== 'all' ? '1px solid #0f766e' : '1px solid #cbd5e1',
                  backgroundColor: companyFilter !== 'all' ? '#f0fdfa' : '#ffffff',
                  color: companyFilter !== 'all' ? '#0f766e' : '#334155',
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  outline: 'none'
                }}
              >
                <option value="all">Todas ({tickets.length})</option>
                {companies.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
          )}

          {ticketsResolved.length > 0 && (
            <button
              type="button"
              onClick={() => setShowResolved(!showResolved)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.3rem',
                padding: '0.25rem 0.55rem',
                borderRadius: '6px',
                border: '1px solid #e2e8f0',
                backgroundColor: showResolved ? '#f1f5f9' : '#ffffff',
                color: '#475569',
                fontSize: '0.73rem',
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              <CheckCircle2 size={12} color={showResolved ? '#16a34a' : '#94a3b8'} />
              <span>Resueltos ({ticketsResolved.length})</span>
              {showResolved ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
            </button>
          )}
        </div>
      </div>

      {/* Dos paneles permanentes */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1rem', alignItems: 'start' }}>
        {/* Panel 1: Tienes la pelota */}
        <div style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '0.65rem',
          backgroundColor: '#f8fafc',
          padding: '0.85rem',
          borderRadius: '12px',
          border: ticketsWaitingUser.length > 0 ? '1.5px solid #c7d2fe' : '1px solid #e2e8f0'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: '0.45rem', borderBottom: '2px solid #e0e7ff' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <div style={{ width: '24px', height: '24px', borderRadius: '6px', backgroundColor: '#4f46e5', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.8rem' }}>
                🎾
              </div>
              <div>
                <h3 style={{ fontSize: '0.9rem', fontWeight: 800, color: '#1e1b4b', margin: 0 }}>Tienes la pelota</h3>
                <span style={{ fontSize: '0.68rem', color: '#6366f1', fontWeight: 600 }}>El equipo espera tu respuesta o validación</span>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              {subGroupBy !== 'none' && userSubGroups.length > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    const keys = userSubGroups.map((g) => g.key);
                    if (keys.every((k) => expandedGroups[k])) collapseAll(keys);
                    else expandAll(keys);
                  }}
                  style={{ background: 'none', border: 'none', color: '#6366f1', fontSize: '0.68rem', fontWeight: 700, cursor: 'pointer', padding: '2px 4px' }}
                >
                  {userSubGroups.map((g) => g.key).every((k) => expandedGroups[k]) ? 'Colapsar todo' : 'Expandir todo'}
                </button>
              )}
              <span style={{ fontSize: '0.75rem', fontWeight: 800, backgroundColor: ticketsWaitingUser.length > 0 ? '#4f46e5' : '#e2e8f0', color: ticketsWaitingUser.length > 0 ? '#ffffff' : '#64748b', padding: '0.12rem 0.5rem', borderRadius: '9999px' }}>
                {ticketsWaitingUser.length}
              </span>
            </div>
          </div>

          {ticketsWaitingUser.length === 0 ? (
            <div style={{ padding: '2rem 1rem', textAlign: 'center', backgroundColor: '#ffffff', borderRadius: '8px', border: '1px dashed #cbd5e1', color: '#94a3b8' }}>
              <CheckCircle2 size={24} style={{ color: '#22c55e', margin: '0 auto 0.4rem' }} />
              <p style={{ fontSize: '0.8rem', fontWeight: 700, color: '#475569', margin: '0 0 0.2rem' }}>¡Estás al día!</p>
              <span style={{ fontSize: '0.72rem' }}>No tienes tickets pendientes de respuesta.</span>
            </div>
          ) : subGroupBy === 'none' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {ticketsWaitingUser.map((ticket) => <UserTicketCard key={ticket.id} ticket={ticket} onSelect={onSelectTicket} onDelete={handleDelete} />)}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
              {userSubGroups.map((group) => (
                <UserTicketSubGroupCard
                  key={group.key}
                  group={group}
                  isExpanded={Boolean(expandedGroups[group.key])}
                  onToggleExpand={toggleGroupExpand}
                  onSelectTicket={onSelectTicket}
                  onDeleteTicket={handleDelete}
                  showOldestWaiting
                />
              ))}
            </div>
          )}
        </div>

        {/* Panel 2: En cancha del equipo Dev */}
        <div style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '0.65rem',
          backgroundColor: '#f8fafc',
          padding: '0.85rem',
          borderRadius: '12px',
          border: '1px solid #e2e8f0'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: '0.45rem', borderBottom: '2px solid #fef3c7' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <div style={{ width: '24px', height: '24px', borderRadius: '6px', backgroundColor: '#d97706', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.8rem' }}>
                ⏳
              </div>
              <div>
                <h3 style={{ fontSize: '0.9rem', fontWeight: 800, color: '#78350f', margin: 0 }}>En cancha del equipo Dev</h3>
                <span style={{ fontSize: '0.68rem', color: '#b45309', fontWeight: 600 }}>En análisis, desarrollo o revisión técnica</span>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              {subGroupBy !== 'none' && devSubGroups.length > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    const keys = devSubGroups.map((g) => g.key);
                    if (keys.every((k) => expandedGroups[k])) collapseAll(keys);
                    else expandAll(keys);
                  }}
                  style={{ background: 'none', border: 'none', color: '#b45309', fontSize: '0.68rem', fontWeight: 700, cursor: 'pointer', padding: '2px 4px' }}
                >
                  {devSubGroups.map((g) => g.key).every((k) => expandedGroups[k]) ? 'Colapsar todo' : 'Expandir todo'}
                </button>
              )}
              <span style={{ fontSize: '0.75rem', fontWeight: 800, backgroundColor: ticketsWaitingDev.length > 0 ? '#f59e0b' : '#e2e8f0', color: ticketsWaitingDev.length > 0 ? '#ffffff' : '#64748b', padding: '0.12rem 0.5rem', borderRadius: '9999px' }}>
                {ticketsWaitingDev.length}
              </span>
            </div>
          </div>

          {ticketsWaitingDev.length === 0 ? (
            <div style={{ padding: '2rem 1rem', textAlign: 'center', backgroundColor: '#ffffff', borderRadius: '8px', border: '1px dashed #cbd5e1', color: '#94a3b8' }}>
              <Inbox size={24} style={{ color: '#94a3b8', margin: '0 auto 0.4rem' }} />
              <p style={{ fontSize: '0.8rem', fontWeight: 700, color: '#475569', margin: '0 0 0.2rem' }}>Sin tickets en curso</p>
              <span style={{ fontSize: '0.72rem' }}>No hay tickets en espera de revisión del desarrollador.</span>
            </div>
          ) : subGroupBy === 'none' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {ticketsWaitingDev.map((ticket) => <UserTicketCard key={ticket.id} ticket={ticket} onSelect={onSelectTicket} onDelete={handleDelete} />)}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
              {devSubGroups.map((group) => (
                <UserTicketSubGroupCard
                  key={group.key}
                  group={group}
                  isExpanded={Boolean(expandedGroups[group.key])}
                  onToggleExpand={toggleGroupExpand}
                  onSelectTicket={onSelectTicket}
                  onDeleteTicket={handleDelete}
                  showDeployReadyAction
                  isDeploying={deployingGroupKey === group.key}
                  isDeployRequested={Boolean(requestedDeployGroups[group.key])}
                  onRequestDeploy={handleRequestDeploy}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Sección Colapsable de Tickets Resueltos / Cerrados */}
      {showResolved && ticketsResolved.length > 0 && (
        <div style={{ marginTop: '0.25rem', backgroundColor: '#f8fafc', borderRadius: '10px', border: '1px solid #cbd5e1', overflow: 'hidden' }}>
          <div style={{ padding: '0.6rem 0.85rem', backgroundColor: '#ffffff', borderBottom: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <CheckCircle2 size={15} color="#16a34a" />
              <h3 style={{ fontSize: '0.85rem', fontWeight: 800, color: '#166534', margin: 0 }}>Tickets Resueltos y Cerrados</h3>
            </div>
            <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#166534', backgroundColor: '#dcfce7', padding: '0.1rem 0.45rem', borderRadius: '12px' }}>
              {ticketsResolved.length}
            </span>
          </div>

          <div style={{ padding: '0.65rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {ticketsResolved.map((ticket) => <UserTicketCard key={ticket.id} ticket={ticket} onSelect={onSelectTicket} onDelete={handleDelete} />)}
          </div>
        </div>
      )}
    </div>
  );
};
