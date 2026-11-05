import React from 'react';
import { X, Clock, User, Shield, HelpCircle, Activity, ArrowRight } from 'lucide-react';
import { TicketOwnershipSegment, formatDuration } from '../../utils/slaUtils';
import { Ticket, TicketComment } from '../../types/ticket';

interface OwnershipHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  ticket: Ticket;
  comments: TicketComment[];
  segments: TicketOwnershipSegment[];
  rawTotalElapsedMs: number;
  rawTotalFormatted: string;
  netDevFormatted: string;
  clientWaitFormatted: string;
}

export const OwnershipHistoryModal: React.FC<OwnershipHistoryModalProps> = ({
  isOpen,
  onClose,
  ticket,
  comments,
  segments,
  rawTotalElapsedMs,
  rawTotalFormatted,
  netDevFormatted,
  clientWaitFormatted
}) => {
  if (!isOpen) return null;

  // Encontrar el evento desencadenante para cada segmento
  // El segmento i empezó en segments[i].startedAt
  const enrichedSegments = segments.map((seg, idx) => {
    const startTimeMs = new Date(seg.startedAt).getTime();
    
    // Si es el primer segmento y coincide con la creación del ticket
    let triggerDescription = 'Creación del ticket (Inicio)';
    let triggerAuthor = ticket.authorName || ticket.authorEmail || 'Creador';
    let triggerRole: 'user' | 'dev' = 'user';

    if (idx > 0) {
      // Buscar el comentario o cambio de estado que ocurrió en ese momento
      const matchingComment = comments.find(c => {
        const commentTime = new Date(c.createdAt).getTime();
        return Math.abs(commentTime - startTimeMs) < 1500;
      });

      if (matchingComment) {
        triggerAuthor = matchingComment.authorName || matchingComment.authorEmail || (matchingComment.authorRole === 'dev' ? 'Desarrollador' : 'Usuario');
        triggerRole = matchingComment.authorRole;
        if (matchingComment.statusChange) {
          triggerDescription = `Cambio de estado: ${matchingComment.statusChange.from} → ${matchingComment.statusChange.to}`;
        } else {
          triggerDescription = `Comentario de ${triggerRole === 'dev' ? 'Dev' : 'Usuario'}`;
        }
      } else {
        // Podría ser lastActivity o cambio directo
        triggerDescription = 'Cambio de estado / Actividad registrada';
        triggerAuthor = ticket.lastActorName || ticket.lastActorEmail || 'Sistema';
        triggerRole = ticket.lastActorRole || 'dev';
      }
    }

    const percentage = rawTotalElapsedMs > 0 
      ? Math.round((seg.durationMs / rawTotalElapsedMs) * 100) 
      : 0;

    return {
      ...seg,
      index: idx + 1,
      triggerDescription,
      triggerAuthor,
      triggerRole,
      percentage
    };
  });

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.65)',
        backdropFilter: 'blur(3px)',
        zIndex: 9999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1rem'
      }}
      onClick={onClose}
    >
      <div
        style={{
          backgroundColor: '#ffffff',
          borderRadius: '14px',
          width: '100%',
          maxWidth: '780px',
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.2), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
          overflow: 'hidden'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          style={{
            padding: '1.2rem 1.5rem',
            borderBottom: '1px solid #e2e8f0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: '#f8fafc'
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Clock size={18} color="#0284c7" />
              <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: '#0f172a' }}>
                Registro y Auditoría de Tiempos
              </h3>
            </div>
            <p style={{ margin: '4px 0 0', fontSize: '0.78rem', color: '#64748b' }}>
              Desglose detallado de quién tuvo la pelota en cada tramo y el motivo de cada cambio de turno.
            </p>
          </div>
          <button
            onClick={onClose}
            style={{
              background: 'transparent',
              border: 'none',
              padding: '6px',
              borderRadius: '8px',
              cursor: 'pointer',
              color: '#64748b',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
            title="Cerrar"
          >
            <X size={20} />
          </button>
        </div>

        {/* Resumen Superior */}
        <div
          style={{
            padding: '1rem 1.5rem',
            backgroundColor: '#ffffff',
            borderBottom: '1px solid #f1f5f9',
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: '1rem'
          }}
        >
          <div style={{ padding: '0.6rem 0.8rem', backgroundColor: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
            <span style={{ fontSize: '0.68rem', fontWeight: 700, color: '#64748b', display: 'block' }}>
              ⏱️ TIEMPO TOTAL
            </span>
            <span style={{ fontSize: '1.1rem', fontWeight: 800, color: '#0f172a' }}>
              {rawTotalFormatted}
            </span>
          </div>
          <div style={{ padding: '0.6rem 0.8rem', backgroundColor: '#f0f9ff', borderRadius: '8px', border: '1px solid #bae6fd' }}>
            <span style={{ fontSize: '0.68rem', fontWeight: 700, color: '#0369a1', display: 'block' }}>
              🛠️ EN MANOS DEL DEV
            </span>
            <span style={{ fontSize: '1.1rem', fontWeight: 800, color: '#0284c7' }}>
              {netDevFormatted}
            </span>
          </div>
          <div style={{ padding: '0.6rem 0.8rem', backgroundColor: '#fffbeb', borderRadius: '8px', border: '1px solid #fde68a' }}>
            <span style={{ fontSize: '0.68rem', fontWeight: 700, color: '#b45309', display: 'block' }}>
              👤 EN MANOS DEL CLIENTE
            </span>
            <span style={{ fontSize: '1.1rem', fontWeight: 800, color: '#d97706' }}>
              {clientWaitFormatted}
            </span>
          </div>
        </div>

        {/* Lista de Eventos y Tramos */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '1.25rem 1.5rem' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            {enrichedSegments.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '2rem', color: '#94a3b8', fontSize: '0.85rem' }}>
                No hay suficientes eventos registrados todavía para desglosar la cronología.
              </div>
            ) : (
              enrichedSegments.map((seg) => {
                const isUser = seg.owner === 'user';
                const ownerColor = isUser ? '#d97706' : '#0284c7';
                const ownerBg = isUser ? '#fffbeb' : '#f0f9ff';
                const ownerBorder = isUser ? '#fde68a' : '#bae6fd';
                const startDate = new Date(seg.startedAt);
                const endDate = new Date(seg.endedAt);

                return (
                  <div
                    key={seg.index}
                    style={{
                      border: `1px solid ${ownerBorder}`,
                      backgroundColor: '#ffffff',
                      borderRadius: '10px',
                      overflow: 'hidden',
                      boxShadow: '0 1px 3px rgba(0,0,0,0.02)'
                    }}
                  >
                    {/* Header del Tramo */}
                    <div
                      style={{
                        padding: '0.65rem 1rem',
                        backgroundColor: ownerBg,
                        borderBottom: `1px solid ${ownerBorder}`,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: '8px'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            width: '22px',
                            height: '22px',
                            borderRadius: '50%',
                            backgroundColor: ownerColor,
                            color: '#ffffff',
                            fontSize: '0.72rem',
                            fontWeight: 800
                          }}
                        >
                          {seg.index}
                        </span>
                        <span
                          style={{
                            fontSize: '0.82rem',
                            fontWeight: 800,
                            color: ownerColor,
                            display: 'flex',
                            alignItems: 'center',
                            gap: '5px'
                          }}
                        >
                          {isUser ? <User size={14} /> : <Shield size={14} />}
                          Pelota en manos de: {isUser ? 'CLIENTE / USUARIO' : 'DESARROLLADOR'}
                        </span>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <span
                          style={{
                            fontSize: '0.74rem',
                            fontWeight: 700,
                            backgroundColor: '#ffffff',
                            color: ownerColor,
                            padding: '2px 8px',
                            borderRadius: '12px',
                            border: `1px solid ${ownerBorder}`
                          }}
                        >
                          {seg.percentage}% del total
                        </span>
                        <span style={{ fontSize: '0.88rem', fontWeight: 800, color: '#0f172a' }}>
                          ⏱️ {formatDuration(seg.durationMs)}
                        </span>
                      </div>
                    </div>

                    {/* Contenido / Detalles del tramo */}
                    <div style={{ padding: '0.75rem 1rem', fontSize: '0.76rem', color: '#475569' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.45rem', flexWrap: 'wrap', gap: '6px' }}>
                        <div>
                          <strong style={{ color: '#1e293b' }}>Inicio: </strong>
                          <span>{startDate.toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'medium' })}</span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <ArrowRight size={13} color="#94a3b8" />
                          <strong style={{ color: '#1e293b' }}>Fin / Cambio: </strong>
                          <span>{endDate.toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'medium' })}</span>
                        </div>
                      </div>

                      <div
                        style={{
                          backgroundColor: '#f8fafc',
                          padding: '0.45rem 0.75rem',
                          borderRadius: '6px',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px',
                          color: '#334155',
                          fontSize: '0.74rem'
                        }}
                      >
                        <Activity size={13} color="#64748b" />
                        <span>
                          <strong>Evento disparador:</strong> {seg.triggerDescription}{' '}
                          <span style={{ color: '#64748b' }}>({seg.triggerAuthor})</span>
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Footer */}
        <div
          style={{
            padding: '0.85rem 1.5rem',
            borderTop: '1px solid #e2e8f0',
            backgroundColor: '#f8fafc',
            display: 'flex',
            justifyContent: 'flex-end'
          }}
        >
          <button
            onClick={onClose}
            style={{
              padding: '0.45rem 1.1rem',
              backgroundColor: '#0284c7',
              color: '#ffffff',
              border: 'none',
              borderRadius: '7px',
              fontSize: '0.8rem',
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            Entendido / Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};

