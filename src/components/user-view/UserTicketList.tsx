import React, { useState, useMemo } from 'react';
import { Ticket, STATUS_CONFIG } from '../../types/ticket';
import { Video, Clock, Trash2, Paperclip, Sparkles, Inbox, ArrowRight, Play, FileText, Image as ImageIcon, MessageSquare, Building2 } from 'lucide-react';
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
        width: '64px',
        height: '64px',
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
              width: '20px',
              height: '20px',
              borderRadius: '50%',
              backgroundColor: 'rgba(255, 255, 255, 0.9)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#0284c7'
            }}>
              <Play size={10} style={{ marginLeft: '1px' }} />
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
        width: '64px',
        height: '64px',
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
        <Video size={20} />
        <span style={{ fontSize: '0.65rem', fontWeight: 700, opacity: 0.95 }}>
          {ticket.clipDuration ? `${ticket.clipDuration.toFixed(0)}s` : 'CLIP'}
        </span>
      </div>
    );
  }

  // Attachments fallback
  if (ticket.attachments && ticket.attachments.length > 0) {
    return (
      <div style={{
        width: '64px',
        height: '64px',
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
        <Paperclip size={18} color="#6366f1" />
        <span style={{ fontSize: '0.65rem', fontWeight: 600 }}>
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

export const UserTicketList: React.FC<UserTicketListProps> = ({ tickets, onSelectTicket }) => {
  const { currentUser } = useAuth();
  const { confirm } = useConfirm();
  const { toast } = useToast();
  const [companyFilter, setCompanyFilter] = useState<string>('all');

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
      return `${d.toLocaleDateString()} ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    } catch {
      return dateStr;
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

  const filteredTickets = useMemo(() => {
    if (companyFilter === 'all') return tickets;
    if (companyFilter === '__none__') {
      return tickets.filter(t => !t.companyName || !t.companyName.trim());
    }
    return tickets.filter(t => (t.companyName || '').trim() === companyFilter);
  }, [tickets, companyFilter]);

  if (tickets.length === 0) {
    return (
      <div style={{ textAlign: 'center', padding: '3rem 1rem', color: 'var(--text-muted)' }}>
        <div style={{ display: 'inline-flex', padding: '1rem', borderRadius: '50%', backgroundColor: '#f1f5f9', color: '#64748b', marginBottom: '0.75rem' }}>
          <Inbox size={32} />
        </div>
        <h4 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '0.25rem' }}>
          You have no tickets created yet
        </h4>
        <p style={{ fontSize: '0.8rem' }}>
          Use the form to record a screen clip or attach screenshots and notes.
        </p>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
      {/* Company filter bar (shown only if there are companies or multiple tickets) */}
      {(companies.length > 0 || tickets.length > 1) && (
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.5rem',
          padding: '0.5rem 0.75rem',
          backgroundColor: '#f8fafc',
          borderRadius: '8px',
          border: '1px solid #e2e8f0',
          marginBottom: '0.25rem'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-muted)' }}>
            <Building2 size={15} color="#0f766e" />
            <span>Filtrar por empresa:</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <select
              value={companyFilter}
              onChange={(e) => setCompanyFilter(e.target.value)}
              style={{
                padding: '0.3rem 0.6rem',
                borderRadius: '6px',
                border: companyFilter !== 'all' ? '1.5px solid #0f766e' : '1px solid #cbd5e1',
                backgroundColor: companyFilter !== 'all' ? '#f0fdfa' : '#ffffff',
                color: companyFilter !== 'all' ? '#0f766e' : '#334155',
                fontSize: '0.78rem',
                fontWeight: 700,
                cursor: 'pointer',
                outline: 'none'
              }}
            >
              <option value="all">Todas las empresas ({tickets.length})</option>
              {companies.map((comp) => {
                const count = tickets.filter(t => (t.companyName || '').trim() === comp).length;
                return (
                  <option key={comp} value={comp}>
                    {comp} ({count})
                  </option>
                );
              })}
              {tickets.some(t => !t.companyName || !t.companyName.trim()) && (
                <option value="__none__">
                  Sin empresa ({tickets.filter(t => !t.companyName || !t.companyName.trim()).length})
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
                  padding: '0 2px'
                }}
              >
                Limpiar
              </button>
            )}
          </div>
        </div>
      )}

      {filteredTickets.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '2rem 1rem', color: 'var(--text-muted)', backgroundColor: '#f8fafc', borderRadius: '8px' }}>
          <p style={{ fontSize: '0.85rem', margin: 0 }}>
            No hay tickets para la empresa seleccionada ({companyFilter}).
          </p>
        </div>
      ) : (
        filteredTickets.map((ticket) => {
        const conf = STATUS_CONFIG[ticket.status] || STATUS_CONFIG.abierto;

        return (
          <div
            key={ticket.id}
            onClick={() => onSelectTicket(ticket)}
            style={{
              padding: '1rem',
              backgroundColor: 'white',
              borderRadius: '8px',
              border: '1px solid var(--border)',
              boxShadow: 'var(--shadow)',
              cursor: 'pointer',
              transition: 'all 0.15s ease',
              position: 'relative'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem', flexWrap: 'wrap', gap: '0.4rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--primary)', backgroundColor: 'var(--primary-light)', padding: '0.15rem 0.4rem', borderRadius: '4px' }}>
                  #{ticket.id}
                </span>
                <span style={{
                  fontSize: '0.7rem',
                  fontWeight: 700,
                  color: conf.color,
                  backgroundColor: conf.bg,
                  border: `1px solid ${conf.border}`,
                  padding: '0.15rem 0.5rem',
                  borderRadius: '6px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px'
                }}>
                  {renderStatusIcon(ticket.status, 11)}
                  {conf.label}
                </span>

                {ticket.companyName && (
                  <span style={{
                    fontSize: '0.65rem',
                    fontWeight: 700,
                    color: '#0f766e',
                    backgroundColor: '#ccfbf1',
                    border: '1px solid #99f6e4',
                    padding: '0.1rem 0.4rem',
                    borderRadius: '4px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '2px'
                  }}>
                    🏢 {ticket.companyName}
                  </span>
                )}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <span style={{ fontSize: '0.75rem', color: '#64748b', display: 'flex', alignItems: 'center', gap: '3px' }}>
                  <Clock size={12} /> {formatDateTime(ticket.createdAt)}
                </span>
                <button
                  type="button"
                  onClick={(e) => handleDelete(e, ticket.id)}
                  title="Delete ticket"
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
                    transition: 'color 0.15s'
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.color = '#ef4444')}
                  onMouseLeave={(e) => (e.currentTarget.style.color = '#94a3b8')}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '0.85rem', alignItems: 'flex-start', marginBottom: '0.5rem' }}>
              <TicketThumbnail ticket={ticket} />

              <div style={{ flex: 1, minWidth: 0 }}>
                <h4 style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '0.35rem' }}>
                  {ticket.title}
                </h4>

                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: 0, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                  {ticket.transcription || ticket.rawInputText || ticket.description}
                </p>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.75rem', color: '#64748b', borderTop: '1px solid #f8fafc', paddingTop: '0.4rem', flexWrap: 'wrap', gap: '0.4rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span>Priority: <strong>{ticket.priority.toUpperCase()}</strong></span>
                {ticket.status !== 'resuelto' && ticket.status !== 'cerrado' && (
                  ticket.lastActorRole === 'dev' ? (
                    <span style={{
                      fontSize: '0.65rem',
                      fontWeight: 700,
                      backgroundColor: '#eef2ff',
                      color: '#4338ca',
                      border: '1px solid #c7d2fe',
                      padding: '0.1rem 0.4rem',
                      borderRadius: '4px'
                    }}>
                      💬 Nueva respuesta del equipo
                    </span>
                  ) : (
                    <span style={{
                      fontSize: '0.65rem',
                      fontWeight: 600,
                      backgroundColor: '#fef3c7',
                      color: '#92400e',
                      border: '1px solid #fde68a',
                      padding: '0.1rem 0.4rem',
                      borderRadius: '4px'
                    }}>
                      ⏳ En espera de revisión
                    </span>
                  )
                )}
              </div>
              
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                {ticket.commentCount ? (
                  <span style={{ color: '#6366f1', display: 'flex', alignItems: 'center', gap: '3px' }}>
                    <MessageSquare size={13} /> {ticket.commentCount}
                  </span>
                ) : null}
                {ticket.videoUrl && (
                  <span style={{ color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: '3px' }}>
                    <Video size={13} /> Clip ({ticket.clipDuration?.toFixed(1) || '10'}s)
                  </span>
                )}
                <span style={{ color: 'var(--primary)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '2px' }}>
                  View details <ArrowRight size={12} />
                </span>
              </div>
            </div>
          </div>
        );
      }))}
    </div>
  );
};
