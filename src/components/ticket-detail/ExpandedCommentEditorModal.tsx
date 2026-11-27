import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { BellOff, Edit3, Eye, FileText, HelpCircle, Image as ImageIcon, MessageSquare, Minimize2, Paperclip, Send, X } from 'lucide-react';
import { STATUS_CONFIG, Ticket, TicketStatus } from '../../types/ticket';
import { formatMarkdownArrows } from '../../utils/markdownUtils';

interface ExpandedCommentEditorModalProps {
  ticket: Ticket;
  content: string;
  setContent: (val: string) => void;
  selectedStatus: TicketStatus | 'keep';
  setSelectedStatus: (s: TicketStatus | 'keep') => void;
  isPreview: boolean;
  setIsPreview: React.Dispatch<React.SetStateAction<boolean>>;
  isDev: boolean;
  selectedFiles: File[];
  isDraggingOver: boolean;
  silentNotify: boolean;
  setSilentNotify: (v: boolean) => void;
  submitting: boolean;
  fileInputRef: React.RefObject<HTMLInputElement>;
  expandedTextareaRef: React.RefObject<HTMLTextAreaElement>;
  onClose: () => void;
  onOpenMdModal: () => void;
  onRemoveFile: (index: number) => void;
  onPaste: (e: React.ClipboardEvent<HTMLTextAreaElement>) => void;
  onDragOver: (e: React.DragEvent) => void;
  onDragLeave: (e: React.DragEvent) => void;
  onDrop: (e: React.DragEvent) => void;
  onSend: (e?: React.FormEvent | React.KeyboardEvent) => Promise<void>;
}

