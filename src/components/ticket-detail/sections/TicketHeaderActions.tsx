import React from 'react';
import { Archive, Check, ChevronLeft, ChevronRight, Copy, HelpCircle, Maximize2, Minimize2, RefreshCw, Trash2, X } from 'lucide-react';
import { STATUS_CONFIG, Ticket } from '../../../types/ticket';

interface TicketHeaderActionsProps {
  ticket: Ticket;
  isDev: boolean;
  isSuperAdmin: boolean;
  copiedFullMd: boolean;
  onCopyFullTicketMd: () => void;
  onRestoreTicket: (e: React.MouseEvent) => void;
  onArchiveTicket: (e: React.MouseEvent) => void;
  onPermanentlyDeleteTicket: (e: React.MouseEvent) => void;
  onOpenClarification: (mode: 'create' | 'view' | 'answer') => void;
  sameColumnTickets: Ticket[];
  currentIndex: number;
  hasPrev: boolean;
  hasNext: boolean;
  onPrevTicket: () => void;
  onNextTicket: () => void;
  isModalExpanded: boolean;
  setIsModalExpanded: React.Dispatch<React.SetStateAction<boolean>>;
  onClose: () => void;
}

export const TicketHeaderActions: React.FC<TicketHeaderActionsProps> = ({
  ticket,
  isDev,
  isSuperAdmin,
  copiedFullMd,
  onCopyFullTicketMd,
  onRestoreTicket,
  onArchiveTicket,
  onPermanentlyDeleteTicket,
  onOpenClarification,
  sameColumnTickets,
  currentIndex,
  hasPrev,
  hasNext,
  onPrevTicket,
  onNextTicket,
  isModalExpanded,
  setIsModalExpanded,
  onClose
}) => {
  const currentStatusConf = STATUS_CONFIG[ticket.status] || STATUS_CONFIG.abierto;

  return (
    <div className="ticket-detail-header-actions">
      <button
        type="button"
        onClick={onCopyFullTicketMd}
        title="Copiar ticket completo en Markdown (petición, adjuntos y comentarios)"
        style={{
          background: copiedFullMd ? '#f0fdf4' : '#f8fafc',
          border: `1px solid ${copiedFullMd ? '#86efac' : '#cbd5e1'}`,
          color: copiedFullMd ? '#16a34a' : '#475569',
          padding: '0.4rem',
          borderRadius: '6px',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          transition: 'all 0.15s ease'
        }}
        onMouseEnter={(e) => { if (!copiedFullMd) e.currentTarget.style.backgroundColor = '#f1f5f9'; }}
        onMouseLeave={(e) => { if (!copiedFullMd) e.currentTarget.style.backgroundColor = '#f8fafc'; }}
      >
        {copiedFullMd ? <Check size={16} /> : <Copy size={16} />}
      </button>

      {isDev && (
        <>
          {ticket.archived ? (
            <button
              type="button"
              onClick={onRestoreTicket}
              title="Restaurar ticket al tablero activo"
              style={{
                background: '#f0fdf4',
                border: '1px solid #bbf7d0',
                color: '#15803d',
                padding: '0.4rem',
                borderRadius: '6px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'all 0.15s ease'
              }}
              onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = '#dcfce7'; }}
              onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = '#f0fdf4'; }}
            >
              <RefreshCw size={16} />
            </button>
          ) : (
            <button
              type="button"
              onClick={onArchiveTicket}
              title="Archivar ticket"
              style={{
                background: '#fff7ed',
                border: '1px solid #fed7aa',
                color: '#c2410c',
                padding: '0.4rem',
                borderRadius: '6px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'all 0.15s ease'
              }}
              onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = '#ffedd5'; }}
              onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = '#fff7ed'; }}
            >
              <Archive size={16} />
            </button>
          )}

          {isSuperAdmin && (
            <button
              type="button"
              onClick={onPermanentlyDeleteTicket}
              title="Eliminar ticket definitivamente (Solo brain@npr.cl)"
              style={{
                background: '#fef2f2',
                border: '1px solid #fecaca',
                color: '#dc2626',
                padding: '0.4rem',
                borderRadius: '6px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'all 0.15s ease'
              }}
              onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = '#fee2e2'; }}
              onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = '#fef2f2'; }}
            >
              <Trash2 size={16} />
            </button>
          )}
        </>
      )}

      {isDev ? (
        <button
          type="button"
          onClick={() => {
            onOpenClarification(
              ticket.activeClarification && ticket.activeClarification.status === 'pending' ? 'view' : 'create'
            );
          }}
          title={
            ticket.activeClarification && ticket.activeClarification.status === 'pending'
              ? 'Ver Aclaraciones Activas'
              : 'Pedir Aclaraciones (RFC)'
          }
          style={{
            background: ticket.status === 'requiere_info' ? '#fef2f2' : '#eff6ff',
            border: `1px solid ${ticket.status === 'requiere_info' ? '#fecaca' : '#bfdbfe'}`,
            color: ticket.status === 'requiere_info' ? '#dc2626' : '#2563eb',
            padding: '0.4rem',
            borderRadius: '6px',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transition: 'all 0.15s ease'
          }}
          onMouseEnter={(e) => { e.currentTarget.style.filter = 'brightness(0.96)'; }}
          onMouseLeave={(e) => { e.currentTarget.style.filter = 'none'; }}
        >
          <HelpCircle size={16} />
        </button>
      ) : (
        ticket.activeClarification && (
          <button
            type="button"
            onClick={() => {
              onOpenClarification(ticket.activeClarification?.status === 'pending' ? 'answer' : 'view');
            }}
            title={ticket.activeClarification.status === 'pending' ? 'Responder Preguntas Pendientes' : 'Ver Aclaraciones'}
            style={{
              background: ticket.activeClarification.status === 'pending' ? '#fff7ed' : '#f0fdf4',
              border: `1px solid ${ticket.activeClarification.status === 'pending' ? '#fed7aa' : '#bbf7d0'}`,
              color: ticket.activeClarification.status === 'pending' ? '#ea580c' : '#16a34a',
              padding: '0.4rem',
              borderRadius: '6px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              animation: ticket.activeClarification.status === 'pending' ? 'pulse 2s infinite' : 'none'
            }}
          >
            <HelpCircle size={16} />
          </button>
        )
      )}

      {sameColumnTickets.length > 1 && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '4px',
            backgroundColor: '#f8fafc',
            border: '1px solid #e2e8f0',
            borderRadius: '8px',
            padding: '2px 6px',
            marginRight: '0.25rem'
          }}
        >
          <button
            type="button"
            disabled={!hasPrev}
            onClick={onPrevTicket}
            title="Ticket anterior (o flecha izquierda ←)"
            style={{
              background: 'none',
              border: 'none',
              cursor: hasPrev ? 'pointer' : 'not-allowed',
              opacity: hasPrev ? 1 : 0.35,
              padding: '4px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: '4px',
              color: '#475569',
              transition: 'background 0.15s ease'
            }}
            onMouseEnter={(e) => { if (hasPrev) e.currentTarget.style.backgroundColor = '#e2e8f0'; }}
            onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'transparent'; }}
          >
            <ChevronLeft size={16} />
          </button>

          <span
            style={{ fontSize: '0.72rem', fontWeight: 700, color: '#64748b', padding: '0 4px', whiteSpace: 'nowrap', userSelect: 'none' }}
            title={`Navegando en columna '${currentStatusConf.label}'`}
          >
            {currentIndex + 1} de {sameColumnTickets.length}
          </span>

          <button
            type="button"
            disabled={!hasNext}
            onClick={onNextTicket}
            title="Siguiente ticket (o flecha derecha →)"
            style={{
              background: 'none',
              border: 'none',
              cursor: hasNext ? 'pointer' : 'not-allowed',
              opacity: hasNext ? 1 : 0.35,
              padding: '4px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: '4px',
              color: '#475569',
              transition: 'background 0.15s ease'
            }}
            onMouseEnter={(e) => { if (hasNext) e.currentTarget.style.backgroundColor = '#e2e8f0'; }}
            onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'transparent'; }}
          >
            <ChevronRight size={16} />
          </button>
        </div>
      )}

      <button
        type="button"
        onClick={() => setIsModalExpanded((prev) => !prev)}
        title={isModalExpanded ? 'Restaurar tamaño normal' : 'Maximizar ventana de ticket'}
        style={{
          background: isModalExpanded ? '#eff6ff' : 'none',
          border: isModalExpanded ? '1px solid #bfdbfe' : '1px solid transparent',
          cursor: 'pointer',
          color: isModalExpanded ? '#1d4ed8' : 'var(--text-muted)',
          padding: '4px',
          borderRadius: '6px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          transition: 'all 0.15s ease'
        }}
        onMouseEnter={(e) => { if (!isModalExpanded) e.currentTarget.style.backgroundColor = '#f1f5f9'; }}
        onMouseLeave={(e) => { if (!isModalExpanded) e.currentTarget.style.backgroundColor = 'transparent'; }}
      >
        {isModalExpanded ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
      </button>

      <button
        onClick={onClose}
        title="Cerrar (Esc)"
        style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', padding: '4px', borderRadius: '6px' }}
      >
        <X size={20} />
      </button>
    </div>
  );
};
