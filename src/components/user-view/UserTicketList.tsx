import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Ticket, STATUS_CONFIG } from '../../types/ticket';
import { getTicketWaitingFor } from '../../utils/ticketFlow';
import { normalizeCompanyName, uniqueCompanyNames } from '../../utils/companyUtils';
import { Video, Clock, Trash2, Paperclip, Sparkles, Inbox, ArrowRight, Play, FileText, Image as ImageIcon, MessageSquare, Building2, CheckCircle2, ChevronDown, ChevronRight, AlertCircle, Hourglass, HelpCircle, PackageCheck, Tag, List } from 'lucide-react';
import { ticketService } from '../../services/ticketService';
import { renderStatusIcon } from '../../utils/statusIcons';
import { useConfirm } from '../../context/ConfirmContext';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';

const TicketThumbnail: React.FC<{ ticket: Ticket }> = ({ ticket }) => {
  const [imgError, setImgError] = useState(false);

  // Get first valid image (persisted imageUrl or first image attachment)
  const rawImg = ticket.imageUrl || ticket.attachments?.find(a => a.type.startsWith('image/'))?.url;
  const hasValidImg = Boolean(rawImg && !imgError);

  if (hasValidImg && rawImg) {
    return (
      <div style={{
        width: '56px',
        height: '56px',
        borderRadius: '8px',
        overflow: 'hidden',
        flexShrink: 0,
        border: '1px solid var(--border)',
        backgroundColor: '#0f172a',
        position: 'relative',
        boxShadow: '0 2px 4px rgba(0,0,0,0.06)'
      }}>
        <img
          src={rawImg}
          alt={ticket.title}
          onError={() => setImgError(true)}
          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
        />
        {ticket.videoUrl && (
          <div style={{
            position: 'absolute',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.25)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}>
            <div style={{
              width: '18px',
              height: '18px',
              borderRadius: '50%',
              backgroundColor: 'rgba(255, 255, 255, 0.9)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#0284c7'
            }}>
              <Play size={9} style={{ marginLeft: '1px' }} />
            </div>
          </div>
        )}
      </div>
    );
  }

  // Video clip fallback
  if (ticket.videoUrl) {
    return (
      <div style={{
        width: '56px',
        height: '56px',
        borderRadius: '8px',
        overflow: 'hidden',
        flexShrink: 0,
        border: '1px solid #bae6fd',
        background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        color: 'white',
        gap: '2px',
        boxShadow: '0 2px 4px rgba(2, 132, 199, 0.15)'
      }}>
        <Video size={18} />
        <span style={{ fontSize: '0.6rem', fontWeight: 700, opacity: 0.95 }}>
          {ticket.clipDuration ? `${ticket.clipDuration.toFixed(0)}s` : 'CLIP'}
        </span>
      </div>
    );
  }

  // Attachments fallback
  if (ticket.attachments && ticket.attachments.length > 0) {
    return (
      <div style={{
        width: '56px',
        height: '56px',
        borderRadius: '8px',
        overflow: 'hidden',
        flexShrink: 0,
        border: '1px solid #e2e8f0',
        backgroundColor: '#f8fafc',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        color: '#64748b',
        gap: '2px'
      }}>
        <Paperclip size={16} color="#6366f1" />
        <span style={{ fontSize: '0.6rem', fontWeight: 600 }}>
          {ticket.attachments.length} doc{ticket.attachments.length > 1 ? 's' : ''}
        </span>
      </div>
    );
  }

  return null;
};

interface UserTicketListProps {
  tickets: Ticket[];
  onSelectTicket: (ticket: Ticket) => void;
}

type SubGroupCriteria = 'company' | 'status' | 'waiting_time' | 'none';

