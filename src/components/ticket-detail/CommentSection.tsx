import React, { useState, useRef, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { BellOff, Edit3, Eye, FileText, Image as ImageIcon, Maximize2, MessageSquare, Paperclip, Send, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useConfirm } from '../../context/ConfirmContext';
import { useToast } from '../../context/ToastContext';
import { Ticket, TicketAttachment, TicketComment, TicketStatus, STATUS_CONFIG } from '../../types/ticket';
import { ticketService } from '../../services/ticketService';
import { ImageLightboxModal, LightboxImage } from '../common/ImageLightboxModal';
import { copyImageToClipboard } from '../../utils/fileUtils';
import { formatMarkdownArrows } from '../../utils/markdownUtils';
import { CommentItemCard } from './CommentItemCard';
import { MarkdownGuideModal } from './MarkdownGuideModal';
import { ExpandedCommentsModal } from './ExpandedCommentsModal';
import { ExpandedCommentEditorModal } from './ExpandedCommentEditorModal';

interface CommentSectionProps {
  ticket: Ticket;
  comments: TicketComment[];
}

export const CommentSection: React.FC<CommentSectionProps> = ({ ticket, comments }) => {
  const { currentUser, isDev } = useAuth();
  const { confirm } = useConfirm();
  const { toast } = useToast();
  const [content, setContent] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<TicketStatus | 'keep'>('keep');
  const [isPreview, setIsPreview] = useState(false);
  const [showMdModal, setShowMdModal] = useState(false);
  const [showExpandedModal, setShowExpandedModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [lightboxImages, setLightboxImages] = useState<LightboxImage[]>([]);
  const [activeImageIndex, setActiveImageIndex] = useState<number | null>(null);
  const [copiedCommentId, setCopiedCommentId] = useState<string | null>(null);
  const [copiedImageKey, setCopiedImageKey] = useState<string | null>(null);
  const [silentNotify, setSilentNotify] = useState(false);
  const [isEditorExpanded, setIsEditorExpanded] = useState(false);

  const commentsEndRef = useRef<HTMLDivElement>(null);
  const expandedCommentsEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const expandedTextareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      const scrollHeight = textareaRef.current.scrollHeight;
      textareaRef.current.style.height = `${Math.min(Math.max(scrollHeight, 72), 320)}px`;
    }
  }, [content]);

  useEffect(() => {
    if (isEditorExpanded) {
      setTimeout(() => expandedTextareaRef.current?.focus(), 50);
    }
  }, [isEditorExpanded]);

  useEffect(() => {
    if (comments.length > 0) {
      commentsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [comments.length]);

  useEffect(() => {
    if (showExpandedModal && comments.length > 0) {
      setTimeout(() => expandedCommentsEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);
    }
  }, [showExpandedModal, comments.length]);

  const handleCopyCommentMd = async (commentId: string, mdContent: string) => {
    try {
      await navigator.clipboard.writeText(mdContent);
      setCopiedCommentId(commentId);
      setTimeout(() => setCopiedCommentId((prev) => (prev === commentId ? null : prev)), 2000);
    } catch (err) {
      console.error('Error copying comment MD:', err);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    const ok = await confirm({
      title: 'Eliminar Comentario',
      message: '¿Estás seguro de que deseas eliminar este comentario? Esta acción no se puede deshacer.',
      confirmText: 'Eliminar',
      cancelText: 'Cancelar',
      type: 'danger'
    });

    if (ok) {
      try {
        await ticketService.deleteComment(ticket.id, commentId);
        toast.success('Comentario eliminado correctamente');
      } catch (err) {
        console.error('Error deleting comment:', err);
        toast.error('No se pudo eliminar el comentario');
      }
    }
  };

  const addFiles = (files: FileList | File[]) => {
    const filesArray = Array.from(files);
    if (filesArray.length > 0) {
      setSelectedFiles((prev) => [...prev, ...filesArray]);
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    if (e.clipboardData && e.clipboardData.files.length > 0) {
      addFiles(e.clipboardData.files);
    }
    if (e.clipboardData) {
      const pastedText = e.clipboardData.getData('text');
      if (pastedText) {
        const lineCount = (pastedText.match(/\n/g) || []).length + 1;
        if (pastedText.length > 500 || lineCount > 6) {
          setIsEditorExpanded(true);
        }
      }
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      addFiles(e.target.files);
      e.target.value = '';
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDraggingOver) setIsDraggingOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.currentTarget.contains(e.relatedTarget as Node)) return;
    setIsDraggingOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      addFiles(e.dataTransfer.files);
    }
  };

  const handleRemoveFile = (index: number) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleOpenLightbox = (commentAttachments: TicketAttachment[], clickedIndex: number) => {
    const images: LightboxImage[] = commentAttachments
      .filter((a) => a.type.startsWith('image/'))
      .map((a) => ({ url: a.url, name: a.name, size: a.size }));

    const clickedAtt = commentAttachments[clickedIndex];
    const targetIdx = clickedAtt ? images.findIndex((img) => img.url === clickedAtt.url) : 0;

    setLightboxImages(images);
    setActiveImageIndex(targetIdx >= 0 ? targetIdx : 0);
  };

  const handleCopyImage = async (e: React.MouseEvent, key: string, imageUrl: string) => {
    e.stopPropagation();
    try {
      await copyImageToClipboard(imageUrl);
      setCopiedImageKey(key);
      toast.success('¡Imagen copiada al portapapeles! Ya puedes pegarla (Ctrl+V)');
      setTimeout(() => setCopiedImageKey(null), 2000);
    } catch (err: any) {
      console.error('Error al copiar imagen al portapapeles:', err);
      toast.error('No se pudo copiar la imagen: ' + (err?.message || 'Error de portapapeles'));
    }
  };

  const handleSend = async (e?: React.FormEvent | React.KeyboardEvent) => {
    if (e) e.preventDefault();
    if (!content.trim() && selectedFiles.length === 0) return;
    if (submitting) return;

    setSubmitting(true);
    try {
      const uploadedAttachments: TicketAttachment[] = [];
      for (const file of selectedFiles) {
        try {
          const res = await ticketService.uploadAttachment(ticket.id, file);
          uploadedAttachments.push({
            id: `att_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
            name: res.name,
            url: res.url,
            storagePath: res.storagePath,
            type: res.type,
            size: res.size
          });
        } catch (uploadErr) {
          console.error('Error uploading comment attachment:', uploadErr);
        }
      }

      const isStatusChanging = selectedStatus !== 'keep' && selectedStatus !== ticket.status;
      let targetStatus = isStatusChanging ? (selectedStatus as TicketStatus) : undefined;

      const isKnownUser =
        (currentUser.email || '').toLowerCase().trim() === 'bladerunner@npr.cl' ||
        (currentUser.email || '').toLowerCase().trim() === 'boss@npr.cl' ||
        currentUser.name?.toLowerCase().includes('ivan') ||
        currentUser.name?.toLowerCase().includes('iván') ||
        currentUser.name?.toLowerCase().includes('julio');
      const authorRole = isKnownUser ? 'user' : currentUser.role;

      if (authorRole === 'user' && !targetStatus && (ticket.status === 'requiere_info' || ticket.status === 'validar_usuario')) {
        targetStatus = 'abierto';
      }

      const newComment: TicketComment = {
        id: `cmt_${Date.now()}`,
        ticketId: ticket.id,
        authorId: currentUser.id,
        authorName: currentUser.name,
        authorEmail: currentUser.email,
        authorRole,
        content: content.trim() || (uploadedAttachments.length > 0 ? '_[Archivos adjuntos]_' : ''),
        attachments: uploadedAttachments.length > 0 ? uploadedAttachments : undefined,
        statusChange: targetStatus ? { from: ticket.status, to: targetStatus } : undefined,
        createdAt: new Date().toISOString()
      };

      await ticketService.addComment(newComment, targetStatus);

      setContent('');
      setSelectedFiles([]);
      setSelectedStatus('keep');
      setSilentNotify(false);
      setIsPreview(false);
    } catch (err) {
      console.error('Error sending comment:', err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      handleSend(e);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--border)', paddingBottom: '0.5rem' }}>
        <h3 style={{ fontSize: '0.9rem', fontWeight: 800, color: 'var(--text-main)', margin: 0, display: 'flex', alignItems: 'center', gap: '6px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
          <MessageSquare size={14} color="var(--primary)" /> Hilo de Conversación ({comments.length})
        </h3>

        {comments.length > 0 && (
          <button
            type="button"
            onClick={() => setShowExpandedModal(true)}
            title="Expandir hilo en modal grande (lectura cómoda)"
            style={{
              border: '1px solid #e2e8f0',
              borderRadius: '6px',
              padding: '3px 8px',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              fontSize: '0.72rem',
              fontWeight: 600,
              color: '#475569',
              cursor: 'pointer',
              backgroundColor: '#f8fafc',
              transition: 'all 0.15s ease'
            }}
          >
            <Maximize2 size={12} />
            <span>Expandir</span>
          </button>
        )}
      </div>

      {/* Comment List */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', maxHeight: '340px', overflowY: 'auto', paddingRight: '0.5rem' }}>
        {comments.length === 0 ? (
          <div style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem', padding: '1.5rem', backgroundColor: '#f8fafc', borderRadius: '8px', border: '1px dashed #e2e8f0' }}>
            No hay comentarios aún. Escribe el primero a continuación.
          </div>
        ) : (
          comments.map((cmt) => (
            <CommentItemCard
              key={cmt.id}
              comment={cmt}
              currentUserId={currentUser.id}
              currentUserEmail={currentUser.email}
              isDev={isDev}
              variant="compact"
              copiedCommentId={copiedCommentId}
              copiedImageKey={copiedImageKey}
              onCopyCommentMd={handleCopyCommentMd}
              onDeleteComment={handleDeleteComment}
              onOpenLightbox={handleOpenLightbox}
              onCopyImage={handleCopyImage}
            />
          ))
        )}
        <div ref={commentsEndRef} />
      </div>

      {/* Markdown & Comment Editor */}
      <form
        onSubmit={handleSend}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', borderTop: '1px solid var(--border)', paddingTop: '0.75rem', position: 'relative' }}
      >
        {isDraggingOver && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              backgroundColor: 'rgba(238, 242, 255, 0.92)',
              border: '2px dashed #6366f1',
              borderRadius: '8px',
              zIndex: 20,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
              color: '#4f46e5',
              pointerEvents: 'none'
            }}
          >
            <Paperclip size={24} style={{ animation: 'bounce 1s infinite' }} />
            <span style={{ fontSize: '0.85rem', fontWeight: 700 }}>
              Suelta los archivos aquí para adjuntarlos al comentario
            </span>
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <button
              type="button"
              onClick={() => setShowMdModal(true)}
              title="Ver guía de formato Markdown"
              style={{ background: 'none', border: '1px solid var(--border)', borderRadius: '4px', cursor: 'pointer', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', padding: '3px 6px', lineHeight: 1 }}
            >
              md
            </button>
            <button
              type="button"
              onClick={() => setIsPreview(!isPreview)}
              title={isPreview ? 'Editar comentario' : 'Previsualizar Markdown'}
              style={{
                background: isPreview ? '#e0f2fe' : 'none',
                border: '1px solid var(--border)',
                borderRadius: '4px',
                cursor: 'pointer',
                padding: '4px 6px',
                color: isPreview ? 'var(--primary)' : 'var(--text-muted)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              {isPreview ? <Edit3 size={13} /> : <Eye size={13} />}
            </button>

            <input type="file" ref={fileInputRef} multiple style={{ display: 'none' }} onChange={handleFileSelect} />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Adjuntar archivo o imagen (también puedes arrastrar archivos o pegar con Ctrl+V)"
              style={{
                background: selectedFiles.length > 0 ? '#f0fdf4' : 'none',
                border: selectedFiles.length > 0 ? '1px solid #86efac' : '1px solid var(--border)',
                borderRadius: '4px',
                cursor: 'pointer',
                padding: '3px 7px',
                color: selectedFiles.length > 0 ? '#16a34a' : 'var(--text-muted)',
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
                fontSize: '0.75rem',
                fontWeight: 600
              }}
            >
              <Paperclip size={13} />
              <span>Adjuntar{selectedFiles.length > 0 ? ` (${selectedFiles.length})` : ''}</span>
            </button>

            <button
              type="button"
              onClick={() => setIsEditorExpanded(true)}
              title="Expandir área de redacción a vista amplia"
              style={{ background: 'none', border: '1px solid var(--border)', borderRadius: '4px', cursor: 'pointer', padding: '4px 6px', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
            >
              <Maximize2 size={13} />
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <span style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 600 }}>Cambiar estado a:</span>
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value as TicketStatus | 'keep')}
              style={{
                fontSize: '0.75rem',
                fontWeight: 600,
                padding: '3px 8px',
                borderRadius: '6px',
                border: selectedStatus !== 'keep' && selectedStatus !== ticket.status ? '1px solid #7c3aed' : '1px solid var(--border)',
                backgroundColor: selectedStatus !== 'keep' && selectedStatus !== ticket.status ? '#f5f3ff' : '#ffffff',
                color: selectedStatus !== 'keep' && selectedStatus !== ticket.status ? '#6d28d9' : 'var(--text-main)',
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
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', padding: '0.4rem', backgroundColor: '#f8fafc', borderRadius: '6px', border: '1px dashed #cbd5e1' }}>
            {selectedFiles.map((f, i) => (
              <span key={i} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', backgroundColor: '#ffffff', border: '1px solid #e2e8f0', padding: '2px 6px', borderRadius: '4px', fontSize: '0.7rem', color: '#334155' }}>
                {f.type.startsWith('image/') ? <ImageIcon size={11} color="#0284c7" /> : <FileText size={11} color="#64748b" />}
                <span style={{ maxWidth: '140px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.name}</span>
                <button type="button" onClick={() => handleRemoveFile(i)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#ef4444', padding: '1px', display: 'flex', alignItems: 'center' }}>
                  <X size={11} />
                </button>
              </span>
            ))}
          </div>
        )}

        {isPreview ? (
          <div style={{ minHeight: '80px', maxHeight: '240px', overflowY: 'auto', padding: '0.75rem', backgroundColor: '#f8fafc', border: '1px solid var(--border)', borderRadius: '6px', fontSize: '0.85rem' }} className="markdown-body">
            {content.trim() ? (
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{formatMarkdownArrows(content)}</ReactMarkdown>
            ) : (
              <span style={{ color: 'var(--text-muted)' }}>Escribe algo para ver la previsualización...</span>
            )}
          </div>
        ) : (
          <textarea
            ref={textareaRef}
            className="form-textarea"
            rows={3}
            placeholder="Escribe un comentario, resolución o respuesta... (Arrastra archivos o pega con Ctrl+V)"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            onKeyDown={handleKeyDown}
            onPaste={handlePaste}
            style={{ resize: 'none', overflowY: 'auto', minHeight: '72px', maxHeight: '320px', transition: 'border-color 0.15s ease' }}
          />
        )}

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
          <span style={{ fontSize: '0.7rem', color: '#94a3b8' }}>
            Tip: Presiona <kbd style={{ backgroundColor: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '3px', padding: '1px 4px', fontSize: '0.65rem' }}>Ctrl</kbd> + <kbd style={{ backgroundColor: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '3px', padding: '1px 4px', fontSize: '0.65rem' }}>Enter</kbd> para enviar
          </span>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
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
                padding: '3px 7px',
                borderRadius: '5px',
                backgroundColor: silentNotify ? '#fffbeb' : 'transparent',
                border: silentNotify ? '1px solid #fde68a' : '1px solid transparent'
              }}
            >
              <input type="checkbox" checked={silentNotify} onChange={(e) => setSilentNotify(e.target.checked)} style={{ cursor: 'pointer', accentColor: '#d97706' }} />
              <BellOff size={13} color={silentNotify ? '#d97706' : '#94a3b8'} />
              <span>No avisar (sin email)</span>
            </label>

            <button
              type="submit"
              disabled={(!content.trim() && selectedFiles.length === 0) || submitting}
              className="btn btn-primary"
              style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.85rem', padding: '0.4rem 1.1rem' }}
            >
              <Send size={14} />
              {submitting ? 'Enviando...' : selectedStatus !== 'keep' && selectedStatus !== ticket.status ? 'Enviar y Cambiar Estado' : 'Comentar'}
            </button>
          </div>
        </div>
      </form>

      {activeImageIndex !== null && lightboxImages.length > 0 && (
        <ImageLightboxModal
          images={lightboxImages}
          currentIndex={activeImageIndex}
          onNavigate={setActiveImageIndex}
          onClose={() => setActiveImageIndex(null)}
        />
      )}

      {showMdModal && <MarkdownGuideModal onClose={() => setShowMdModal(false)} />}

      {showExpandedModal && (
        <ExpandedCommentsModal
          ticket={ticket}
          comments={comments}
          currentUserId={currentUser.id}
          currentUserEmail={currentUser.email}
          isDev={isDev}
          copiedCommentId={copiedCommentId}
          copiedImageKey={copiedImageKey}
          expandedCommentsEndRef={expandedCommentsEndRef}
          onClose={() => setShowExpandedModal(false)}
          onCopyCommentMd={handleCopyCommentMd}
          onDeleteComment={handleDeleteComment}
          onOpenLightbox={handleOpenLightbox}
          onCopyImage={handleCopyImage}
        />
      )}

      {isEditorExpanded && (
        <ExpandedCommentEditorModal
          ticket={ticket}
          content={content}
          setContent={setContent}
          selectedStatus={selectedStatus}
          setSelectedStatus={setSelectedStatus}
          isPreview={isPreview}
          setIsPreview={setIsPreview}
          isDev={isDev}
          selectedFiles={selectedFiles}
          isDraggingOver={isDraggingOver}
          silentNotify={silentNotify}
          setSilentNotify={setSilentNotify}
          submitting={submitting}
          fileInputRef={fileInputRef}
          expandedTextareaRef={expandedTextareaRef}
          onClose={() => setIsEditorExpanded(false)}
          onOpenMdModal={() => setShowMdModal(true)}
          onRemoveFile={handleRemoveFile}
          onPaste={handlePaste}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onSend={handleSend}
        />
      )}
    </div>
  );
};
