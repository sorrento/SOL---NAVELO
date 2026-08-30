import React from 'react';
import { Ticket, STATUS_CONFIG } from '../../types/ticket';
import { Video, Clock, Trash2, Paperclip, Sparkles, Inbox, ArrowRight } from 'lucide-react';
import { ticketService } from '../../services/ticketService';
import { renderStatusIcon } from '../../utils/statusIcons';

interface UserTicketListProps {
  tickets: Ticket[];
  onSelectTicket: (ticket: Ticket) => void;
}

export const UserTicketList: React.FC<UserTicketListProps> = ({ tickets, onSelectTicket }) => {
  const handleDelete = async (e: React.MouseEvent, ticketId: string) => {
    e.stopPropagation();
    if (window.confirm(`¿Estás seguro de que deseas eliminar el ticket #${ticketId}?`)) {
      await ticketService.deleteTicket(ticketId);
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

  if (tickets.length === 0) {
    return (
      <div style={{ textAlign: 'center', padding: '3rem 1rem', color: 'var(--text-muted)' }}>
        <div style={{ display: 'inline-flex', padding: '1rem', borderRadius: '50%', backgroundColor: '#f1f5f9', color: '#64748b', marginBottom: '0.75rem' }}>
          <Inbox size={32} />
        </div>
        <h4 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '0.25rem' }}>
          No tienes tickets creados aún
        </h4>
        <p style={{ fontSize: '0.8rem' }}>
          Utiliza el formulario para grabar un clip de pantalla o adjuntar capturas y notas.
        </p>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
      {tickets.map((ticket) => {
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
              {/* Miniatura si hay captura o frame de vídeo */}
              {(() => {
                const firstImg = ticket.imageUrl || ticket.attachments?.find(a => a.type.startsWith('image/'))?.url;
                if (!firstImg) return null;
                return (
                  <div style={{
                    width: '64px',
                    height: '64px',
                    borderRadius: '6px',
                    overflow: 'hidden',
                    flexShrink: 0,
                    border: '1px solid var(--border)',
                    backgroundColor: '#0f172a'
                  }}>
                    <img
                      src={firstImg}
                      alt="Captura ticket"
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                  </div>
                );
              })()}

              <div style={{ flex: 1, minWidth: 0 }}>
                <h4 style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '0.35rem' }}>
                  {ticket.title}
                </h4>

                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: 0, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                  {ticket.transcription || ticket.rawInputText || ticket.description}
                </p>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.75rem', color: '#64748b', borderTop: '1px solid #f8fafc', paddingTop: '0.4rem' }}>
              <span>Prioridad: <strong>{ticket.priority.toUpperCase()}</strong></span>
              
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                {ticket.videoUrl && (
                  <span style={{ color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: '3px' }}>
                    <Video size={13} /> Clip ({ticket.clipDuration?.toFixed(1) || '10'}s)
                  </span>
                )}
                {ticket.attachments && ticket.attachments.length > 0 && (
                  <span style={{ color: '#6366f1', display: 'flex', alignItems: 'center', gap: '3px' }}>
                    <Paperclip size={13} /> {ticket.attachments.length} adjunto(s)
                  </span>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};
