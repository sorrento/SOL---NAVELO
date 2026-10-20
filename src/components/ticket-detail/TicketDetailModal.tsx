import React, { useState, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { 
  X, 
  Play, 
  Clock, 
  User, 
  Tag, 
  AlertTriangle, 
  CheckCircle2, 
  Mic, 
  Image as ImageIcon, 
  Sparkles, 
  FileText, 
  Download, 
  Paperclip,
  Video,
  Inbox,
  Search,
  HelpCircle,
  UserCheck,
  Archive,
  RefreshCw,
  Eye,
  ZoomIn,
  Trash2
} from 'lucide-react';
import { Ticket, TicketStatus, STATUS_CONFIG } from '../../types/ticket';
import { useAuth } from '../../context/AuthContext';
import { ticketService } from '../../services/ticketService';
import { emailService } from '../../services/emailService';
import { CommentSection } from './CommentSection';
import { TicketComment } from '../../types/ticket';
import { ImageLightboxModal, LightboxImage } from '../common/ImageLightboxModal';
import { renderStatusIcon } from '../../utils/statusIcons';
import { useConfirm } from '../../context/ConfirmContext';
import { useToast } from '../../context/ToastContext';

interface TicketDetailModalProps {
  ticket: Ticket | null;
  onClose: () => void;
}

export const TicketDetailModal: React.FC<TicketDetailModalProps> = ({ ticket, onClose }) => {
  const { currentUser, isDev } = useAuth();
  const { confirm } = useConfirm();
  const { toast } = useToast();
  const [comments, setComments] = useState<TicketComment[]>([]);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [activeImageIndex, setActiveImageIndex] = useState<number | null>(null);
  const [isEditingCompany, setIsEditingCompany] = useState(false);
  const [companyInput, setCompanyInput] = useState('');
  const [companiesList, setCompaniesList] = useState<string[]>([]);

  useEffect(() => {
    ticketService.getCompanies().then(setCompaniesList);
  }, []);

  useEffect(() => {
    if (!ticket) return;
    setCompanyInput(ticket.companyName || '');
    const unsub = ticketService.subscribeComments(ticket.id, (list) => {
      setComments(list);
    });
    return () => unsub();
  }, [ticket]);

  // Handle Escape key to close modal
  useEffect(() => {
    if (!ticket) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && activeImageIndex === null) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [ticket, activeImageIndex, onClose]);

  if (!ticket) return null;

  // Filter only image attachments for lightbox
  const imageAttachments: LightboxImage[] = (ticket.attachments || [])
    .filter((att) => att.type.startsWith('image/'))
    .map((att) => ({ url: att.url, name: att.name, size: att.size }));

  const currentStatusConf = STATUS_CONFIG[ticket.status] || STATUS_CONFIG.abierto;

  const handleSaveCompany = async (nameToSave: string) => {
    if (!ticket) return;
    const finalName = nameToSave.trim();
    await ticketService.updateTicketCompany(ticket.id, finalName);
    setIsEditingCompany(false);
    ticketService.getCompanies().then(setCompaniesList);
  };

  const handleStatusChange = async (newStatus: TicketStatus) => {
    if (newStatus === ticket.status) return;
    setUpdatingStatus(true);
    try {
      await ticketService.updateTicketStatus(ticket.id, newStatus, {
        id: currentUser.id,
        name: currentUser.name,
        email: currentUser.email,
        role: currentUser.role
      });
      await emailService.notifyStatusChanged(ticket, ticket.status, newStatus, currentUser.name);
    } finally {
      setUpdatingStatus(false);
    }
  };

  return (
    <>
      <div 
        style={{
          position: 'fixed',
          inset: 0,
          backgroundColor: 'rgba(15, 23, 42, 0.65)',
          backdropFilter: 'blur(4px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
          padding: '1.5rem'
        }} 
        onClick={onClose}
      >
        <div 
          style={{
            backgroundColor: '#ffffff',
            borderRadius: '16px',
            width: '100%',
            maxWidth: '1050px',
            maxHeight: '90vh',
            display: 'flex',
            flexDirection: 'column',
            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)',
            overflow: 'hidden'
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Modal Header */}
          <div style={{
            padding: '1.25rem 1.5rem',
            borderBottom: '1px solid var(--border)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            backgroundColor: '#ffffff'
          }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.35rem', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '0.85rem', fontWeight: 800, color: 'var(--primary)', backgroundColor: 'var(--primary-light)', padding: '0.2rem 0.5rem', borderRadius: '4px' }}>
                  #{ticket.id}
                </span>
                <span style={{
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  color: currentStatusConf.color,
                  backgroundColor: currentStatusConf.bg,
                  border: `1px solid ${currentStatusConf.border}`,
                  padding: '0.2rem 0.6rem',
                  borderRadius: '6px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px'
                }}>
                  {renderStatusIcon(ticket.status, 13)}
                  {currentStatusConf.label}
                </span>

                {/* Company / App Tag & Selector */}
                {isEditingCompany ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <select
                      autoFocus
                      value={companyInput}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === '__NEW__') {
                          const custom = window.prompt('Enter the name of the new Company / App:');
                          if (custom && custom.trim()) {
                            handleSaveCompany(custom.trim());
                          }
                        } else {
                          handleSaveCompany(val);
                        }
                      }}
                      style={{
                        padding: '0.2rem 0.5rem',
                        fontSize: '0.75rem',
                        border: '1.5px solid var(--primary)',
                        borderRadius: '6px',
                        backgroundColor: '#fff',
                        color: 'var(--text-main)',
                        fontWeight: 600,
                        outline: 'none',
                        cursor: 'pointer'
                      }}
                    >
                      <option value="">-- Unassigned (Select Company/App) --</option>
                      {companiesList.map((c) => (
                        <option key={c} value={c}>🏢 {c}</option>
                      ))}
                      <option value="__NEW__">➕ Add new Company/App...</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => setIsEditingCompany(false)}
                      style={{
                        backgroundColor: '#f1f5f9',
                        color: '#64748b',
                        border: 'none',
                        borderRadius: '4px',
                        padding: '0.2rem 0.45rem',
                        fontSize: '0.7rem',
                        cursor: 'pointer'
                      }}
                    >
                      Close
                    </button>
                  </div>
                ) : ticket.companyName ? (
                  <span
                    onClick={() => {
                      if (currentUser.role === 'dev') {
                        setCompanyInput(ticket.companyName || '');
                        setIsEditingCompany(true);
                      }
                    }}
                    title={currentUser.role === 'dev' ? 'Click to change company/app' : undefined}
                    style={{
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      color: '#0f766e',
                      backgroundColor: '#ccfbf1',
                      border: '1px solid #99f6e4',
                      padding: '0.2rem 0.55rem',
                      borderRadius: '6px',
                      cursor: currentUser.role === 'dev' ? 'pointer' : 'default',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px'
                    }}
                  >
                    🏢 {ticket.companyName} {currentUser.role === 'dev' && <span style={{ fontSize: '0.65rem', opacity: 0.7 }}>✏️</span>}
                  </span>
                ) : (
                  currentUser.role === 'dev' ? (
                    <span
                      onClick={() => {
                        setCompanyInput('');
                        setIsEditingCompany(true);
                      }}
                      title="Click to assign company/app"
                      style={{
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        color: '#b45309',
                        backgroundColor: '#fef3c7',
                        border: '1px dashed #f59e0b',
                        padding: '0.2rem 0.55rem',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px'
                      }}
                    >
                      ⚠️ Assign Company/App ▾
                    </span>
                  ) : null
                )}
              </div>
              <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--text-main)', marginTop: '0.25rem' }}>
                {ticket.title}
              </h2>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              {/* Botón de Archivar / Restaurar / Borrar Definitivo */}
              {isDev && (
                <>
                  {ticket.archived ? (
                    <button
                      type="button"
                      onClick={async (e) => {
                        e.stopPropagation();
                        const ok = await confirm({
                          title: 'Restaurar Ticket',
                          message: `¿Deseas restaurar el ticket #${ticket.id} y volver a mostrarlo en el tablero activo?`,
                          confirmText: 'Restaurar Ticket',
                          cancelText: 'Cancelar',
                          type: 'info'
                        });
                        if (ok) {
                          try {
                            await ticketService.restoreTicket(ticket.id);
                            toast.success(`Ticket #${ticket.id} restaurado`, 'Restaurado');
                            onClose();
                          } catch (err) {
                            toast.error('No se pudo restaurar el ticket');
                          }
                        }
                      }}
                      title="Restaurar ticket al tablero activo"
                      style={{
                        background: '#f0fdf4',
                        border: '1px solid #bbf7d0',
                        color: '#15803d',
                        padding: '0.35rem 0.65rem',
                        borderRadius: '6px',
                        fontSize: '0.75rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                        transition: 'all 0.15s ease'
                      }}
                    >
                      <RefreshCw size={13} /> Restaurar
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={async (e) => {
                        e.stopPropagation();
                        const ok = await confirm({
                          title: 'Archivar Ticket',
                          message: `¿Deseas archivar el ticket #${ticket.id}? Se moverá a la Papelera de tickets archivados.`,
                          confirmText: 'Archivar Ticket',
                          cancelText: 'Cancelar',
                          type: 'warning'
                        });
                        if (ok) {
                          try {
                            await ticketService.archiveTicket(ticket.id, {
                              name: currentUser?.name || 'Dev Team',
                              email: currentUser?.email || ''
                            });
                            toast.success(`Ticket #${ticket.id} archivado`, 'Ticket Archivado');
                            onClose();
                          } catch (err) {
                            toast.error('No se pudo archivar el ticket', 'Error');
                          }
                        }
                      }}
                      title="Archivar ticket"
                      style={{
                        background: '#fff7ed',
                        border: '1px solid #fed7aa',
                        color: '#c2410c',
                        padding: '0.35rem 0.65rem',
                        borderRadius: '6px',
                        fontSize: '0.75rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                        transition: 'all 0.15s ease'
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.backgroundColor = '#ffedd5';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.backgroundColor = '#fff7ed';
                      }}
                    >
                      <Archive size={13} /> Archivar
                    </button>
                  )}

                  {/* Borrado definitivo exclusivo para brain@npr.cl */}
                  {(currentUser?.email || '').toLowerCase().trim() === 'brain@npr.cl' && (
                    <button
                      type="button"
                      onClick={async (e) => {
                        e.stopPropagation();
                        const ok = await confirm({
                          title: 'Eliminar Definitivamente (SuperAdmin)',
                          message: `¡ATENCIÓN! Estás a punto de borrar físicamente el ticket #${ticket.id} de Firestore. Esta acción NO se puede deshacer. ¿Proceder?`,
                          confirmText: 'Sí, Borrar Definitivamente',
                          cancelText: 'Cancelar',
                          type: 'danger'
                        });
                        if (ok) {
                          try {
                            await ticketService.permanentlyDeleteTicket(ticket.id);
                            toast.success(`Ticket #${ticket.id} eliminado de forma permanente`, 'Eliminado');
                            onClose();
                          } catch (err) {
                            toast.error('No se pudo eliminar el ticket');
                          }
                        }
                      }}
                      title="Eliminar ticket definitivamente (Solo brain@npr.cl)"
                      style={{
                        background: '#fef2f2',
                        border: '1px solid #fecaca',
                        color: '#dc2626',
                        padding: '0.35rem 0.65rem',
                        borderRadius: '6px',
                        fontSize: '0.75rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                        transition: 'all 0.15s ease'
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.backgroundColor = '#fee2e2';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.backgroundColor = '#fef2f2';
                      }}
                    >
                      <Trash2 size={13} /> Borrar Definitivo
                    </button>
                  )}
                </>
              )}
              <button
                onClick={onClose}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', padding: '4px', borderRadius: '6px' }}
              >
                <X size={20} />
              </button>
            </div>
          </div>

          {/* Modal Body */}
          <div style={{ display: 'grid', gridTemplateColumns: '1.15fr 0.85fr', flex: 1, overflowY: 'auto' }}>
            {/* Left Column: Evidence & Description */}
            <div style={{ padding: '1.5rem', borderRight: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              
              {/* 1. Screen Clip */}
              {ticket.videoUrl && (
                <div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '0.4rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    <Video size={13} color="#0284c7" /> Screen Clip ({ticket.clipDuration?.toFixed(1) || '10'}s)
                  </label>
                  <video
                    src={ticket.videoUrl}
                    controls
                    style={{ width: '100%', maxHeight: '220px', backgroundColor: '#0f172a', borderRadius: '8px' }}
                  />
                </div>
              )}

              {/* 2. Multiple Attachments and Screenshots */}
              {ticket.attachments && ticket.attachments.length > 0 && (
                <div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '0.5rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    <Paperclip size={13} color="#6366f1" /> Files & Screenshots ({ticket.attachments.length})
                  </label>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))', gap: '0.6rem' }}>
                    {ticket.attachments.map((att) => {
                      const isImage = att.type.startsWith('image/');
                      const imgIndex = isImage ? imageAttachments.findIndex(img => img.url === att.url) : -1;

                      if (isImage) {
                        return (
                          <div
                            key={att.id}
                            onClick={() => {
                              if (imgIndex !== -1) setActiveImageIndex(imgIndex);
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
                              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                                <a
                                  href={att.url}
                                  download={att.name}
                                  target="_blank"
                                  rel="noreferrer"
                                  onClick={(e) => e.stopPropagation()}
                                  title="Download image"
                                  style={{
                                    backgroundColor: 'rgba(255, 255, 255, 0.25)',
                                    color: 'white',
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
                                </a>
                              </div>

                              <div style={{
                                fontSize: '0.7rem',
                                fontWeight: 600,
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                                textShadow: '0 1px 2px rgba(0,0,0,0.8)'
                              }}>
                                {att.name}
                              </div>
                            </div>
                          </div>
                        );
                      }

                      return (
                        <div
                          key={att.id}
                          style={{
                            backgroundColor: '#f8fafc',
                            border: '1px solid var(--border)',
                            borderRadius: '8px',
                            padding: '0.5rem',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            aspectRatio: '1 / 1',
                            position: 'relative'
                          }}
                        >
                          <FileText size={32} color="#64748b" style={{ marginBottom: '0.35rem' }} />
                          <span style={{ fontSize: '0.7rem', fontWeight: 600, color: 'var(--text-main)', width: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textAlign: 'center' }}>
                            {att.name}
                          </span>
                          <a
                            href={att.url}
                            download={att.name}
                            target="_blank"
                            rel="noreferrer"
                            style={{ fontSize: '0.65rem', color: 'var(--primary)', textDecoration: 'none', fontWeight: 700, marginTop: '0.2rem', display: 'flex', alignItems: 'center', gap: '3px' }}
                          >
                            <Download size={10} /> Download
                          </a>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 3. Dictated Voice Audio */}
              {ticket.audioUrl && (
                <div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '0.4rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    <Mic size={13} color="#0284c7" /> Dictated Voice Track ({ticket.audioDuration || ''}s)
                  </label>
                  <audio src={ticket.audioUrl} controls style={{ width: '100%', height: '36px' }} />
                </div>
              )}

              {/* 4. Voice Transcription */}
              {ticket.transcription && (
                <div style={{ backgroundColor: '#f0f9ff', padding: '0.75rem 1rem', borderRadius: '8px', border: '1px solid #bae6fd' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.75rem', fontWeight: 700, color: '#0369a1', marginBottom: '0.25rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    <Mic size={12} /> Voice Transcription
                  </label>
                  <p style={{ fontSize: '0.85rem', color: '#0c4a6e', fontStyle: 'italic', margin: 0 }}>
                    "{ticket.transcription}"
                  </p>
                </div>
              )}

              {/* Metadata & Author */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', backgroundColor: '#f8fafc', padding: '0.85rem', borderRadius: '8px', fontSize: '0.8rem', border: '1px solid var(--border)' }}>
                <div>
                  <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.75rem' }}>Reported by:</span>
                  <strong style={{ display: 'flex', alignItems: 'center', gap: '4px', marginTop: '2px' }}>
                    <User size={12} color="#64748b" /> {ticket.authorName}
                  </strong>
                  <div style={{ fontSize: '0.75rem', color: '#64748b', marginLeft: '16px' }}>{ticket.authorEmail}</div>
                </div>
                <div>
                  <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.75rem' }}>Priority / Category:</span>
                  <strong style={{ display: 'flex', alignItems: 'center', gap: '4px', marginTop: '2px' }}>
                    <Tag size={12} color="#64748b" /> {ticket.priority.toUpperCase()} • {ticket.category.toUpperCase()}
                  </strong>
                </div>
              </div>

              {/* Description & AI Analysis */}
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '0.4rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Issue Description
                </label>
                <div 
                  className="markdown-body" 
                  style={{ 
                    backgroundColor: '#ffffff', 
                    padding: '1rem', 
                    borderRadius: '8px', 
                    fontSize: '0.875rem', 
                    border: '1px solid var(--border)',
                    lineHeight: '1.6'
                  }}
                >
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                    {ticket.description}
                  </ReactMarkdown>
                </div>
              </div>

              {/* Action Banner for User Validation */}
              {!isDev && ticket.status === 'validar_usuario' && (
                <div style={{ 
                  backgroundColor: '#f0fdf4', 
                  border: '1.5px solid #86efac', 
                  borderRadius: '10px', 
                  padding: '1.1rem',
                  boxShadow: '0 2px 4px rgba(22, 163, 74, 0.08)'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '0.5rem' }}>
                    <span style={{ fontSize: '1.2rem' }}>👉</span>
                    <strong style={{ fontSize: '0.9rem', color: '#166534' }}>
                      Acción requerida: Valida la solución
                    </strong>
                  </div>
                  <p style={{ fontSize: '0.8rem', color: '#15803d', margin: '0 0 0.85rem 0', lineHeight: 1.45 }}>
                    El equipo técnico ha preparado una solución. Por favor, pruébala y confírmanos si está resuelto o si aún presenta incidencias.
                  </p>
                  <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      disabled={updatingStatus}
                      onClick={() => handleStatusChange('resuelto')}
                      style={{
                        padding: '0.5rem 0.9rem',
                        fontSize: '0.8rem',
                        fontWeight: 700,
                        borderRadius: '6px',
                        border: 'none',
                        backgroundColor: '#16a34a',
                        color: 'white',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        boxShadow: '0 1px 2px rgba(0,0,0,0.1)'
                      }}
                    >
                      <CheckCircle2 size={15} /> Todo correcto (Marcar Resuelto)
                    </button>
                    <button
                      type="button"
                      disabled={updatingStatus}
                      onClick={() => handleStatusChange('abierto')}
                      style={{
                        padding: '0.5rem 0.9rem',
                        fontSize: '0.8rem',
                        fontWeight: 700,
                        borderRadius: '6px',
                        border: '1px solid #fca5a5',
                        backgroundColor: '#fff1f2',
                        color: '#be123c',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px'
                      }}
                    >
                      <AlertTriangle size={15} /> Sigue fallando (Reabrir Ticket)
                    </button>
                  </div>
                </div>
              )}

              {/* Status Selector (Full for Devs, Contextual/Restricted for Users) */}
              <div style={{ backgroundColor: '#f8fafc', padding: '1rem', borderRadius: '8px', border: '1px solid var(--border)' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '0.6rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  <RefreshCw size={12} /> {isDev ? 'Change Ticket Status (Dev Mode)' : 'Estado del Ticket'}
                </label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                  {(Object.keys(STATUS_CONFIG) as TicketStatus[]).map((st) => {
                    const conf = STATUS_CONFIG[st];
                    const isActive = ticket.status === st;

                    // Non-devs can only actively switch between 'abierto' (reopen) and 'resuelto' (satisfied)
                    const canChangeToThis = isDev || st === 'abierto' || st === 'resuelto';

                    return (
                      <button
                        key={st}
                        type="button"
                        disabled={updatingStatus || (!isDev && !canChangeToThis)}
                        onClick={() => handleStatusChange(st)}
                        title={!isDev && !canChangeToThis ? 'Solo los desarrolladores pueden asignar este estado' : ''}
                        style={{
                          padding: '0.4rem 0.7rem',
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          borderRadius: '6px',
                          border: isActive ? `1.5px solid ${conf.color}` : '1px solid #cbd5e1',
                          backgroundColor: isActive ? conf.bg : 'white',
                          color: isActive ? conf.color : (!isDev && !canChangeToThis ? '#94a3b8' : '#475569'),
                          cursor: (!isDev && !canChangeToThis) ? 'not-allowed' : 'pointer',
                          opacity: (!isDev && !canChangeToThis && !isActive) ? 0.5 : 1,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                          transition: 'all 0.15s ease'
                        }}
                      >
                        {renderStatusIcon(st, 13)}
                        {conf.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Right Column: Markdown Comments */}
            <div style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column' }}>
              <CommentSection ticket={ticket} comments={comments} />
            </div>
          </div>
        </div>
      </div>

      {/* Lightbox Modal */}
      {activeImageIndex !== null && (
        <ImageLightboxModal
          images={imageAttachments}
          currentIndex={activeImageIndex}
          onClose={() => setActiveImageIndex(null)}
          onNavigate={(newIdx) => setActiveImageIndex(newIdx)}
        />
      )}
    </>
  );
};
