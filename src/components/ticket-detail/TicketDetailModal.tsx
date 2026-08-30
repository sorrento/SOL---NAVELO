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
  ZoomIn
} from 'lucide-react';
import { Ticket, TicketStatus, STATUS_CONFIG } from '../../types/ticket';
import { useAuth } from '../../context/AuthContext';
import { ticketService } from '../../services/ticketService';
import { emailService } from '../../services/emailService';
import { CommentSection } from './CommentSection';
import { TicketComment } from '../../types/ticket';
import { ImageLightboxModal, LightboxImage } from '../common/ImageLightboxModal';
import { renderStatusIcon } from '../../utils/statusIcons';

interface TicketDetailModalProps {
  ticket: Ticket | null;
  onClose: () => void;
}

export const TicketDetailModal: React.FC<TicketDetailModalProps> = ({ ticket, onClose }) => {
  const { currentUser } = useAuth();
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

  if (!ticket) return null;

  // Filtrar solo adjuntos que sean imágenes para la galería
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
      await ticketService.updateTicketStatus(ticket.id, newStatus, currentUser.id);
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
          {/* Header del Modal */}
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

                {/* Badge / Selector de Empresa / App */}
                {isEditingCompany ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <select
                      autoFocus
                      value={companyInput}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === '__NEW__') {
                          const custom = window.prompt('Introduce el nombre de la nueva Empresa / App:');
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
                      <option value="">-- Sin asignar (Seleccionar Empresa/App) --</option>
                      {companiesList.map((c) => (
                        <option key={c} value={c}>🏢 {c}</option>
                      ))}
                      <option value="__NEW__">➕ Escribir nueva Empresa/App...</option>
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
                      Cerrar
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
                    title={currentUser.role === 'dev' ? 'Haz clic para cambiar la empresa/app' : undefined}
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
                      title="Haz clic para asignar la empresa/app desde la lista"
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
                      ⚠️ Asignar Empresa/App ▾
                    </span>
                  ) : null
                )}
              </div>
              <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--text-main)', marginTop: '0.25rem' }}>
                {ticket.title}
              </h2>
            </div>

            <button
              onClick={onClose}
              style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', padding: '4px', borderRadius: '6px' }}
            >
              <X size={20} />
            </button>
          </div>

          {/* Cuerpo del Modal */}
          <div style={{ display: 'grid', gridTemplateColumns: '1.15fr 0.85fr', flex: 1, overflowY: 'auto' }}>
            {/* Columna Izquierda: Evidencias y Descripción */}
            <div style={{ padding: '1.5rem', borderRight: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              
              {/* 1. Clip de Pantalla si existe */}
              {ticket.videoUrl && (
                <div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '0.4rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    <Video size={13} color="#0284c7" /> Clip de Pantalla ({ticket.clipDuration?.toFixed(1) || '10'}s)
                  </label>
                  <video
                    src={ticket.videoUrl}
                    controls
                    style={{ width: '100%', maxHeight: '220px', backgroundColor: '#0f172a', borderRadius: '8px' }}
                  />
                </div>
              )}

              {/* 2. Múltiples Capturas y Archivos Adjuntos */}
              {ticket.attachments && ticket.attachments.length > 0 && (
                <div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '0.5rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    <Paperclip size={13} color="#6366f1" /> Archivos y Capturas ({ticket.attachments.length})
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

                            {/* Overlay en Hover */}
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
                                  title="Descargar imagen"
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
                            <Download size={10} /> Descargar
                          </a>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 3. Audio de Voz Dictado si existe */}
              {ticket.audioUrl && (
                <div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '0.4rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    <Mic size={13} color="#0284c7" /> Pista de Audio Dictada ({ticket.audioDuration || ''}s)
                  </label>
                  <audio src={ticket.audioUrl} controls style={{ width: '100%', height: '36px' }} />
                </div>
              )}

              {/* 4. Transcripción de Voz si existe */}
              {ticket.transcription && (
                <div style={{ backgroundColor: '#f0f9ff', padding: '0.75rem 1rem', borderRadius: '8px', border: '1px solid #bae6fd' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.75rem', fontWeight: 700, color: '#0369a1', marginBottom: '0.25rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    <Mic size={12} /> Transcripción de Voz
                  </label>
                  <p style={{ fontSize: '0.85rem', color: '#0c4a6e', fontStyle: 'italic', margin: 0 }}>
                    "{ticket.transcription}"
                  </p>
                </div>
              )}

              {/* Metadatos y Autor */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', backgroundColor: '#f8fafc', padding: '0.85rem', borderRadius: '8px', fontSize: '0.8rem', border: '1px solid var(--border)' }}>
                <div>
                  <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.75rem' }}>Reportado por:</span>
                  <strong style={{ display: 'flex', alignItems: 'center', gap: '4px', marginTop: '2px' }}>
                    <User size={12} color="#64748b" /> {ticket.authorName}
                  </strong>
                  <div style={{ fontSize: '0.75rem', color: '#64748b', marginLeft: '16px' }}>{ticket.authorEmail}</div>
                </div>
                <div>
                  <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.75rem' }}>Prioridad / Categoría:</span>
                  <strong style={{ display: 'flex', alignItems: 'center', gap: '4px', marginTop: '2px' }}>
                    <Tag size={12} color="#64748b" /> {ticket.priority.toUpperCase()} • {ticket.category.toUpperCase()}
                  </strong>
                </div>
              </div>

              {/* Descripción / Análisis IA con Markdown Formateado */}
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '0.4rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Descripción del Problema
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

              {/* Selector de cambio de estado */}
              <div style={{ backgroundColor: '#f8fafc', padding: '1rem', borderRadius: '8px', border: '1px solid var(--border)' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '0.6rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  <RefreshCw size={12} /> Cambiar Estado del Ticket
                </label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                  {(Object.keys(STATUS_CONFIG) as TicketStatus[]).map((st) => {
                    const conf = STATUS_CONFIG[st];
                    const isActive = ticket.status === st;
                    return (
                      <button
                        key={st}
                        type="button"
                        disabled={updatingStatus}
                        onClick={() => handleStatusChange(st)}
                        style={{
                          padding: '0.4rem 0.7rem',
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          borderRadius: '6px',
                          border: isActive ? `1.5px solid ${conf.color}` : '1px solid #cbd5e1',
                          backgroundColor: isActive ? conf.bg : 'white',
                          color: isActive ? conf.color : '#475569',
                          cursor: 'pointer',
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

            {/* Columna Derecha: Comentarios en Markdown */}
            <div style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column' }}>
              <CommentSection ticket={ticket} comments={comments} />
            </div>
          </div>
        </div>
      </div>

      {/* Modal Visor de Imagen Grande (Lightbox) con navegación */}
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
