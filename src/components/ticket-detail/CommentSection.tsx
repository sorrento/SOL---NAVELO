import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Send, Eye, Edit3, MessageSquare, Code, User, X, HelpCircle } from 'lucide-react';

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
  const [showMdModal, setShowMdModal] = useState(false);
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
          <button
            type="button"
            onClick={() => setShowMdModal(true)}
            title="Ver guía de formato Markdown"
            style={{
              background: 'none',
              border: '1px solid var(--border)',
              borderRadius: '4px',
              cursor: 'pointer',
              fontSize: '0.75rem',
              fontWeight: 700,
              color: 'var(--text-muted)',
              padding: '2px 6px',
              lineHeight: 1,
              transition: 'all 0.15s ease'
            }}
          >
            md
          </button>
          <button
            type="button"
            onClick={() => setIsPreview(!isPreview)}
            title={isPreview ? "Editar comentario" : "Vista previa"}
            style={{
              background: isPreview ? '#e0f2fe' : 'none',
              border: '1px solid var(--border)',
              borderRadius: '4px',
              cursor: 'pointer',
              padding: '4px 6px',
              color: isPreview ? 'var(--primary)' : 'var(--text-muted)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'all 0.15s ease'
            }}
          >
            {isPreview ? <Edit3 size={14} /> : <Eye size={14} />}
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
          disabled={!content.trim() || submitting}
          className="btn btn-primary"
          style={{ alignSelf: 'flex-end', display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.85rem', padding: '0.4rem 1rem' }}
        >
          <Send size={14} />
          {submitting ? 'Enviando...' : 'Comentar'}
        </button>
      </form>

      {/* Modal Guía Markdown */}
      {showMdModal && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(15, 23, 42, 0.6)',
          backdropFilter: 'blur(2px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 9999,
          padding: '1rem'
        }} onClick={() => setShowMdModal(false)}>
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              backgroundColor: 'white',
              borderRadius: '12px',
              maxWidth: '480px',
              width: '100%',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.2)',
              overflow: 'hidden'
            }}
          >
            {/* Cabecera */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '1rem 1.25rem',
              borderBottom: '1px solid var(--border)',
              backgroundColor: '#f8fafc'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span style={{ fontWeight: 800, fontSize: '0.9rem', backgroundColor: '#0284c7', color: 'white', padding: '2px 6px', borderRadius: '4px' }}>
                  MD
                </span>
                <h3 style={{ fontSize: '1rem', fontWeight: 700, margin: 0, color: 'var(--text-main)' }}>
                  Formatos Markdown Disponibles
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowMdModal(false)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', padding: '4px', borderRadius: '4px' }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Contenido / Ejemplos */}
            <div style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.75rem', fontSize: '0.85rem' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', alignItems: 'center', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.5rem' }}>
                <div><code style={{ backgroundColor: '#f1f5f9', padding: '2px 5px', borderRadius: '4px', fontSize: '0.8rem' }}>**negrita**</code></div>
                <div><strong>negrita</strong></div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', alignItems: 'center', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.5rem' }}>
                <div><code style={{ backgroundColor: '#f1f5f9', padding: '2px 5px', borderRadius: '4px', fontSize: '0.8rem' }}>*cursiva*</code></div>
                <div><em>cursiva</em></div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', alignItems: 'center', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.5rem' }}>
                <div><code style={{ backgroundColor: '#f1f5f9', padding: '2px 5px', borderRadius: '4px', fontSize: '0.8rem' }}>`código`</code></div>
                <div><code style={{ backgroundColor: '#e2e8f0', padding: '1px 4px', borderRadius: '3px' }}>código</code></div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', alignItems: 'center', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.5rem' }}>
                <div><code style={{ backgroundColor: '#f1f5f9', padding: '2px 5px', borderRadius: '4px', fontSize: '0.8rem' }}>- Elemento de lista</code></div>
                <div>• Elemento de lista</div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', alignItems: 'center', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.5rem' }}>
                <div><code style={{ backgroundColor: '#f1f5f9', padding: '2px 5px', borderRadius: '4px', fontSize: '0.8rem' }}>&gt; Cita o nota</code></div>
                <div style={{ borderLeft: '3px solid #cbd5e1', paddingLeft: '6px', color: '#64748b' }}>Cita o nota</div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', alignItems: 'center' }}>
                <div><code style={{ backgroundColor: '#f1f5f9', padding: '2px 5px', borderRadius: '4px', fontSize: '0.8rem' }}>[Enlace](https://...)</code></div>
                <div><span style={{ color: '#0284c7', textDecoration: 'underline' }}>Enlace</span></div>
              </div>
            </div>

            {/* Pie */}
            <div style={{ padding: '0.75rem 1.25rem', backgroundColor: '#f8fafc', borderTop: '1px solid var(--border)', textAlign: 'right' }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setShowMdModal(false)}
                style={{ fontSize: '0.8rem', padding: '0.35rem 0.85rem' }}
              >
                Entendido
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
