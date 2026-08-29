import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Send, Eye, Edit3, MessageSquare, Code, User } from 'lucide-react';

import { useAuth } from '../../context/AuthContext';
import { TicketComment } from '../../types/ticket';
import { ticketService } from '../../services/ticketService';
import { emailService } from '../../services/emailService';
import { Ticket } from '../../types/ticket';

interface CommentSectionProps {
  ticket: Ticket;
  comments: TicketComment[];
}

export const CommentSection: React.FC<CommentSectionProps> = ({ ticket, comments }) => {
  const { currentUser } = useAuth();
  const [content, setContent] = useState('');
  const [isPreview, setIsPreview] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) return;

    setSubmitting(true);
    try {
      const newComment: TicketComment = {
        id: `cmt_${Date.now()}`,
        ticketId: ticket.id,
        authorId: currentUser.id,
        authorName: currentUser.name,
        authorRole: currentUser.role,
        content,
        createdAt: new Date().toISOString()
      };

      await ticketService.addComment(newComment);
      await emailService.notifyNewComment(ticket, newComment);

      setContent('');
      setIsPreview(false);
    } catch (e) {
      console.error('Error enviando comentario:', e);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <h3 style={{ fontSize: '0.9rem', fontWeight: 800, color: 'var(--text-main)', borderBottom: '1px solid var(--border)', paddingBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '6px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
        <MessageSquare size={14} color="var(--primary)" /> Hilo de Conversación ({comments.length})
      </h3>

      {/* Lista de comentarios */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', maxHeight: '320px', overflowY: 'auto', paddingRight: '0.5rem' }}>
        {comments.length === 0 ? (
          <div style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem', padding: '1rem' }}>
            No hay comentarios aún. Escribe el primero abajo.
          </div>
        ) : (
          comments.map((cmt) => {
            const isMe = cmt.authorId === currentUser.id;
            const isStatusChange = !!cmt.statusChange;

            if (isStatusChange) {
              return (
                <div key={cmt.id} style={{
                  padding: '0.5rem 0.75rem',
                  backgroundColor: '#f8fafc',
                  border: '1px dashed #cbd5e1',
                  borderRadius: '6px',
                  fontSize: '0.8rem',
                  color: '#475569',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem'
                }}>
                  <Code size={14} />
                  <div className="markdown-body">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>{cmt.content}</ReactMarkdown>
                  </div>
                  <span style={{ marginLeft: 'auto', fontSize: '0.7rem', color: '#94a3b8' }}>
                    {new Date(cmt.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              );
            }

            return (
              <div
                key={cmt.id}
                style={{
                  padding: '0.75rem 1rem',
                  borderRadius: '8px',
                  backgroundColor: cmt.authorRole === 'dev' ? '#f5f3ff' : '#f8fafc',
                  border: `1px solid ${cmt.authorRole === 'dev' ? '#ddd6fe' : '#e2e8f0'}`,
                  alignSelf: isMe ? 'flex-end' : 'flex-start',
                  maxWidth: '90%'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem', gap: '1rem' }}>
                  <span style={{ fontWeight: 700, fontSize: '0.8rem', color: cmt.authorRole === 'dev' ? '#6d28d9' : '#0369a1', display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <User size={12} /> {cmt.authorName} {isMe ? '(Tú)' : ''}
                  </span>
                  <span style={{ fontSize: '0.7rem', color: '#94a3b8' }}>
                    {new Date(cmt.createdAt).toLocaleDateString()} {new Date(cmt.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>


                <div className="markdown-body">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                    {cmt.content}
                  </ReactMarkdown>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Editor Markdown */}
      <form onSubmit={handleSend} style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', borderTop: '1px solid var(--border)', paddingTop: '0.75rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            Soporta Markdown (**negrita**, `código`, listas, citas)
          </span>
          <button
            type="button"
            onClick={() => setIsPreview(!isPreview)}
            style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.75rem', color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: '0.25rem' }}
          >
            {isPreview ? <><Edit3 size={12} /> Escribir</> : <><Eye size={12} /> Vista Previa</>}
          </button>
        </div>

        {isPreview ? (
          <div style={{
            minHeight: '80px',
            padding: '0.75rem',
            backgroundColor: '#f8fafc',
            border: '1px solid var(--border)',
            borderRadius: '6px',
            fontSize: '0.85rem'
          }} className="markdown-body">
            {content.trim() ? (
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{content}</ReactMarkdown>
            ) : (
              <span style={{ color: 'var(--text-muted)' }}>Escribe algo para ver la vista previa...</span>
            )}
          </div>
        ) : (
          <textarea
            className="form-textarea"
            rows={3}
            placeholder="Añadir un comentario, instrucciones o detalles de la solución..."
            value={content}
            onChange={(e) => setContent(e.target.value)}
          />
        )}

        <button
          type="submit"
          disabled={submitting || !content.trim()}
          className="btn btn-primary"
          style={{ alignSelf: 'flex-end', padding: '0.4rem 1rem', fontSize: '0.85rem' }}
        >
          <Send size={14} /> {submitting ? 'Enviando...' : 'Comentar'}
        </button>
      </form>
    </div>
  );
};
