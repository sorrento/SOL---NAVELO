import React, { useState, useRef } from 'react';
import {
  Video,
  Paperclip,
  Plus,
  Loader2,
  Copy,
  Check,
  Download,
  Trash2,
  Columns2
} from 'lucide-react';
import { Ticket, TicketAttachment } from '../../../types/ticket';
import { LightboxImage } from '../../common/ImageLightboxModal';
import { ticketService } from '../../../services/ticketService';
import { useToast } from '../../../context/ToastContext';
import { useConfirm } from '../../../context/ConfirmContext';
import { getFileTypeInfo } from '../../common/fileTypeBadge';
import { downloadFileCleanly, copyImageToClipboard } from '../../../utils/fileUtils';

interface TicketAttachmentsSectionProps {
  ticket: Ticket;
  imageAttachments: LightboxImage[];
  onOpenImage: (index: number) => void;
  onOpenVideoStudio?: () => void;
}

export const TicketAttachmentsSection: React.FC<TicketAttachmentsSectionProps> = ({
  ticket,
  imageAttachments,
  onOpenImage,
  onOpenVideoStudio
}) => {
  const { toast } = useToast();
  const { confirm } = useConfirm();

  const [isUploadingAttachments, setIsUploadingAttachments] = useState(false);
  const [isDownloadingAll, setIsDownloadingAll] = useState(false);
  const [deletingAttachmentId, setDeletingAttachmentId] = useState<string | null>(null);
  const [copiedImageId, setCopiedImageId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleUploadNewAttachments = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!ticket || !e.target.files || e.target.files.length === 0) return;
    const files = Array.from(e.target.files);
    setIsUploadingAttachments(true);
    try {
      const uploaded: TicketAttachment[] = [];
      for (const file of files) {
        const res = await ticketService.uploadAttachment(ticket.id, file);
        uploaded.push({
          id: `att_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
          name: res.name,
          url: res.url,
          storagePath: res.storagePath,
          type: res.type,
          size: res.size
        });
      }
      await ticketService.addAttachmentsToTicket(ticket.id, uploaded);
      toast.success(`${uploaded.length} archivo(s) agregado(s) con éxito`);
    } catch (err) {
      console.error('Error subiendo adjuntos:', err);
      toast.error('Error al subir los archivos');
    } finally {
      setIsUploadingAttachments(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDeleteAttachment = async (e: React.MouseEvent, att: TicketAttachment) => {
    e.stopPropagation();
    if (!ticket) return;
    const confirmed = await confirm({
      title: 'Eliminar archivo adjunto',
      message: `¿Estás seguro de que deseas eliminar "${att.name}" de este ticket?`,
      confirmText: 'Eliminar',
      cancelText: 'Cancelar',
      type: 'danger'
    });
    if (!confirmed) return;

    setDeletingAttachmentId(att.id);
    try {
      await ticketService.removeAttachmentFromTicket(ticket.id, att.id);
      toast.success('Archivo eliminado del ticket');
    } catch (err) {
      console.error('Error eliminando adjunto:', err);
      toast.error('No se pudo eliminar el archivo');
    } finally {
      setDeletingAttachmentId(null);
    }
  };

  const handleCopyImage = async (e: React.MouseEvent, attId: string, imageUrl: string) => {
    e.stopPropagation();
    try {
      await copyImageToClipboard(imageUrl);
      setCopiedImageId(attId);
      toast.success('¡Imagen copiada al portapapeles! Ya puedes pegarla (Ctrl+V)');
      setTimeout(() => setCopiedImageId(null), 2000);
    } catch (err: any) {
      console.error('Error al copiar imagen al portapapeles:', err);
      toast.error('No se pudo copiar la imagen: ' + (err?.message || 'Error de portapapeles'));
    }
  };

  const handleDownloadAllAttachments = async () => {
    if (!ticket?.attachments || ticket.attachments.length === 0 || isDownloadingAll) return;
    setIsDownloadingAll(true);
    try {
      for (let i = 0; i < ticket.attachments.length; i++) {
        const att = ticket.attachments[i];
        await downloadFileCleanly(att.url, att.name);
        if (i < ticket.attachments.length - 1) {
          // Delay to prevent the browser from blocking multiple automatic downloads
          await new Promise((resolve) => setTimeout(resolve, 350));
        }
      }
    } catch (err) {
      console.error('Error descargando archivos:', err);
      toast.error('Ocurrió un error al intentar descargar los archivos');
    } finally {
      setIsDownloadingAll(false);
    }
  };

  return (
    <>
      {/* 1. Screen Clip */}
      {ticket.videoUrl && (
        <div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: '0.4rem',
              gap: '8px'
            }}
          >
            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '5px',
                fontSize: '0.75rem',
                fontWeight: 700,
                color: 'var(--text-muted)',
                margin: 0,
                textTransform: 'uppercase',
                letterSpacing: '0.05em'
              }}
            >
              <Video size={13} color="#0284c7" /> Screen Clip ({ticket.clipDuration?.toFixed(1) || '10'}s)
            </label>
            {onOpenVideoStudio && (
              <button
                type="button"
                onClick={onOpenVideoStudio}
                title="Abrir vista dividida de vídeo y transcripción"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  background: '#f0f9ff',
                  color: '#0369a1',
                  border: '1px solid #bae6fd',
                  borderRadius: '6px',
                  padding: '3px 8px',
                  fontSize: '0.72rem',
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                <Columns2 size={12} />
                <span>Editar con vídeo</span>
              </button>
            )}
          </div>
          <video
            ref={(el) => {
              if (el && el.defaultPlaybackRate !== 1.5) {
                el.defaultPlaybackRate = 1.5;
                el.playbackRate = 1.5;
              }
            }}
            src={ticket.videoUrl}
            controls
            preload="metadata"
            onLoadedMetadata={(e) => {
              e.currentTarget.defaultPlaybackRate = 1.5;
              e.currentTarget.playbackRate = 1.5;
            }}
            style={{ width: '100%', maxHeight: '220px', backgroundColor: '#0f172a', borderRadius: '8px' }}
          />
        </div>
      )}

      {/* 2. Multiple Attachments and Screenshots */}
      <div>
        <input
          type="file"
          ref={fileInputRef}
          multiple
          style={{ display: 'none' }}
          onChange={handleUploadNewAttachments}
        />
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '5px',
              fontSize: '0.75rem',
              fontWeight: 700,
              color: 'var(--text-muted)',
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
              margin: 0
            }}
          >
            <Paperclip size={13} color="#6366f1" /> Files & Screenshots ({ticket.attachments?.length || 0})
          </label>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            {ticket.attachments && ticket.attachments.length > 0 && (
              <button
                type="button"
                disabled={isDownloadingAll}
                onClick={handleDownloadAllAttachments}
                title="Descargar todos los archivos"
                aria-label="Descargar todos los archivos"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: '#f8fafc',
                  color: 'var(--text-muted)',
                  border: '1px solid var(--border)',
                  borderRadius: '6px',
                  padding: '4px 6px',
                  cursor: isDownloadingAll ? 'not-allowed' : 'pointer',
                  transition: 'all 0.15s ease'
                }}
                onMouseEnter={(e) => {
                  if (!isDownloadingAll) {
                    e.currentTarget.style.color = 'var(--primary)';
                    e.currentTarget.style.borderColor = 'var(--primary)';
                    e.currentTarget.style.background = '#eef2ff';
                  }
                }}
                onMouseLeave={(e) => {
                  if (!isDownloadingAll) {
                    e.currentTarget.style.color = 'var(--text-muted)';
                    e.currentTarget.style.borderColor = 'var(--border)';
                    e.currentTarget.style.background = '#f8fafc';
                  }
                }}
              >
                {isDownloadingAll ? (
                  <Loader2 size={13} className="spin" color="var(--primary)" />
                ) : (
                  <Download size={13} />
                )}
              </button>
            )}

            <button
              type="button"
              disabled={isUploadingAttachments}
              onClick={() => fileInputRef.current?.click()}
              title="Agregar archivos o capturas al ticket"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                background: '#f5f3ff',
                color: '#6366f1',
                border: '1px solid #ddd6fe',
                borderRadius: '6px',
                padding: '3px 8px',
                fontSize: '0.72rem',
                fontWeight: 700,
                cursor: isUploadingAttachments ? 'not-allowed' : 'pointer',
                transition: 'all 0.15s ease'
              }}
            >
              {isUploadingAttachments ? (
                <>
                  <Loader2 size={12} className="spin" />
                  <span>Subiendo...</span>
                </>
              ) : (
                <>
                  <Plus size={12} />
                  <span>Agregar archivos</span>
                </>
              )}
            </button>
          </div>
        </div>

        {ticket.attachments && ticket.attachments.length > 0 ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))', gap: '0.6rem' }}>
            {ticket.attachments.map((att) => {
              const isImage = att.type.startsWith('image/');
              const imgIndex = isImage ? imageAttachments.findIndex(img => img.url === att.url) : -1;
              const isDeletingThis = deletingAttachmentId === att.id;

              if (isImage) {
                return (
                  <div
                    key={att.id}
                    data-att-thumbnail="true"
                    onClick={() => {
                      if (imgIndex !== -1) onOpenImage(imgIndex);
                    }}
                    style={{
                      position: 'relative',
                      width: '100%',
                      aspectRatio: '1 / 1',
                      borderRadius: '8px',
                      overflow: 'hidden',
                      cursor: 'pointer',
                      border: '1px solid var(--border)',
                      backgroundColor: '#0f172a'
                    }}
                  >
                    <img
                      src={att.url}
                      alt={att.name}
                      style={{
                        width: '100%',
                        height: '100%',
                        objectFit: 'cover',
                        display: 'block',
                        transition: 'transform 0.25s ease'
                      }}
                    />

                    {/* Hover Overlay */}
                    <div
                      style={{
                        position: 'absolute',
                        inset: 0,
                        backgroundColor: 'rgba(15, 23, 42, 0.7)',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        padding: '0.5rem',
                        opacity: 0,
                        transition: 'opacity 0.2s ease',
                        color: 'white'
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.opacity = '1';
                        const img = e.currentTarget.previousElementSibling as HTMLElement;
                        if (img) img.style.transform = 'scale(1.05)';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.opacity = '0';
                        const img = e.currentTarget.previousElementSibling as HTMLElement;
                        if (img) img.style.transform = 'scale(1)';
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '4px' }}>
                        <button
                          type="button"
                          onClick={(e) => handleCopyImage(e, att.id, att.url)}
                          title="Copiar imagen al portapapeles"
                          style={{
                            backgroundColor: copiedImageId === att.id ? 'rgba(34, 197, 94, 0.85)' : 'rgba(255, 255, 255, 0.25)',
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
                            if (copiedImageId !== att.id) {
                              e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.45)';
                            }
                          }}
                          onMouseLeave={(e) => {
                            if (copiedImageId !== att.id) {
                              e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.25)';
                            }
                          }}
                        >
                          {copiedImageId === att.id ? <Check size={14} /> : <Copy size={14} />}
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            downloadFileCleanly(att.url, att.name);
                          }}
                          title="Download image"
                          style={{
                            backgroundColor: 'rgba(255, 255, 255, 0.25)',
                            color: 'white',
                            border: 'none',
                            cursor: 'pointer',
                            padding: '4px',
                            borderRadius: '4px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            transition: 'background-color 0.15s'
                          }}
                          onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.45)')}
                          onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.25)')}
                        >
                          <Download size={14} />
                        </button>

                        <button
                          type="button"
                          disabled={isDeletingThis}
                          onClick={(e) => handleDeleteAttachment(e, att)}
                          title="Eliminar archivo"
                          style={{
                            backgroundColor: 'rgba(239, 68, 68, 0.75)',
                            color: 'white',
                            border: 'none',
                            cursor: isDeletingThis ? 'not-allowed' : 'pointer',
                            padding: '4px',
                            borderRadius: '4px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            transition: 'background-color 0.15s'
                          }}
                          onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'rgba(220, 38, 38, 0.95)')}
                          onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'rgba(239, 68, 68, 0.75)')}
                        >
                          {isDeletingThis ? <Loader2 size={14} className="spin" /> : <Trash2 size={14} />}
                        </button>
                      </div>

                      <div
                        style={{
                          fontSize: '0.7rem',
                          fontWeight: 600,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                          textShadow: '0 1px 2px rgba(0,0,0,0.8)'
                        }}
                      >
                        {att.name}
                      </div>
                    </div>
                  </div>
                );
              }

              const fileInfo = getFileTypeInfo(att.name, att.type);
              const FileIconComponent = fileInfo.icon;

              return (
                <div
                  key={att.id}
                  style={{
                    backgroundColor: '#ffffff',
                    border: '1px solid var(--border)',
                    borderRadius: '8px',
                    padding: '0.6rem 0.5rem 0.5rem 0.5rem',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    aspectRatio: '1 / 1',
                    position: 'relative',
                    transition: 'all 0.15s ease',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.03)'
                  }}
                >
                  {/* File extension badge */}
                  <div
                    style={{
                      position: 'absolute',
                      top: '6px',
                      right: '6px',
                      fontSize: '0.55rem',
                      fontWeight: 800,
                      color: fileInfo.color,
                      backgroundColor: fileInfo.bgLight,
                      padding: '1px 5px',
                      borderRadius: '4px',
                      letterSpacing: '0.04em',
                      border: `1px solid ${fileInfo.color}30`
                    }}
                  >
                    {fileInfo.label}
                  </div>

                  <div
                    style={{
                      backgroundColor: fileInfo.bgLight,
                      width: '42px',
                      height: '42px',
                      borderRadius: '8px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      marginTop: '0.2rem'
                    }}
                  >
                    <FileIconComponent size={24} color={fileInfo.color} strokeWidth={2} />
                  </div>

                  <span
                    title={att.name}
                    style={{
                      fontSize: '0.68rem',
                      fontWeight: 600,
                      color: 'var(--text-main)',
                      width: '100%',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                      textAlign: 'center',
                      marginTop: '0.2rem',
                      padding: '0 2px'
                    }}
                  >
                    {att.name}
                  </span>

                  <div style={{ display: 'flex', gap: '4px', width: '100%' }}>
                    <button
                      type="button"
                      onClick={() => downloadFileCleanly(att.url, att.name)}
                      style={{
                        flex: 1,
                        fontSize: '0.68rem',
                        color: 'var(--primary)',
                        backgroundColor: 'rgba(99, 102, 241, 0.08)',
                        border: 'none',
                        borderRadius: '4px',
                        padding: '3px 6px',
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                        transition: 'all 0.15s ease',
                        justifyContent: 'center'
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.backgroundColor = 'var(--primary)';
                        e.currentTarget.style.color = '#ffffff';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.backgroundColor = 'rgba(99, 102, 241, 0.08)';
                        e.currentTarget.style.color = 'var(--primary)';
                      }}
                    >
                      <Download size={11} /> Descargar
                    </button>
                    <button
                      type="button"
                      disabled={isDeletingThis}
                      onClick={(e) => handleDeleteAttachment(e, att)}
                      title="Eliminar archivo"
                      style={{
                        color: '#ef4444',
                        backgroundColor: 'rgba(239, 68, 68, 0.08)',
                        border: 'none',
                        borderRadius: '4px',
                        padding: '3px 6px',
                        cursor: isDeletingThis ? 'not-allowed' : 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        transition: 'all 0.15s ease'
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.backgroundColor = '#ef4444';
                        e.currentTarget.style.color = '#ffffff';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.backgroundColor = 'rgba(239, 68, 68, 0.08)';
                        e.currentTarget.style.color = '#ef4444';
                      }}
                    >
                      {isDeletingThis ? <Loader2 size={11} className="spin" /> : <Trash2 size={11} />}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div
            onClick={() => fileInputRef.current?.click()}
            style={{
              border: '1px dashed var(--border)',
              borderRadius: '8px',
              padding: '1rem',
              textAlign: 'center',
              backgroundColor: '#f8fafc',
              cursor: 'pointer',
              fontSize: '0.75rem',
              color: 'var(--text-muted)',
              transition: 'all 0.15s ease'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.borderColor = 'var(--primary)';
              e.currentTarget.style.backgroundColor = '#f5f3ff';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.borderColor = 'var(--border)';
              e.currentTarget.style.backgroundColor = '#f8fafc';
            }}
          >
            No hay archivos ni capturas adjuntas. Haz clic para agregar.
          </div>
        )}
      </div>
    </>
  );
};