export const UserTicketList: React.FC<UserTicketListProps> = ({ tickets, onSelectTicket }) => {
  const { currentUser } = useAuth();
  const { confirm } = useConfirm();
  const { toast } = useToast();

  const [companyFilter, setCompanyFilter] = useState<string>('all');
  const [subGroupBy, setSubGroupBy] = useState<SubGroupCriteria>('company');
  const [showResolved, setShowResolved] = useState<boolean>(false);
  const hasUserChangedGroupRef = useRef(false);
  const hasAutoSelectedGroupRef = useRef(false);

  // Si al cargar hay tickets activos con más de una semana (>= 168h), seleccionar vista por tiempo por defecto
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

  // Todo colapsado por defecto: si un grupo no está en expandedGroups, está colapsado.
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
      setRequestedDeployGroups(prev => ({ ...prev, [group.key]: true }));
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
    setExpandedGroups(prev => ({
      ...prev,
      [groupKey]: !prev[groupKey]
    }));
  };

  const expandAll = (keys: string[]) => {
    const updated: Record<string, boolean> = { ...expandedGroups };
    keys.forEach(k => { updated[k] = true; });
    setExpandedGroups(updated);
  };

  const collapseAll = (keys: string[]) => {
    const updated: Record<string, boolean> = { ...expandedGroups };
    keys.forEach(k => { updated[k] = false; });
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
      } catch (err) {
        toast.error('No se pudo archivar el ticket', 'Error');
      }
    }
  };

  const formatDateTime = (dateStr: string) => {
    try {
      const d = new Date(dateStr);
      return `${d.toLocaleDateString([], { day: '2-digit', month: '2-digit' })} ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    } catch {
      return dateStr;
    }
  };

  // Helper para calcular tiempo esperando
  const getWaitingTimeHours = (ticket: Ticket): number => {
    const dateToCompare = ticket.updatedAt || ticket.createdAt;
    const diffMs = Date.now() - new Date(dateToCompare).getTime();
    return Math.max(0, diffMs / (1000 * 60 * 60));
  };

  const formatWaitingTime = (ticket: Ticket): string => {
    const hours = getWaitingTimeHours(ticket);
    if (hours < 1) return 'Hace <1h';
    if (hours < 24) return `Hace ${Math.floor(hours)}h`;
    const days = Math.floor(hours / 24);
    return `Hace ${days}d`;
  };

  // Extract unique companies from tickets
  const companies = useMemo(() => {
    return uniqueCompanyNames(tickets.map((ticket) => ticket.companyName));
  }, [tickets]);

  // Apply company filter
  const filteredTickets = useMemo(() => {
    if (companyFilter === 'all') return tickets;
    if (companyFilter === '__none__') {
      return tickets.filter(t => !t.companyName || !t.companyName.trim());
    }
    return tickets.filter(t => normalizeCompanyName(t.companyName) === normalizeCompanyName(companyFilter));
  }, [tickets, companyFilter]);

  // Separación central: Tienes la pelota (User) vs En cancha del Dev vs Resueltos
  const { ticketsWaitingUser, ticketsWaitingDev, ticketsResolved } = useMemo(() => {
    const waitingUser: Ticket[] = [];
    const waitingDev: Ticket[] = [];
    const resolved: Ticket[] = [];

    filteredTickets.forEach((t) => {
      const isClosedOrResolved = t.status === 'resuelto' || t.status === 'cerrado';
      if (isClosedOrResolved) {
        resolved.push(t);
        return;
      }

      if (getTicketWaitingFor(t) === 'user') {
        waitingUser.push(t);
      } else {
        waitingDev.push(t);
      }
    });

    return {
      ticketsWaitingUser: waitingUser,
      ticketsWaitingDev: waitingDev,
      ticketsResolved: resolved
    };
  }, [filteredTickets]);

  // Función genérica para subagrupar tickets dentro de cada panel
  const groupTicketsByCriteria = (ticketList: Ticket[], criteria: SubGroupCriteria, prefix: string) => {
    interface SubGroup {
      key: string;
      title: string;
      tickets: Ticket[];
      icon?: React.ReactNode;
      badgeColor?: string;
    }

    if (criteria === 'none') {
      return [{
        key: `${prefix}_all`,
        title: 'Todos los tickets',
        tickets: ticketList
      }];
    }

    if (criteria === 'company') {
      const map = new Map<string, { name: string; tickets: Ticket[] }>();
      ticketList.forEach(t => {
        const comp = t.companyName?.trim() || 'General';
        const key = normalizeCompanyName(comp);
        const group = map.get(key);
        if (group) {
          group.tickets.push(t);
        } else {
          map.set(key, { name: comp, tickets: [t] });
        }
      });

      return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name)).map(({ name, tickets }) => ({
        key: `${prefix}_comp_${normalizeCompanyName(name)}`,
        title: name,
        tickets,
        icon: <Building2 size={13} color="#475569" />,
        badgeColor: '#475569'
      }));
    }

    if (criteria === 'status') {
      const map: Record<string, Ticket[]> = {};
      ticketList.forEach(t => {
        const s = t.status || 'abierto';
        if (!map[s]) map[s] = [];
        map[s].push(t);
      });

      const order = ['validar_usuario', 'requiere_info', 'pendiente_despliegue', 'en_revision', 'abierto', 'backlog'];
      const presentOrder = order.filter(s => map[s] && map[s].length > 0)
        .concat(Object.keys(map).filter(s => !order.includes(s)));

      return presentOrder.map(s => {
        const conf = STATUS_CONFIG[s as keyof typeof STATUS_CONFIG] || STATUS_CONFIG.abierto;
        return {
          key: `${prefix}_status_${s}`,
          title: conf.label,
          tickets: map[s],
          icon: renderStatusIcon(s as any, 12),
          badgeColor: conf.color
        };
      });
    }

    if (criteria === 'waiting_time') {
      const overWeek: Ticket[] = []; // >= 168h (7+ días)
      const urgent: Ticket[] = [];   // 48h - 168h (2 - 7 días)
      const medium: Ticket[] = [];   // 24h - 48h
      const recent: Ticket[] = [];   // < 24h

      ticketList.forEach(t => {
        const hours = getWaitingTimeHours(t);
        if (hours >= 168) overWeek.push(t);
        else if (hours >= 48) urgent.push(t);
        else if (hours >= 24) medium.push(t);
        else recent.push(t);
      });

      const sortByWaitingDesc = (list: Ticket[]) =>
        [...list].sort((a, b) => getWaitingTimeHours(b) - getWaitingTimeHours(a));

      const groups: SubGroup[] = [];
      if (overWeek.length > 0) {
        groups.push({
          key: `${prefix}_over_week_time`,
          title: 'Más de una semana',
          tickets: sortByWaitingDesc(overWeek),
          icon: <Clock size={13} color="#b91c1c" />,
          badgeColor: '#b91c1c'
        });
      }
      if (urgent.length > 0) {
        groups.push({
          key: `${prefix}_urgent_time`,
          title: '2 a 7 días',
          tickets: sortByWaitingDesc(urgent),
          icon: <Clock size={13} color="#ea580c" />,
          badgeColor: '#ea580c'
        });
      }
      if (medium.length > 0) {
        groups.push({
          key: `${prefix}_medium_time`,
          title: '24 a 48 horas',
          tickets: sortByWaitingDesc(medium),
          icon: <Clock size={13} color="#d97706" />,
          badgeColor: '#d97706'
        });
      }
      if (recent.length > 0) {
        groups.push({
          key: `${prefix}_recent_time`,
          title: 'Últimas 24 horas',
          tickets: sortByWaitingDesc(recent),
          icon: <Clock size={13} color="#0284c7" />,
          badgeColor: '#0284c7'
        });
      }
      return groups;
    }

    return [];
  };

  const userSubGroups = useMemo(() => {
    return groupTicketsByCriteria(ticketsWaitingUser, subGroupBy, 'user');
  }, [ticketsWaitingUser, subGroupBy]);

  const devSubGroups = useMemo(() => {
    return groupTicketsByCriteria(ticketsWaitingDev, subGroupBy, 'dev');
  }, [ticketsWaitingDev, subGroupBy]);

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

  // Tarjeta de ticket limpia y sobria
  const renderCleanTicketCard = (ticket: Ticket) => {
    const isWaitingUserAction = getTicketWaitingFor(ticket) === 'user';
    const isClosedOrResolved = ticket.status === 'resuelto' || ticket.status === 'cerrado';

    return (
      <div
        key={ticket.id}
        onClick={() => onSelectTicket(ticket)}
        style={{
          padding: '0.75rem 0.85rem',
          backgroundColor: '#ffffff',
          borderRadius: '8px',
          border: '1px solid #e2e8f0',
          borderLeft: isWaitingUserAction && !isClosedOrResolved ? '4px solid #4f46e5' : '1px solid #e2e8f0',
          boxShadow: '0 1px 2px rgba(0,0,0,0.03)',
          cursor: 'pointer',
          transition: 'all 0.15s ease',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.45rem'
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.borderColor = isWaitingUserAction && !isClosedOrResolved ? '#4338ca' : '#cbd5e1';
          e.currentTarget.style.backgroundColor = '#fafafa';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.borderColor = '#e2e8f0';
          e.currentTarget.style.borderLeft = isWaitingUserAction && !isClosedOrResolved ? '4px solid #4f46e5' : '1px solid #e2e8f0';
          e.currentTarget.style.backgroundColor = '#ffffff';
        }}
      >
        {/* Header: Empresa destacada, ID sutil, fecha y papelera */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', minWidth: 0 }}>
            {/* Empresa con protagonismo */}
            <span style={{
              fontSize: '0.78rem',
              fontWeight: 800,
              color: '#0f172a',
              letterSpacing: '-0.01em',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px'
            }}>
              <Building2 size={13} color="#475569" />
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
                  whiteSpace: 'nowrap'
                }}
              >
                {ticket.subSection}
              </span>
            )}

            {/* Número de ticket sutil */}
            <span style={{
              fontSize: '0.72rem',
              color: '#94a3b8',
              fontFamily: 'monospace',
              fontWeight: 600
            }}>
              #{ticket.id}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <span style={{ fontSize: '0.7rem', color: '#94a3b8' }}>
              {formatDateTime(ticket.createdAt)}
            </span>
            <button
              type="button"
              onClick={(e) => handleDelete(e, ticket.id)}
              title="Archivar ticket"
              style={{
                background: 'none',
                border: 'none',
                color: '#cbd5e1',
                cursor: 'pointer',
                padding: '2px 4px',
                borderRadius: '4px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
              onMouseEnter={(e) => (e.currentTarget.style.color = '#ef4444')}
              onMouseLeave={(e) => (e.currentTarget.style.color = '#cbd5e1')}
            >
              <Trash2 size={13} />
            </button>
          </div>
        </div>

        {/* Cuerpo: Thumbnail y Título + Descripción limpia */}
        <div style={{ display: 'flex', gap: '0.7rem', alignItems: 'flex-start' }}>
          <TicketThumbnail ticket={ticket} />

          <div style={{ flex: 1, minWidth: 0 }}>
            <h4 style={{
              fontSize: '0.86rem',
              fontWeight: 700,
              color: '#0f172a',
              margin: '0 0 0.2rem 0',
              lineHeight: '1.3'
            }}>
              {ticket.title}
            </h4>
            <p style={{
              fontSize: '0.74rem',
              color: '#64748b',
              margin: 0,
              display: '-webkit-box',
              WebkitLineClamp: 2,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
              lineHeight: '1.35'
            }}>
              {ticket.transcription || ticket.rawInputText || ticket.description}
            </p>
          </div>
        </div>

        {/* Footer sobrio: Estado, prioridad solo si es alta/urgente, tiempo esperando y solo flecha */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          fontSize: '0.72rem',
          color: '#64748b',
          borderTop: '1px solid #f1f5f9',
          paddingTop: '0.35rem'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
            <span style={{
              fontSize: '0.7rem',
              fontWeight: 600,
              color: '#475569',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px'
            }}>
              {renderStatusIcon(ticket.status, 11)}
              {STATUS_CONFIG[ticket.status]?.label || ticket.status}
            </span>

            {/* Prioridad con puntito discreto para tickets urgentes */}
            {(ticket.isUserUrgent || ticket.priority === 'urgent') && (
              <span style={{
                fontSize: '0.65rem',
                fontWeight: 800,
                color: '#b91c1c',
                backgroundColor: '#fee2e2',
                padding: '0.08rem 0.35rem',
                borderRadius: '4px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px'
              }}>
                <span style={{ width: '5px', height: '5px', borderRadius: '50%', backgroundColor: '#dc2626', display: 'inline-block' }} />
                URGENTE
              </span>
            )}

            <span style={{ fontSize: '0.68rem', color: '#94a3b8' }}>
              • {formatWaitingTime(ticket)}
            </span>

            {ticket.status === 'requiere_info' && (
              <span style={{
                fontSize: '0.68rem',
                fontWeight: 700,
                color: '#c2410c',
                backgroundColor: '#ffedd5',
                padding: '0.1rem 0.45rem',
                borderRadius: '4px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '3px'
              }}>
                <HelpCircle size={10} color="#c2410c" /> {ticket.activeClarification?.questions ? `${ticket.activeClarification.questions.length} preguntas` : 'Requiere Info'}
              </span>
            )}

            {ticket.status === 'pendiente_despliegue' && (
              <span style={{
                fontSize: '0.68rem',
                fontWeight: 700,
                color: '#6d28d9',
                backgroundColor: '#f5f3ff',
                border: '1px solid #ddd6fe',
                padding: '0.1rem 0.45rem',
                borderRadius: '4px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px'
              }}>
                <PackageCheck size={11} color="#7c3aed" /> Listo en código · Próximo despliegue
              </span>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            {ticket.commentCount ? (
              <span style={{ color: '#64748b', display: 'flex', alignItems: 'center', gap: '2px', fontSize: '0.7rem' }}>
                <MessageSquare size={11} /> {ticket.commentCount}
              </span>
            ) : null}
            {ticket.videoUrl && (
              <span style={{ color: '#0284c7', display: 'flex', alignItems: 'center', gap: '2px', fontSize: '0.7rem' }}>
                <Video size={11} />
              </span>
            )}
            <div style={{
              color: '#64748b',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '2px'
            }}>
              <ArrowRight size={14} />
            </div>
          </div>
        </div>
      </div>
    );
  };

  // Renderizador de un grupo de tickets colapsable
  const renderSubGroup = (
    group: { key: string; title: string; tickets: Ticket[]; icon?: React.ReactNode; badgeColor?: string },
    options?: { showOldestWaiting?: boolean; showDeployReadyAction?: boolean }
  ) => {
    // Por defecto colapsado (si no está true en expandedGroups, está cerrado)
    const isExpanded = Boolean(expandedGroups[group.key]);

    // Indicador de antigüedad del ticket más viejo (solo si >= 2 días)
    let oldestDays = 0;
    let waitingStyle: { bg: string; color: string; border: string; accent: string } | null = null;
    if (options?.showOldestWaiting && group.tickets.length > 0) {
      const maxHours = Math.max(...group.tickets.map(getWaitingTimeHours));
      if (maxHours >= 48) {
        oldestDays = Math.floor(maxHours / 24);
        if (oldestDays >= 7) {
          waitingStyle = { bg: '#fee2e2', color: '#b91c1c', border: '#fecaca', accent: '#ef4444' };
        } else if (oldestDays >= 4) {
          waitingStyle = { bg: '#ffedd5', color: '#c2410c', border: '#fed7aa', accent: '#f97316' };
        } else {
          waitingStyle = { bg: '#fef3c7', color: '#b45309', border: '#fde68a', accent: '#f59e0b' };
        }
      }
    }

    // Check verde + acción "Pedir despliegue" cuando todos los tickets están en Ready to Deploy
    const allReadyToDeploy = Boolean(
      options?.showDeployReadyAction &&
      group.tickets.length > 0 &&
      group.tickets.every(t => t.status === 'pendiente_despliegue')
    );
    const isDeploying = deployingGroupKey === group.key;
    const isDeployRequested = Boolean(requestedDeployGroups[group.key]);

    return (
      <div
        key={group.key}
        style={{
          backgroundColor: '#ffffff',
          borderRadius: '8px',
          border: '1px solid #e2e8f0',
          borderLeft: waitingStyle
            ? `3px solid ${waitingStyle.accent}`
            : allReadyToDeploy
              ? '3px solid #22c55e'
              : '1px solid #e2e8f0',
          overflow: 'hidden'
        }}
      >
        {/* Cabecera del subgrupo (Colapsable) */}
        <div
          onClick={() => toggleGroupExpand(group.key)}
          style={{
            padding: '0.5rem 0.75rem',
            backgroundColor: isExpanded ? '#f8fafc' : '#ffffff',
            borderBottom: isExpanded ? '1px solid #e2e8f0' : 'none',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.5rem',
            cursor: 'pointer',
            userSelect: 'none',
            transition: 'background-color 0.15s ease'
          }}
          onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#f8fafc')}
          onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = isExpanded ? '#f8fafc' : '#ffffff')}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', minWidth: 0 }}>
            {isExpanded ? <ChevronDown size={14} color="#64748b" /> : <ChevronRight size={14} color="#64748b" />}
            {group.icon}
            <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#1e293b' }}>
              {group.title}
            </span>
            {allReadyToDeploy && (
              <span
                title="Todos los tickets de este grupo están en Ready to Deploy"
                style={{ display: 'inline-flex', alignItems: 'center', flexShrink: 0 }}
              >
                <CheckCircle2 size={14} color="#16a34a" />
              </span>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexShrink: 0 }}>
            {waitingStyle && (
              <span
                title={`El ticket más antiguo de este grupo lleva ${oldestDays} días esperando tu respuesta`}
                style={{
                  fontSize: '0.68rem',
                  fontWeight: 700,
                  backgroundColor: waitingStyle.bg,
                  color: waitingStyle.color,
                  border: `1px solid ${waitingStyle.border}`,
                  padding: '0.08rem 0.42rem',
                  borderRadius: '9999px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '3px'
                }}
              >
                <Clock size={10} />
                {oldestDays}d
              </span>
            )}

            {allReadyToDeploy && (
              <button
                type="button"
                onClick={(e) => handleRequestDeploy(e, group)}
                disabled={isDeploying || isDeployRequested}
                title={
                  isDeployRequested
                    ? 'Ya has solicitado el despliegue de este grupo'
                    : 'Todos los tickets están listos: enviar aviso al equipo para desplegar'
                }
                style={{
                  fontSize: '0.68rem',
                  fontWeight: 700,
                  backgroundColor: isDeployRequested ? '#f0fdf4' : '#dcfce7',
                  color: '#15803d',
                  border: '1px solid #86efac',
                  padding: '0.12rem 0.5rem',
                  borderRadius: '9999px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  cursor: isDeploying || isDeployRequested ? 'default' : 'pointer',
                  opacity: isDeploying ? 0.7 : 1
                }}
              >
                <PackageCheck size={11} />
                {isDeploying ? 'Enviando...' : isDeployRequested ? 'Despliegue pedido' : 'Pedir despliegue'}
              </button>
            )}

            <span style={{
              fontSize: '0.7rem',
              fontWeight: 800,
              backgroundColor: '#f1f5f9',
              color: '#475569',
              padding: '0.08rem 0.45rem',
              borderRadius: '9999px',
              border: '1px solid #e2e8f0'
            }}>
              {group.tickets.length}
            </span>
          </div>
        </div>

        {/* Tickets del subgrupo */}
        {isExpanded && (
          <div style={{ padding: '0.55rem', display: 'flex', flexDirection: 'column', gap: '0.45rem', backgroundColor: '#f8fafc' }}>
            {group.tickets.map(ticket => renderCleanTicketCard(ticket))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
      {/* Barra de Filtros Superior: Criterio de Agrupación + Filtro Empresa + Resueltos */}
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
        {/* Criterio de Agrupación interno */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
          <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b' }}>
            Agrupar por:
          </span>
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

        {/* Controles secundarios */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
          {companies.length > 1 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#64748b' }}>
                Empresa:
              </span>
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
                {companies.map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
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

      {/* Los dos paneles permanentes: 'Tienes la pelota' vs 'En cancha del equipo Dev' */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
        gap: '1rem',
        alignItems: 'start'
      }}>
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
          {/* Header del Panel */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingBottom: '0.45rem',
            borderBottom: '2px solid #e0e7ff'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <div style={{
                width: '24px',
                height: '24px',
                borderRadius: '6px',
                backgroundColor: '#4f46e5',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '0.8rem'
              }}>
                🎾
              </div>
              <div>
                <h3 style={{ fontSize: '0.9rem', fontWeight: 800, color: '#1e1b4b', margin: 0 }}>
                  Tienes la pelota
                </h3>
                <span style={{ fontSize: '0.68rem', color: '#6366f1', fontWeight: 600 }}>
                  El equipo espera tu respuesta o validación
                </span>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              {subGroupBy !== 'none' && userSubGroups.length > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    const keys = userSubGroups.map(g => g.key);
                    const allOpen = keys.every(k => expandedGroups[k]);
                    if (allOpen) collapseAll(keys);
                    else expandAll(keys);
                  }}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#6366f1',
                    fontSize: '0.68rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    padding: '2px 4px'
                  }}
                >
                  {userSubGroups.map(g => g.key).every(k => expandedGroups[k]) ? 'Colapsar todo' : 'Expandir todo'}
                </button>
              )}
              <span style={{
                fontSize: '0.75rem',
                fontWeight: 800,
                backgroundColor: ticketsWaitingUser.length > 0 ? '#4f46e5' : '#e2e8f0',
                color: ticketsWaitingUser.length > 0 ? '#ffffff' : '#64748b',
                padding: '0.12rem 0.5rem',
                borderRadius: '9999px'
              }}>
                {ticketsWaitingUser.length}
              </span>
            </div>
          </div>

          {/* Contenido: Subgrupos colapsados por defecto o lista directa */}
          {ticketsWaitingUser.length === 0 ? (
            <div style={{
              padding: '2rem 1rem',
              textAlign: 'center',
              backgroundColor: '#ffffff',
              borderRadius: '8px',
              border: '1px dashed #cbd5e1',
              color: '#94a3b8'
            }}>
              <CheckCircle2 size={24} style={{ color: '#22c55e', margin: '0 auto 0.4rem' }} />
              <p style={{ fontSize: '0.8rem', fontWeight: 700, color: '#475569', margin: '0 0 0.2rem' }}>
                ¡Estás al día!
              </p>
              <span style={{ fontSize: '0.72rem' }}>
                No tienes tickets pendientes de respuesta.
              </span>
            </div>
          ) : subGroupBy === 'none' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {ticketsWaitingUser.map(ticket => renderCleanTicketCard(ticket))}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
              {userSubGroups.map(group => renderSubGroup(group, { showOldestWaiting: true }))}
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
          {/* Header del Panel */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingBottom: '0.45rem',
            borderBottom: '2px solid #fef3c7'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <div style={{
                width: '24px',
                height: '24px',
                borderRadius: '6px',
                backgroundColor: '#d97706',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '0.8rem'
              }}>
                ⏳
              </div>
              <div>
                <h3 style={{ fontSize: '0.9rem', fontWeight: 800, color: '#78350f', margin: 0 }}>
                  En cancha del equipo Dev
                </h3>
                <span style={{ fontSize: '0.68rem', color: '#b45309', fontWeight: 600 }}>
                  En análisis, desarrollo o revisión técnica
                </span>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              {subGroupBy !== 'none' && devSubGroups.length > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    const keys = devSubGroups.map(g => g.key);
                    const allOpen = keys.every(k => expandedGroups[k]);
                    if (allOpen) collapseAll(keys);
                    else expandAll(keys);
                  }}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#b45309',
                    fontSize: '0.68rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    padding: '2px 4px'
                  }}
                >
                  {devSubGroups.map(g => g.key).every(k => expandedGroups[k]) ? 'Colapsar todo' : 'Expandir todo'}
                </button>
              )}
              <span style={{
                fontSize: '0.75rem',
                fontWeight: 800,
                backgroundColor: ticketsWaitingDev.length > 0 ? '#f59e0b' : '#e2e8f0',
                color: ticketsWaitingDev.length > 0 ? '#ffffff' : '#64748b',
                padding: '0.12rem 0.5rem',
                borderRadius: '9999px'
              }}>
                {ticketsWaitingDev.length}
              </span>
            </div>
          </div>

          {/* Contenido: Subgrupos colapsados por defecto o lista directa */}
          {ticketsWaitingDev.length === 0 ? (
            <div style={{
              padding: '2rem 1rem',
              textAlign: 'center',
              backgroundColor: '#ffffff',
              borderRadius: '8px',
              border: '1px dashed #cbd5e1',
              color: '#94a3b8'
            }}>
              <Inbox size={24} style={{ color: '#94a3b8', margin: '0 auto 0.4rem' }} />
              <p style={{ fontSize: '0.8rem', fontWeight: 700, color: '#475569', margin: '0 0 0.2rem' }}>
                Sin tickets en curso
              </p>
              <span style={{ fontSize: '0.72rem' }}>
                No hay tickets en espera de revisión del desarrollador.
              </span>
            </div>
          ) : subGroupBy === 'none' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {ticketsWaitingDev.map(ticket => renderCleanTicketCard(ticket))}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
              {devSubGroups.map(group => renderSubGroup(group, { showDeployReadyAction: true }))}
            </div>
          )}
        </div>
      </div>

      {/* Sección Colapsable de Tickets Resueltos / Cerrados */}
      {showResolved && ticketsResolved.length > 0 && (
        <div style={{
          marginTop: '0.25rem',
          backgroundColor: '#f8fafc',
          borderRadius: '10px',
          border: '1px solid #cbd5e1',
          overflow: 'hidden'
        }}>
          <div style={{
            padding: '0.6rem 0.85rem',
            backgroundColor: '#ffffff',
            borderBottom: '1px solid #e2e8f0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <CheckCircle2 size={15} color="#16a34a" />
              <h3 style={{ fontSize: '0.85rem', fontWeight: 800, color: '#166534', margin: 0 }}>
                Tickets Resueltos y Cerrados
              </h3>
            </div>
            <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#166534', backgroundColor: '#dcfce7', padding: '0.1rem 0.45rem', borderRadius: '12px' }}>
              {ticketsResolved.length}
            </span>
          </div>

          <div style={{ padding: '0.65rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {ticketsResolved.map(ticket => renderCleanTicketCard(ticket))}
          </div>
        </div>
      )}
    </div>
  );
};