export const ExpandedCommentEditorModal: React.FC<ExpandedCommentEditorModalProps> = ({
  ticket,
  content,
  setContent,
  selectedStatus,
  setSelectedStatus,
  isPreview,
  setIsPreview,
  isDev,
  selectedFiles,
  isDraggingOver,
  silentNotify,
  setSilentNotify,
  submitting,
  fileInputRef,
  expandedTextareaRef,
  onClose,
  onOpenMdModal,
  onRemoveFile,
  onPaste,
  onDragOver,
  onDragLeave,
  onDrop,
  onSend
}) => {
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.7)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 10001,
        padding: '1.5rem'
      }}
      onClick={onClose}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        style={{
          backgroundColor: '#ffffff',
          borderRadius: '14px',
          maxWidth: '960px',
          width: '100%',
          height: '88vh',
          maxHeight: '920px',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.28)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          border: '1px solid #cbd5e1',
          position: 'relative'
        }}
      >
        {isDraggingOver && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              backgroundColor: 'rgba(238, 242, 255, 0.94)',
              border: '2px dashed #6366f1',
              borderRadius: '14px',
              zIndex: 50,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              color: '#4f46e5',
              pointerEvents: 'none'
            }}
          >
            <Paperclip size={36} style={{ animation: 'bounce 1s infinite' }} />
            <span style={{ fontSize: '1rem', fontWeight: 700 }}>
              Suelta los archivos aquí para adjuntarlos al comentario
            </span>
            <span style={{ fontSize: '0.8rem', color: '#6366f1', opacity: 0.85 }}>
              Imágenes, documentos, hojas de cálculo o archivos de registro
            </span>
          </div>
        )}

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '1rem 1.5rem', borderBottom: '1px solid #e2e8f0', backgroundColor: '#f8fafc' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <MessageSquare size={18} color="var(--primary)" />
              <h3 style={{ fontSize: '1.05rem', fontWeight: 800, margin: 0, color: '#0f172a' }}>
                Redactar Comentario / Respuesta Amplia
              </h3>
              <span style={{ color: '#94a3b8', fontSize: '0.8rem', fontFamily: 'monospace' }}>#{ticket.id}</span>
            </div>
            <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '3px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ fontWeight: 600, color: '#94a3b8', fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.03em' }}>Ticket:</span>
              <span style={{ maxWidth: '650px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: 500, color: '#475569' }}>
                {ticket.title}
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              type="button"
              onClick={() => setIsPreview((prev) => !prev)}
              title={isPreview ? 'Editar (volver a modo redacción)' : 'Previsualizar Markdown renderizado'}
              aria-label={isPreview ? 'Editar' : 'Previsualizar'}
              style={{
                backgroundColor: isPreview ? '#e0f2fe' : '#ffffff',
                color: isPreview ? 'var(--primary)' : '#475569',
                border: '1px solid #cbd5e1',
                borderRadius: '6px',
                padding: '6px 8px',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                transition: 'all 0.15s ease'
              }}
            >
              {isPreview ? <Edit3 size={15} /> : <Eye size={15} />}
            </button>

            <button
              type="button"
              onClick={onClose}
              title="Minimizar (conserva el texto escrito)"
              aria-label="Minimizar"
              style={{
                background: '#ffffff',
                border: '1px solid #cbd5e1',
                borderRadius: '6px',
                cursor: 'pointer',
                color: '#475569',
                padding: '6px 8px',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'all 0.15s ease'
              }}
            >
              <Minimize2 size={15} />
            </button>
          </div>
        </div>

        <div style={{ padding: '0.65rem 1.5rem', backgroundColor: '#f1f5f9', borderBottom: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.6rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title={selectedFiles.length > 0 ? `Adjuntar más archivos (${selectedFiles.length} seleccionados)` : 'Adjuntar archivos o imágenes'}
              aria-label="Adjuntar archivos"
              style={{
                background: selectedFiles.length > 0 ? '#f0fdf4' : '#ffffff',
                border: selectedFiles.length > 0 ? '1px solid #86efac' : '1px solid #cbd5e1',
                borderRadius: '6px',
                cursor: 'pointer',
                padding: selectedFiles.length > 0 ? '6px 10px' : '6px 8px',
                color: selectedFiles.length > 0 ? '#16a34a' : '#475569',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '4px',
                fontSize: '0.75rem',
                fontWeight: 700,
                transition: 'all 0.15s ease'
              }}
            >
              <Paperclip size={15} />
              {selectedFiles.length > 0 && <span>({selectedFiles.length})</span>}
            </button>
            <button
              type="button"
              onClick={onOpenMdModal}
              title="Ver guía de formato Markdown"
              aria-label="Guía Markdown"
              style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '6px', cursor: 'pointer', color: '#64748b', padding: '6px 8px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
            >
              <HelpCircle size={15} />
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 600 }}>Cambiar estado a:</span>
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value as TicketStatus | 'keep')}
              style={{
                fontSize: '0.75rem',
                fontWeight: 600,
                padding: '4px 10px',
                borderRadius: '6px',
                border: selectedStatus !== 'keep' && selectedStatus !== ticket.status ? '1.5px solid #7c3aed' : '1px solid #cbd5e1',
                backgroundColor: selectedStatus !== 'keep' && selectedStatus !== ticket.status ? '#f5f3ff' : '#ffffff',
                color: selectedStatus !== 'keep' && selectedStatus !== ticket.status ? '#6d28d9' : '#1e293b',
                cursor: 'pointer',
                outline: 'none'
              }}
            >
              <option value="keep">Mantener ({STATUS_CONFIG[ticket.status]?.label || ticket.status})</option>
              <option value="abierto">Abierto (Open)</option>
              {isDev && <option value="en_revision">En Revisión (In Review)</option>}
              {isDev && <option value="requiere_info">Requiere Info (Needs Info)</option>}
              {isDev && <option value="pendiente_despliegue">Pendiente Despliegue (Ready to Deploy)</option>}
              {isDev && <option value="validar_usuario">Validar Usuario (User Validation)</option>}
              {isDev && <option value="backlog">Backlog (Baja prioridad)</option>}
              <option value="resuelto">Resuelto (Resolved)</option>
              {isDev && <option value="cerrado">Cerrado (Closed)</option>}
            </select>
          </div>
        </div>

        {selectedFiles.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', padding: '0.5rem 1.5rem', backgroundColor: '#f8fafc', borderBottom: '1px dashed #cbd5e1' }}>
            {selectedFiles.map((f, i) => (
              <span key={i} style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', backgroundColor: '#ffffff', border: '1px solid #e2e8f0', padding: '3px 8px', borderRadius: '4px', fontSize: '0.72rem', color: '#334155' }}>
                {f.type.startsWith('image/') ? <ImageIcon size={12} color="#0284c7" /> : <FileText size={12} color="#64748b" />}
                <span style={{ maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.name}</span>
                <button type="button" onClick={() => onRemoveFile(i)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#ef4444', padding: '1px', display: 'flex', alignItems: 'center' }}>
                  <X size={12} />
                </button>
              </span>
            ))}
          </div>
        )}

        <div style={{ flex: 1, padding: '1.25rem 1.5rem', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          {isPreview ? (
            <div style={{ flex: 1, overflowY: 'auto', padding: '1.25rem', backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', fontSize: '0.92rem', lineHeight: '1.6' }} className="markdown-body">
              {content.trim() ? (
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{formatMarkdownArrows(content)}</ReactMarkdown>
              ) : (
                <span style={{ color: 'var(--text-muted)' }}>Escribe algo para ver la previsualización...</span>
              )}
            </div>
          ) : (
            <textarea
              ref={expandedTextareaRef}
              placeholder="Escribe aquí tu comentario, respuesta técnica o solución... (Soporta Markdown, arrastrar archivos o pegar imágenes con Ctrl+V)"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                  e.preventDefault();
                  onSend(e);
                  onClose();
                } else if (e.key === 'Escape') {
                  e.preventDefault();
                  onClose();
                }
              }}
              onPaste={onPaste}
              onDragOver={onDragOver}
              onDrop={onDrop}
              style={{
                flex: 1,
                width: '100%',
                padding: '1rem',
                fontSize: '0.95rem',
                fontFamily: 'inherit',
                lineHeight: '1.6',
                border: '1.5px solid #cbd5e1',
                borderRadius: '8px',
                outline: 'none',
                resize: 'none',
                backgroundColor: '#ffffff',
                color: '#0f172a'
              }}
            />
          )}
        </div>

        <div style={{ padding: '0.85rem 1.5rem', backgroundColor: '#ffffff', borderTop: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem' }}>
          <span style={{ fontSize: '0.72rem', color: '#94a3b8' }}>
            Tip: Presiona <kbd style={{ backgroundColor: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '3px', padding: '1px 5px' }}>Ctrl</kbd> + <kbd style={{ backgroundColor: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '3px', padding: '1px 5px' }}>Enter</kbd> para enviar directamente.
          </span>

          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <label
              title="Si está marcado, se guardará el comentario o cambio de estado sin enviar notificación por email"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                fontSize: '0.75rem',
                color: silentNotify ? '#d97706' : '#64748b',
                fontWeight: silentNotify ? 700 : 500,
                cursor: 'pointer',
                userSelect: 'none',
                padding: '4px 8px',
                borderRadius: '5px',
                backgroundColor: silentNotify ? '#fffbeb' : 'transparent',
                border: silentNotify ? '1px solid #fde68a' : '1px solid transparent'
              }}
            >
              <input type="checkbox" checked={silentNotify} onChange={(e) => setSilentNotify(e.target.checked)} style={{ cursor: 'pointer', accentColor: '#d97706' }} />
              <BellOff size={13} color={silentNotify ? '#d97706' : '#94a3b8'} />
              <span>No avisar (sin email)</span>
            </label>

            <button type="button" className="btn btn-secondary" onClick={onClose} style={{ fontSize: '0.85rem', padding: '0.45rem 1rem' }}>
              Cerrar
            </button>

            <button
              type="button"
              disabled={(!content.trim() && selectedFiles.length === 0) || submitting}
              onClick={async (e) => {
                await onSend(e);
                onClose();
              }}
              className="btn btn-primary"
              style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem', padding: '0.45rem 1.25rem' }}
            >
              <Send size={14} />
              {submitting ? 'Enviando...' : selectedStatus !== 'keep' && selectedStatus !== ticket.status ? 'Enviar y Cambiar Estado' : 'Comentar'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
