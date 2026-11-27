import React from 'react';
import { ArrowRight, Building2, HelpCircle, MessageSquare, PackageCheck, Trash2, Video } from 'lucide-react';
import { STATUS_CONFIG, Ticket } from '../../types/ticket';
import { getTicketWaitingFor } from '../../utils/ticketFlow';
import { renderStatusIcon } from '../common/statusIcons';
import { TicketThumbnail } from './TicketThumbnail';
import { formatTicketDateTime, formatWaitingTime } from './userTicketGrouping';

interface UserTicketCardProps {
  ticket: Ticket;
  onSelect: (ticket: Ticket) => void;
  onDelete: (e: React.MouseEvent, ticketId: string) => void;
}

export const UserTicketCard: React.FC<UserTicketCardProps> = ({ ticket, onSelect, onDelete }) => {
  const isWaitingUserAction = getTicketWaitingFor(ticket) === 'user';
  const isClosedOrResolved = ticket.status === 'resuelto' || ticket.status === 'cerrado';

  return (
    <div
      onClick={() => onSelect(ticket)}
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
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', minWidth: 0 }}>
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

          <span style={{ fontSize: '0.72rem', color: '#94a3b8', fontFamily: 'monospace', fontWeight: 600 }}>
            #{ticket.id}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
          <span style={{ fontSize: '0.7rem', color: '#94a3b8' }}>
            {formatTicketDateTime(ticket.createdAt)}
          </span>
          <button
            type="button"
            onClick={(e) => onDelete(e, ticket.id)}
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

      {/* Cuerpo */}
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

      {/* Footer */}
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
              <HelpCircle size={10} color="#c2410c" />{' '}
              {ticket.activeClarification?.questions ? `${ticket.activeClarification.questions.length} preguntas` : 'Requiere Info'}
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
          <div style={{ color: '#64748b', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '2px' }}>
            <ArrowRight size={14} />
          </div>
        </div>
      </div>
    </div>
  );
};
