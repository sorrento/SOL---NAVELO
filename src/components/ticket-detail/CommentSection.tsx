import React, { useState, useRef, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { 
  Send, 
  Eye, 
  Edit3, 
  MessageSquare, 
  Code, 
  User, 
  X, 
  Paperclip, 
  FileText, 
  Image as ImageIcon, 
  Download, 
  ArrowRight,
  Sparkles,
  CheckCircle2,
  ZoomIn,
  Copy,
  Check,
  Trash2,
  Maximize2,
  Minimize2,
  BellOff,
  HelpCircle
} from 'lucide-react';

import { useAuth } from '../../context/AuthContext';
import { useConfirm } from '../../context/ConfirmContext';
import { useToast } from '../../context/ToastContext';
import { TicketComment, TicketAttachment, TicketStatus, STATUS_CONFIG } from '../../types/ticket';
import { ticketService } from '../../services/ticketService';
import { emailService } from '../../services/emailService';
import { Ticket } from '../../types/ticket';
import { ImageLightboxModal, LightboxImage } from '../common/ImageLightboxModal';
import { renderStatusIcon } from '../../utils/statusIcons';
import { getFileTypeInfo, downloadFileCleanly, copyImageToClipboard } from '../../utils/fileUtils';
import { formatMarkdownArrows } from '../../utils/markdownUtils';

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

  // Auto-ajustar altura del textarea en línea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      const scrollHeight = textareaRef.current.scrollHeight;
      textareaRef.current.style.height = `${Math.min(Math.max(scrollHeight, 72), 320)}px`;
    }
  }, [content]);

  // Focus en el editor expandido al abrirse
  useEffect(() => {
    if (isEditorExpanded) {
      setTimeout(() => {
        expandedTextareaRef.current?.focus();
      }, 50);
    }
  }, [isEditorExpanded]);

  // Auto-scroll al último comentario de entrada o al añadir uno nuevo
  useEffect(() => {
    if (comments.length > 0) {
      commentsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [comments.length]);

  // Auto-scroll al abrir la modal grande
  useEffect(() => {
    if (showExpandedModal && comments.length > 0) {
      setTimeout(() => {
        expandedCommentsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 50);
    }
  }, [showExpandedModal]);

  const handleCopyCommentMd = async (commentId: string, mdContent: string) => {
    try {
      await navigator.clipboard.writeText(mdContent);
      setCopiedCommentId(commentId);
      setTimeout(() => {
        setCopiedCommentId(prev => (prev === commentId ? null : prev));
      }, 2000);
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
      setSelectedFiles(prev => [...prev, ...filesArray]);
    }
  };

  // Handle image and text paste from clipboard
  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    if (e.clipboardData && e.clipboardData.files.length > 0) {
      addFiles(e.clipboardData.files);
    }
    // Auto-expand to large modal if pasted text is long (>500 chars or >6 lines)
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
    // Only deactivate if leaving the container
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
    setSelectedFiles(prev => prev.filter((_, i) => i !== index));
  };

  const handleOpenLightbox = (commentAttachments: TicketAttachment[], clickedIndex: number) => {
    const images: LightboxImage[] = commentAttachments
      .filter(a => a.type.startsWith('image/'))
      .map(a => ({ url: a.url, name: a.name, size: a.size }));
    
    const clickedAtt = commentAttachments[clickedIndex];
    const targetIdx = clickedAtt
      ? images.findIndex(img => img.url === clickedAtt.url)
      : 0;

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
      // 1. Upload any selected attachments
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

      // Si es un cliente conocido (Iván, Julio, etc.), asegurar rol 'user'
      const isKnownUser = (currentUser.email || '').toLowerCase().trim() === 'bladerunner@npr.cl' ||
                          (currentUser.email || '').toLowerCase().trim() === 'boss@npr.cl' ||
                          currentUser.name?.toLowerCase().includes('ivan') ||
                          currentUser.name?.toLowerCase().includes('iván') ||
                          currentUser.name?.toLowerCase().includes('julio');
      const authorRole = isKnownUser ? 'user' : currentUser.role;

      // Si un usuario comenta en un ticket en Needs Info o User Validation sin cambiar estado manualmente,
      // mover automáticamente el ticket a Open ('abierto')
      if (
        authorRole === 'user' &&
        !targetStatus &&
        (ticket.status === 'requiere_info' || ticket.status === 'validar_usuario')
      ) {
        targetStatus = 'abierto';
      }

      const newComment: TicketComment = {
        id: `cmt_${Date.now()}`,
        ticketId: ticket.id,
        authorId: currentUser.id,
        authorName: currentUser.name,
        authorEmail: currentUser.email,
        authorRole: authorRole,
        content: content.trim() || (uploadedAttachments.length > 0 ? '_[Archivos adjuntos]_' : ''),
        attachments: uploadedAttachments.length > 0 ? uploadedAttachments : undefined,
        statusChange: targetStatus ? { from: ticket.status, to: targetStatus } : undefined,
        createdAt: new Date().toISOString()
      };

      // 2. Save comment (and optionally update status atomically)
      await ticketService.addComment(newComment, targetStatus);
      if (!silentNotify) {
        await emailService.notifyNewComment(ticket, newComment);
      }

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
              background: 'none',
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
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = '#ffffff';
              e.currentTarget.style.borderColor = '#cbd5e1';
              e.currentTarget.style.color = '#0284c7';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = '#f8fafc';
              e.currentTarget.style.borderColor = '#e2e8f0';
              e.currentTarget.style.color = '#475569';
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
          comments.map((cmt) => {
            const isMe = cmt.authorId === currentUser.id;
            const hasStatusChange = Boolean(cmt.statusChange);
            const isDevComment = cmt.authorRole === 'dev' &&
              ((cmt.authorEmail || '').toLowerCase().trim() === 'brain@npr.cl' ||
               (!cmt.authorEmail && !cmt.authorName?.toLowerCase().includes('julio') && !cmt.authorName?.toLowerCase().includes('iván') && !cmt.authorName?.toLowerCase().includes('ivan')));

            return (
              <div
                key={cmt.id}
                  style={{
                    padding: '0.75rem 1rem',
                    borderRadius: '8px',
                    backgroundColor: isDevComment ? '#f5f3ff' : '#f8fafc',
                    border: `1px solid ${isDevComment ? '#ddd6fe' : '#e2e8f0'}`,
                    alignSelf: isMe ? 'flex-end' : 'flex-start',
                    maxWidth: '92%',
                    width: 'fit-content',
                    minWidth: '260px'
                  }}
                >
                  {/* Header */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem', gap: '1rem', flexWrap: 'wrap' }}>
                    <span style={{ fontWeight: 700, fontSize: '0.8rem', color: isDevComment ? '#6d28d9' : '#0369a1', display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <User size={12} /> {cmt.authorName} {isMe ? '(Tú)' : ''}
                      <span style={{
                        fontSize: '0.65rem',
                        fontWeight: 800,
                        backgroundColor: isDevComment ? '#ede9fe' : '#e0f2fe',
                        color: isDevComment ? '#5b21b6' : '#0369a1',
                        padding: '1px 5px',
                        borderRadius: '3px',
                        textTransform: 'uppercase'
                      }}>
                        {isDevComment ? 'DEV' : 'USUARIO'}
                      </span>
                    </span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{ fontSize: '0.7rem', color: '#94a3b8' }}>
                        {new Date(cmt.createdAt).toLocaleDateString()} {new Date(cmt.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopyCommentMd(cmt.id, cmt.content)}
                        title="Copiar contenido Markdown del comentario"
                        style={{
                          background: 'none',
                          border: 'none',
                          color: copiedCommentId === cmt.id ? '#16a34a' : '#94a3b8',
                          cursor: 'pointer',
                          padding: '2px 4px',
                          borderRadius: '4px',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '3px',
                          fontSize: '0.68rem',
                          fontWeight: 600,
                          transition: 'all 0.15s ease'
                        }}
                        onMouseEnter={(e) => {
                          if (copiedCommentId !== cmt.id) {
                            e.currentTarget.style.color = '#475569';
                            e.currentTarget.style.backgroundColor = 'rgba(0,0,0,0.04)';
                          }
                        }}
                        onMouseLeave={(e) => {
                          if (copiedCommentId !== cmt.id) {
                            e.currentTarget.style.color = '#94a3b8';
                            e.currentTarget.style.backgroundColor = 'transparent';
                          }
                        }}
                      >
                        {copiedCommentId === cmt.id ? (
                          <>
                            <Check size={11} color="#16a34a" />
                            <span>Copiado</span>
                          </>
                        ) : (
                          <>
                            <Copy size={11} />
                            <span>MD</span>
                          </>
                        )}
                      </button>

                      {/* Botón borrar comentario propio (o dev) */}
                      {(isMe || (currentUser?.email && cmt.authorEmail && currentUser.email.toLowerCase() === cmt.authorEmail.toLowerCase()) || isDev) && (
                        <button
                          type="button"
                          onClick={() => handleDeleteComment(cmt.id)}
                          title="Eliminar este comentario"
                          style={{
                            background: 'none',
                            border: 'none',
                            color: '#cbd5e1',
                            cursor: 'pointer',
                            padding: '2px 4px',
                            borderRadius: '4px',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            transition: 'all 0.15s ease'
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.color = '#ef4444';
                            e.currentTarget.style.backgroundColor = '#fee2e2';
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.color = '#cbd5e1';
                            e.currentTarget.style.backgroundColor = 'transparent';
                          }}
                        >
                          <Trash2 size={11} />
                        </button>
                      )}
                    </div>
                  </div>

                {/* Status Change Badge inside comment */}
                {hasStatusChange && cmt.statusChange && (
                  <div style={{
                    margin: '0.35rem 0 0.5rem 0',
                    padding: '0.35rem 0.6rem',
                    backgroundColor: '#ffffff',
                    border: '1px solid #ddd6fe',
                    borderRadius: '6px',
                    fontSize: '0.75rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    color: '#475569'
                  }}>
                    <span style={{ textDecoration: 'line-through', color: '#94a3b8' }}>
                      {STATUS_CONFIG[cmt.statusChange.from]?.label || cmt.statusChange.from}
                    </span>
                    <ArrowRight size={12} color="#7c3aed" />
                    <span style={{
                      fontWeight: 700,
                      color: STATUS_CONFIG[cmt.statusChange.to]?.color || '#7c3aed',
                      backgroundColor: STATUS_CONFIG[cmt.statusChange.to]?.bg || '#f5f3ff',
                      padding: '1px 6px',
                      borderRadius: '4px',
                      border: `1px solid ${STATUS_CONFIG[cmt.statusChange.to]?.border || '#ddd6fe'}`,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '3px'
                    }}>
                      {renderStatusIcon(cmt.statusChange.to, 11)}
                      {STATUS_CONFIG[cmt.statusChange.to]?.label || cmt.statusChange.to}
                    </span>
                  </div>
                )}

                {/* Comment Markdown Body */}
                <div className="markdown-body" style={{ fontSize: '0.85rem', lineHeight: '1.45', wordBreak: 'break-word' }}>
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                    {formatMarkdownArrows(cmt.content)}
                  </ReactMarkdown>
                </div>

                {/* Comment Attachments */}
                {cmt.attachments && cmt.attachments.length > 0 && (
                  <div style={{ marginTop: '0.6rem', borderTop: '1px solid rgba(0,0,0,0.06)', paddingTop: '0.5rem', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                    <div style={{ fontSize: '0.7rem', fontWeight: 700, color: '#64748b', display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <Paperclip size={11} /> Adjuntos ({cmt.attachments.length}):
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                      {cmt.attachments.map((att, attIdx) => {
                        const isImage = att.type.startsWith('image/');
                        if (isImage) {
                          const itemKey = `${cmt.id || 'cmt'}_${att.id || attIdx}`;
                          const isCopied = copiedImageKey === itemKey;
                          return (
                            <div
                              key={att.id || attIdx}
                              onClick={() => handleOpenLightbox(cmt.attachments!, attIdx)}
                              style={{
                                width: '70px',
                                height: '70px',
                                borderRadius: '6px',
                                overflow: 'hidden',
                                border: '1px solid #cbd5e1',
                                position: 'relative',
                                cursor: 'pointer',
                                backgroundColor: '#0f172a'
                              }}
                              title="Click para ampliar"
                            >
                              <img
                                src={att.url}
                                alt={att.name}
                                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                              />
                              <div
                                style={{
                                  position: 'absolute',
                                  inset: 0,
                                  backgroundColor: 'rgba(0,0,0,0.3)',
                                  display: 'flex',
                                  flexDirection: 'column',
                                  justifyContent: 'space-between',
                                  padding: '4px',
                                  opacity: 0,
                                  transition: 'opacity 0.15s'
                                }}
                                onMouseEnter={(e) => (e.currentTarget.style.opacity = '1')}
                                onMouseLeave={(e) => (e.currentTarget.style.opacity = '0')}
                              >
                                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '4px' }}>
                                  <button
                                    type="button"
                                    onClick={(e) => handleCopyImage(e, itemKey, att.url)}
                                    title="Copiar imagen al portapapeles"
                                    style={{
                                      backgroundColor: isCopied ? 'rgba(34, 197, 94, 0.9)' : 'rgba(255, 255, 255, 0.25)',
                                      color: 'white',
                                      border: 'none',
                                      padding: '3px',
                                      borderRadius: '4px',
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      cursor: 'pointer',
                                      transition: 'background-color 0.15s'
                                    }}
                                    onMouseEnter={(e) => {
                                      if (!isCopied) e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.45)';
                                    }}
                                    onMouseLeave={(e) => {
                                      if (!isCopied) e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.25)';
                                    }}
                                  >
                                    {isCopied ? <Check size={12} /> : <Copy size={12} />}
                                  </button>
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', paddingBottom: '2px' }}>
                                  <ZoomIn size={14} color="#ffffff" />
                                </div>
                              </div>
                            </div>
                          );
                        }

                        const fileInfo = getFileTypeInfo(att.name, att.type);
                        const FileIconComponent = fileInfo.icon;

                        return (
                          <button
                            key={att.id || attIdx}
                            type="button"
                            onClick={() => downloadFileCleanly(att.url, att.name)}
                            title={`Descargar ${att.name}`}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '6px',
                              padding: '0.3rem 0.6rem',
                              backgroundColor: fileInfo.bgLight,
                              border: `1px solid ${fileInfo.color}35`,
                              borderRadius: '6px',
                              fontSize: '0.75rem',
                              color: '#1e293b',
                              cursor: 'pointer',
                              maxWidth: '220px',
                              transition: 'all 0.15s ease'
                            }}
                            onMouseEnter={(e) => {
                              e.currentTarget.style.borderColor = fileInfo.color;
                              e.currentTarget.style.boxShadow = '0 1px 4px rgba(0,0,0,0.06)';
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.borderColor = `${fileInfo.color}35`;
                              e.currentTarget.style.boxShadow = 'none';
                            }}
                          >
                            <FileIconComponent size={14} color={fileInfo.color} strokeWidth={2} style={{ flexShrink: 0 }} />
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: 600, fontSize: '0.72rem' }}>
                              {att.name}
                            </span>
                            <Download size={11} color={fileInfo.color} style={{ flexShrink: 0, marginLeft: 'auto' }} />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
        <div ref={commentsEndRef} />
      </div>

      {/* Markdown & Comment Editor */}
      <form 
        onSubmit={handleSend} 
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        style={{ 
          display: 'flex', 
          flexDirection: 'column', 
          gap: '0.5rem', 
          borderTop: '1px solid var(--border)', 
          paddingTop: '0.75rem',
          position: 'relative'
        }}
      >
        {/* Drag & Drop Visual Overlay when dragging files over the comment area */}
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

        {/* Editor Controls Bar */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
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
                padding: '3px 6px',
                lineHeight: 1,
                transition: 'all 0.15s ease'
              }}
            >
              md
            </button>
            <button
              type="button"
              onClick={() => setIsPreview(!isPreview)}
              title={isPreview ? "Editar comentario" : "Previsualizar Markdown"}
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
              {isPreview ? <Edit3 size={13} /> : <Eye size={13} />}
            </button>

            {/* Attach File Button */}
            <input
              type="file"
              ref={fileInputRef}
              multiple
              style={{ display: 'none' }}
              onChange={handleFileSelect}
            />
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
                fontWeight: 600,
                transition: 'all 0.15s ease'
              }}
            >
              <Paperclip size={13} />
              <span>Adjuntar{selectedFiles.length > 0 ? ` (${selectedFiles.length})` : ''}</span>
            </button>

            {/* Expand Editor Button */}
            <button
              type="button"
              onClick={() => setIsEditorExpanded(true)}
              title="Expandir área de redacción a vista amplia"
              style={{
                background: 'none',
                border: '1px solid var(--border)',
                borderRadius: '4px',
                cursor: 'pointer',
                padding: '4px 6px',
                color: 'var(--text-muted)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'all 0.15s ease'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.color = 'var(--primary)';
                e.currentTarget.style.backgroundColor = '#f1f5f9';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.color = 'var(--text-muted)';
                e.currentTarget.style.backgroundColor = 'transparent';
              }}
            >
              <Maximize2 size={13} />
            </button>
          </div>

          {/* Quick status change dropdown with comment */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <span style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 600 }}>
              Cambiar estado a:
            </span>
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

        {/* Selected files preview chips */}
        {selectedFiles.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', padding: '0.4rem', backgroundColor: '#f8fafc', borderRadius: '6px', border: '1px dashed #cbd5e1' }}>
            {selectedFiles.map((f, i) => (
              <span
                key={i}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  backgroundColor: '#ffffff',
                  border: '1px solid #e2e8f0',
                  padding: '2px 6px',
                  borderRadius: '4px',
                  fontSize: '0.7rem',
                  color: '#334155'
                }}
              >
                {f.type.startsWith('image/') ? <ImageIcon size={11} color="#0284c7" /> : <FileText size={11} color="#64748b" />}
                <span style={{ maxWidth: '140px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {f.name}
                </span>
                <button
                  type="button"
                  onClick={() => handleRemoveFile(i)}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#ef4444', padding: '1px', display: 'flex', alignItems: 'center' }}
                >
                  <X size={11} />
                </button>
              </span>
            ))}
          </div>
        )}

        {/* Textarea or Markdown Preview */}
        {isPreview ? (
          <div style={{
            minHeight: '80px',
            maxHeight: '240px',
            overflowY: 'auto',
            padding: '0.75rem',
            backgroundColor: '#f8fafc',
            border: '1px solid var(--border)',
            borderRadius: '6px',
            fontSize: '0.85rem'
          }} className="markdown-body">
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
            onChange={(e) => {
              setContent(e.target.value);
            }}
            onKeyDown={handleKeyDown}
            onPaste={handlePaste}
            style={{
              resize: 'none',
              overflowY: 'auto',
              minHeight: '72px',
              maxHeight: '320px',
              transition: 'border-color 0.15s ease'
            }}
          />
        )}

        {/* Action Footer with Shortcut Tip & Submit Button */}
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
                border: silentNotify ? '1px solid #fde68a' : '1px solid transparent',
                transition: 'all 0.15s ease'
              }}
            >
              <input
                type="checkbox"
                checked={silentNotify}
                onChange={(e) => setSilentNotify(e.target.checked)}
                style={{ cursor: 'pointer', accentColor: '#d97706' }}
              />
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

      {/* Lightbox Modal for Comment Images */}
      {activeImageIndex !== null && lightboxImages.length > 0 && (
        <ImageLightboxModal
          images={lightboxImages}
          currentIndex={activeImageIndex}
          onNavigate={setActiveImageIndex}
          onClose={() => setActiveImageIndex(null)}
        />
      )}

      {/* Markdown Guide Modal */}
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
            {/* Header */}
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
                  Guía de Formato Markdown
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

            {/* Content / Examples */}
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
                <div><code style={{ backgroundColor: '#f1f5f9', padding: '2px 5px', borderRadius: '4px', fontSize: '0.8rem' }}>- Lista</code></div>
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

            {/* Footer */}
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

      {/* Modal Grande para Lectura Expandida de Comentarios */}
      {showExpandedModal && (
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
          onClick={() => setShowExpandedModal(false)}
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
            {/* Header de la Modal Grande */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '1rem 1.5rem',
              borderBottom: '1px solid #e2e8f0',
              backgroundColor: '#f8fafc'
            }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <MessageSquare size={18} color="var(--primary)" />
                  <h3 style={{ fontSize: '1.1rem', fontWeight: 800, margin: 0, color: '#0f172a' }}>
                    Hilo de Conversación ({comments.length})
                  </h3>
                  {ticket.companyName && (
                    <span style={{
                      backgroundColor: '#0f172a',
                      color: '#ffffff',
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      padding: '2px 8px',
                      borderRadius: '4px'
                    }}>
                      {ticket.companyName}
                    </span>
                  )}
                  <span style={{ color: '#94a3b8', fontSize: '0.8rem', fontFamily: 'monospace' }}>
                    #{ticket.id}
                  </span>
                </div>
                <div style={{ fontSize: '0.8rem', color: '#64748b', marginTop: '2px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '650px' }}>
                  {ticket.title}
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <button
                  type="button"
                  onClick={() => setShowExpandedModal(false)}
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
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = '#f1f5f9';
                    e.currentTarget.style.color = '#0f172a';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = '#ffffff';
                    e.currentTarget.style.color = '#475569';
                  }}
                >
                  <Minimize2 size={14} />
                  <span>Cerrar</span>
                </button>
              </div>
            </div>

            {/* Cuerpo de Comentarios en Modal Grande */}
            <div style={{
              flex: 1,
              overflowY: 'auto',
              padding: '1.5rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '1rem',
              backgroundColor: '#f8fafc'
            }}>
              {comments.map((cmt) => {
                const isMe = cmt.authorId === currentUser.id;
                const hasStatusChange = Boolean(cmt.statusChange);
                const isDevComment = cmt.authorRole === 'dev' &&
                  ((cmt.authorEmail || '').toLowerCase().trim() === 'brain@npr.cl' ||
                   (!cmt.authorEmail && !cmt.authorName?.toLowerCase().includes('julio') && !cmt.authorName?.toLowerCase().includes('iván') && !cmt.authorName?.toLowerCase().includes('ivan')));

                return (
                  <div
                    key={cmt.id}
                    style={{
                      padding: '1rem 1.25rem',
                      borderRadius: '10px',
                      backgroundColor: isDevComment ? '#ffffff' : '#ffffff',
                      border: `1px solid ${isDevComment ? '#ddd6fe' : '#e2e8f0'}`,
                      borderLeft: `4px solid ${isDevComment ? '#7c3aed' : '#0284c7'}`,
                      boxShadow: '0 1px 3px rgba(0, 0, 0, 0.04)',
                      width: '100%',
                      boxSizing: 'border-box'
                    }}
                  >
                    {/* Header del comentario */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem', flexWrap: 'wrap', gap: '8px' }}>
                      <span style={{ fontWeight: 700, fontSize: '0.85rem', color: isDevComment ? '#6d28d9' : '#0369a1', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <User size={14} /> {cmt.authorName} {isMe ? '(Tú)' : ''}
                        <span style={{
                          fontSize: '0.68rem',
                          fontWeight: 800,
                          backgroundColor: isDevComment ? '#ede9fe' : '#e0f2fe',
                          color: isDevComment ? '#5b21b6' : '#0369a1',
                          padding: '2px 6px',
                          borderRadius: '4px',
                          textTransform: 'uppercase'
                        }}>
                          {isDevComment ? 'DEV' : 'USUARIO'}
                        </span>
                      </span>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <span style={{ fontSize: '0.72rem', color: '#94a3b8' }}>
                          {new Date(cmt.createdAt).toLocaleDateString()} {new Date(cmt.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                        
                        <button
                          type="button"
                          onClick={() => handleCopyCommentMd(cmt.id, cmt.content)}
                          title="Copiar contenido Markdown del comentario"
                          style={{
                            background: '#f1f5f9',
                            border: '1px solid #e2e8f0',
                            color: copiedCommentId === cmt.id ? '#16a34a' : '#64748b',
                            cursor: 'pointer',
                            padding: '3px 7px',
                            borderRadius: '4px',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            fontSize: '0.7rem',
                            fontWeight: 600,
                            transition: 'all 0.15s ease'
                          }}
                        >
                          {copiedCommentId === cmt.id ? (
                            <>
                              <Check size={12} color="#16a34a" />
                              <span>Copiado</span>
                            </>
                          ) : (
                            <>
                              <Copy size={12} />
                              <span>Copiar MD</span>
                            </>
                          )}
                        </button>

                        {(isMe || (currentUser?.email && cmt.authorEmail && currentUser.email.toLowerCase() === cmt.authorEmail.toLowerCase()) || isDev) && (
                          <button
                            type="button"
                            onClick={() => handleDeleteComment(cmt.id)}
                            title="Eliminar este comentario"
                            style={{
                              background: 'none',
                              border: 'none',
                              color: '#cbd5e1',
                              cursor: 'pointer',
                              padding: '3px',
                              borderRadius: '4px',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              transition: 'all 0.15s ease'
                            }}
                            onMouseEnter={(e) => {
                              e.currentTarget.style.color = '#ef4444';
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.color = '#cbd5e1';
                            }}
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Cambio de estado si lo hubo */}
                    {hasStatusChange && cmt.statusChange && (
                      <div style={{
                        margin: '0.4rem 0 0.6rem 0',
                        padding: '0.4rem 0.75rem',
                        backgroundColor: '#f8fafc',
                        border: '1px solid #ddd6fe',
                        borderRadius: '6px',
                        fontSize: '0.78rem',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        color: '#475569'
                      }}>
                        <span style={{ textDecoration: 'line-through', color: '#94a3b8' }}>
                          {STATUS_CONFIG[cmt.statusChange.from]?.label || cmt.statusChange.from}
                        </span>
                        <ArrowRight size={13} color="#7c3aed" />
                        <span style={{
                          fontWeight: 700,
                          color: STATUS_CONFIG[cmt.statusChange.to]?.color || '#7c3aed',
                          backgroundColor: STATUS_CONFIG[cmt.statusChange.to]?.bg || '#f5f3ff',
                          padding: '2px 8px',
                          borderRadius: '4px',
                          border: `1px solid ${STATUS_CONFIG[cmt.statusChange.to]?.border || '#ddd6fe'}`,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px'
                        }}>
                          {renderStatusIcon(cmt.statusChange.to, 12)}
                          {STATUS_CONFIG[cmt.statusChange.to]?.label || cmt.statusChange.to}
                        </span>
                      </div>
                    )}

                    {/* Contenido Markdown con tipografía amplia y cómoda */}
                    <div className="markdown-body" style={{ fontSize: '0.92rem', lineHeight: '1.6', wordBreak: 'break-word', color: '#1e293b' }}>
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>
                        {formatMarkdownArrows(cmt.content)}
                      </ReactMarkdown>
                    </div>

                    {/* Adjuntos en modal grande */}
                    {cmt.attachments && cmt.attachments.length > 0 && (
                      <div style={{ marginTop: '0.8rem', borderTop: '1px solid #f1f5f9', paddingTop: '0.65rem' }}>
                        <div style={{ fontSize: '0.74rem', fontWeight: 700, color: '#64748b', display: 'flex', alignItems: 'center', gap: '4px', marginBottom: '0.4rem' }}>
                          <Paperclip size={12} /> Adjuntos ({cmt.attachments.length}):
                        </div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                          {cmt.attachments.map((att, attIdx) => {
                            const isImage = att.type.startsWith('image/');
                            if (isImage) {
                              const itemKey = `exp_${cmt.id || 'cmt'}_${att.id || attIdx}`;
                              const isCopied = copiedImageKey === itemKey;
                              return (
                                <div
                                  key={att.id || attIdx}
                                  onClick={() => handleOpenLightbox(cmt.attachments!, attIdx)}
                                  style={{
                                    width: '90px',
                                    height: '90px',
                                    borderRadius: '8px',
                                    overflow: 'hidden',
                                    border: '1px solid #cbd5e1',
                                    position: 'relative',
                                    cursor: 'pointer',
                                    backgroundColor: '#0f172a'
                                  }}
                                  title="Click para ampliar"
                                >
                                  <img
                                    src={att.url}
                                    alt={att.name}
                                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                  />
                                  <div
                                    style={{
                                      position: 'absolute',
                                      inset: 0,
                                      backgroundColor: 'rgba(0,0,0,0.3)',
                                      display: 'flex',
                                      flexDirection: 'column',
                                      justifyContent: 'space-between',
                                      padding: '5px',
                                      opacity: 0,
                                      transition: 'opacity 0.15s'
                                    }}
                                    onMouseEnter={(e) => (e.currentTarget.style.opacity = '1')}
                                    onMouseLeave={(e) => (e.currentTarget.style.opacity = '0')}
                                  >
                                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '4px' }}>
                                      <button
                                        type="button"
                                        onClick={(e) => handleCopyImage(e, itemKey, att.url)}
                                        title="Copiar imagen al portapapeles"
                                        style={{
                                          backgroundColor: isCopied ? 'rgba(34, 197, 94, 0.9)' : 'rgba(255, 255, 255, 0.25)',
                                          color: 'white',
                                          border: 'none',
                                          padding: '4px',
                                          borderRadius: '4px',
                                          display: 'flex',
                                          alignItems: 'center',
                                          justifyContent: 'center',
                                          cursor: 'pointer',
                                          transition: 'background-color 0.15s'
                                        }}
                                        onMouseEnter={(e) => {
                                          if (!isCopied) e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.45)';
                                        }}
                                        onMouseLeave={(e) => {
                                          if (!isCopied) e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.25)';
                                        }}
                                      >
                                        {isCopied ? <Check size={13} /> : <Copy size={13} />}
                                      </button>
                                    </div>
                                    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', paddingBottom: '3px' }}>
                                      <ZoomIn size={16} color="#ffffff" />
                                    </div>
                                  </div>
                                </div>
                              );
                            }

                            const fileInfo = getFileTypeInfo(att.name, att.type);
                            const FileIconComponent = fileInfo.icon;

                            return (
                              <button
                                key={att.id || attIdx}
                                type="button"
                                onClick={() => downloadFileCleanly(att.url, att.name)}
                                title={`Descargar ${att.name}`}
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '8px',
                                  padding: '0.4rem 0.8rem',
                                  backgroundColor: fileInfo.bgLight,
                                  border: `1px solid ${fileInfo.color}35`,
                                  borderRadius: '6px',
                                  fontSize: '0.8rem',
                                  color: '#1e293b',
                                  cursor: 'pointer'
                                }}
                              >
                                <FileIconComponent size={16} color={fileInfo.color} strokeWidth={2} />
                                <span style={{ fontWeight: 600 }}>{att.name}</span>
                                <Download size={13} color={fileInfo.color} />
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
              <div ref={expandedCommentsEndRef} />
            </div>

            {/* Footer con info y botón para cerrar */}
            <div style={{
              padding: '0.75rem 1.5rem',
              backgroundColor: '#ffffff',
              borderTop: '1px solid #e2e8f0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontSize: '0.75rem',
              color: '#64748b'
            }}>
              <span>Presiona <strong>Cerrar</strong> o haz clic afuera para volver al ticket.</span>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setShowExpandedModal(false)}
                style={{ fontSize: '0.8rem', padding: '0.35rem 1rem' }}
              >
                Volver
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Modal Grande para Redactar Comentario Extenso */}
      {isEditorExpanded && (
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
          onClick={() => setIsEditorExpanded(false)}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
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
            {/* Drag & Drop Visual Overlay en modo expandido */}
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

            {/* Header del Editor Expandido */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '1rem 1.5rem',
              borderBottom: '1px solid #e2e8f0',
              backgroundColor: '#f8fafc'
            }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <MessageSquare size={18} color="var(--primary)" />
                  <h3 style={{ fontSize: '1.05rem', fontWeight: 800, margin: 0, color: '#0f172a' }}>
                    Redactar Comentario / Respuesta Amplia
                  </h3>
                  <span style={{ color: '#94a3b8', fontSize: '0.8rem', fontFamily: 'monospace' }}>
                    #{ticket.id}
                  </span>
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
                  onClick={() => setIsPreview(prev => !prev)}
                  title={isPreview ? "Editar (volver a modo redacción)" : "Previsualizar Markdown renderizado"}
                  aria-label={isPreview ? "Editar" : "Previsualizar"}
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
                  onClick={() => setIsEditorExpanded(false)}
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

            {/* Barra de opciones de estado y archivos en editor expandido */}
            <div style={{
              padding: '0.65rem 1.5rem',
              backgroundColor: '#f1f5f9',
              borderBottom: '1px solid #e2e8f0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '0.6rem'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  title={selectedFiles.length > 0 
                    ? `Adjuntar más archivos (${selectedFiles.length} seleccionados)` 
                    : "Adjuntar archivos o imágenes (también puedes arrastrar archivos o pegar con Ctrl+V)"}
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
                  onClick={() => setShowMdModal(true)}
                  title="Ver guía de formato Markdown"
                  aria-label="Guía Markdown"
                  style={{
                    background: '#ffffff',
                    border: '1px solid #cbd5e1',
                    borderRadius: '6px',
                    cursor: 'pointer',
                    color: '#64748b',
                    padding: '6px 8px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <HelpCircle size={15} />
                </button>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 600 }}>
                  Cambiar estado a:
                </span>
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

            {/* Archivos seleccionados chips */}
            {selectedFiles.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', padding: '0.5rem 1.5rem', backgroundColor: '#f8fafc', borderBottom: '1px dashed #cbd5e1' }}>
                {selectedFiles.map((f, i) => (
                  <span
                    key={i}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      backgroundColor: '#ffffff',
                      border: '1px solid #e2e8f0',
                      padding: '3px 8px',
                      borderRadius: '4px',
                      fontSize: '0.72rem',
                      color: '#334155'
                    }}
                  >
                    {f.type.startsWith('image/') ? <ImageIcon size={12} color="#0284c7" /> : <FileText size={12} color="#64748b" />}
                    <span style={{ maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {f.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveFile(i)}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#ef4444', padding: '1px', display: 'flex', alignItems: 'center' }}
                    >
                      <X size={12} />
                    </button>
                  </span>
                ))}
              </div>
            )}

            {/* Cuerpo del Editor Expandido */}
            <div style={{ flex: 1, padding: '1.25rem 1.5rem', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
              {isPreview ? (
                <div style={{
                  flex: 1,
                  overflowY: 'auto',
                  padding: '1.25rem',
                  backgroundColor: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: '8px',
                  fontSize: '0.92rem',
                  lineHeight: '1.6'
                }} className="markdown-body">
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
                      handleSend(e);
                      setIsEditorExpanded(false);
                    } else if (e.key === 'Escape') {
                      e.preventDefault();
                      setIsEditorExpanded(false);
                    }
                  }}
                  onPaste={handlePaste}
                  onDragOver={handleDragOver}
                  onDrop={handleDrop}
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

            {/* Footer de acción del Editor Expandido */}
            <div style={{
              padding: '0.85rem 1.5rem',
              backgroundColor: '#ffffff',
              borderTop: '1px solid #e2e8f0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '1rem'
            }}>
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
                  <input
                    type="checkbox"
                    checked={silentNotify}
                    onChange={(e) => setSilentNotify(e.target.checked)}
                    style={{ cursor: 'pointer', accentColor: '#d97706' }}
                  />
                  <BellOff size={13} color={silentNotify ? '#d97706' : '#94a3b8'} />
                  <span>No avisar (sin email)</span>
                </label>

                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setIsEditorExpanded(false)}
                  style={{ fontSize: '0.85rem', padding: '0.45rem 1rem' }}
                >
                  Cerrar
                </button>

                <button
                  type="button"
                  disabled={(!content.trim() && selectedFiles.length === 0) || submitting}
                  onClick={async (e) => {
                    await handleSend(e);
                    setIsEditorExpanded(false);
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
      )}
    </div>
  );
};
