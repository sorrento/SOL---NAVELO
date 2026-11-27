import React from 'react';
import { MessageSquare, Minimize2 } from 'lucide-react';
import { Ticket, TicketAttachment, TicketComment } from '../../types/ticket';
import { CommentItemCard } from './CommentItemCard';

interface ExpandedCommentsModalProps {
  ticket: Ticket;
  comments: TicketComment[];
  currentUserId: string;
  currentUserEmail?: string;
  isDev: boolean;
  copiedCommentId: string | null;
  copiedImageKey: string | null;
  expandedCommentsEndRef: React.RefObject<HTMLDivElement>;
  onClose: () => void;
  onCopyCommentMd: (commentId: string, mdContent: string) => void;
  onDeleteComment: (commentId: string) => void;
  onOpenLightbox: (attachments: TicketAttachment[], clickedIndex: number) => void;
  onCopyImage: (e: React.MouseEvent, key: string, imageUrl: string) => void;
}

export const ExpandedCommentsModal: React.FC<ExpandedCommentsModalProps> = ({
  ticket,
  comments,
  currentUserId,
  currentUserEmail,
  isDev,
  copiedCommentId,
  copiedImageKey,
  expandedCommentsEndRef,
  onClose,
  onCopyCommentMd,
  onDeleteComment,
  onOpenLightbox,
  onCopyImage
}) => {
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.65)',
        backdropFilter: 'blur(3px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 9999,
        padding: '1.5rem'
      }}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          backgroundColor: '#ffffff',
          borderRadius: '12px',
          maxWidth: '900px',
          width: '100%',
          height: '85vh',
          maxHeight: '900px',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          border: '1px solid #cbd5e1'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '1rem 1.5rem', borderBottom: '1px solid #e2e8f0', backgroundColor: '#f8fafc' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <MessageSquare size={18} color="var(--primary)" />
              <h3 style={{ fontSize: '1.1rem', fontWeight: 800, margin: 0, color: '#0f172a' }}>
                Hilo de Conversación ({comments.length})
              </h3>
              {ticket.companyName && (
                <span style={{ backgroundColor: '#0f172a', color: '#ffffff', fontSize: '0.72rem', fontWeight: 700, padding: '2px 8px', borderRadius: '4px' }}>
                  {ticket.companyName}
                </span>
              )}
              <span style={{ color: '#94a3b8', fontSize: '0.8rem', fontFamily: 'monospace' }}>#{ticket.id}</span>
            </div>
            <div style={{ fontSize: '0.8rem', color: '#64748b', marginTop: '2px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '650px' }}>
              {ticket.title}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            title="Cerrar vista expandida (Esc)"
            style={{
              background: '#ffffff',
              border: '1px solid #cbd5e1',
              borderRadius: '6px',
              cursor: 'pointer',
              color: '#475569',
              padding: '6px 12px',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              fontSize: '0.75rem',
              fontWeight: 600,
              transition: 'all 0.15s ease'
            }}
          >
            <Minimize2 size={14} />
            <span>Cerrar</span>
          </button>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem', backgroundColor: '#f8fafc' }}>
          {comments.map((cmt) => (
            <CommentItemCard
              key={cmt.id}
              comment={cmt}
              currentUserId={currentUserId}
              currentUserEmail={currentUserEmail}
              isDev={isDev}
              variant="expanded"
              copiedCommentId={copiedCommentId}
              copiedImageKey={copiedImageKey}
              onCopyCommentMd={onCopyCommentMd}
              onDeleteComment={onDeleteComment}
              onOpenLightbox={onOpenLightbox}
              onCopyImage={onCopyImage}
            />
          ))}
          <div ref={expandedCommentsEndRef} />
        </div>

        <div style={{ padding: '0.75rem 1.5rem', backgroundColor: '#ffffff', borderTop: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.75rem', color: '#64748b' }}>
          <span>Presiona <strong>Cerrar</strong> o haz clic afuera para volver al ticket.</span>
          <button type="button" className="btn btn-secondary" onClick={onClose} style={{ fontSize: '0.8rem', padding: '0.35rem 1rem' }}>
            Volver
          </button>
        </div>
      </div>
    </div>
  );
};
