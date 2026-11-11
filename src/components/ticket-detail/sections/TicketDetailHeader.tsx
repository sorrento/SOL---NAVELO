import React, { useState, useEffect } from 'react';
import {
  X,
  Pencil,
  Copy,
  Check,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  Trash2,
  RefreshCw,
  Archive,
  HelpCircle,
  Bot
} from 'lucide-react';
import { Ticket, STATUS_CONFIG } from '../../../types/ticket';
import { TicketComment } from '../../../types/ticket';
import { renderStatusIcon } from '../../../utils/statusIcons';
import { ticketService } from '../../../services/ticketService';
import { useConfirm } from '../../../context/ConfirmContext';
import { useToast } from '../../../context/ToastContext';
import { useAuth } from '../../../context/AuthContext';
import { DEFAULT_COPY_PROMPT_PREFIX } from '../../../types/systemConfig';

interface TicketDetailHeaderProps {
  ticket: Ticket;
  comments: TicketComment[];
  isDev: boolean;
  copyPromptPrefix?: string;
  isModalExpanded: boolean;
  setIsModalExpanded: React.Dispatch<React.SetStateAction<boolean>>;
  sameColumnTickets: Ticket[];
  currentIndex: number;
  hasPrev: boolean;
  hasNext: boolean;
  onPrevTicket: () => void;
  onNextTicket: () => void;
  onClose: () => void;
  onOpenClarification: (mode: 'create' | 'view' | 'answer') => void;
}

export const TicketDetailHeader: React.FC<TicketDetailHeaderProps> = ({
  ticket,
  comments,
  isDev,
  copyPromptPrefix,
  isModalExpanded,
  setIsModalExpanded,
  sameColumnTickets,
  currentIndex,
  hasPrev,
  hasNext,
  onPrevTicket,
  onNextTicket,
  onClose,
  onOpenClarification
}) => {
  const { currentUser } = useAuth();
  const { confirm } = useConfirm();
  const { toast } = useToast();

  const [isEditingCompany, setIsEditingCompany] = useState(false);
  const [companyInput, setCompanyInput] = useState(ticket.companyName || '');
  const [companiesList, setCompaniesList] = useState<string[]>([]);

  const [isEditingSubSection, setIsEditingSubSection] = useState(false);
  const [subSectionInput, setSubSectionInput] = useState(ticket.subSection || '');
  const [subSectionOptions, setSubSectionOptions] = useState<string[]>([]);

  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [titleInput, setTitleInput] = useState(ticket.title || '');
  const [isSavingTitle, setIsSavingTitle] = useState(false);

  const [isEditingConversationId, setIsEditingConversationId] = useState(false);
  const [conversationIdInput, setConversationIdInput] = useState(ticket.antigravityConversationId || '');
  const [copiedConversationId, setCopiedConversationId] = useState(false);
  const [isSavingConversationId, setIsSavingConversationId] = useState(false);

  const [copiedFullMd, setCopiedFullMd] = useState(false);

  useEffect(() => {
    setCompanyInput(ticket.companyName || '');
    setSubSectionInput(ticket.subSection || '');
    setTitleInput(ticket.title || '');
    setConversationIdInput(ticket.antigravityConversationId || '');
    setIsEditingCompany(false);
    setIsEditingSubSection(false);
    setIsEditingTitle(false);
    setIsEditingConversationId(false);

    ticketService.getCompanies().then(setCompaniesList);
    if (ticket.companyName) {
      ticketService.getSubSections(ticket.companyName).then(setSubSectionOptions);
    } else {
      setSubSectionOptions([]);
    }
  }, [ticket]);

  const currentStatusConf = STATUS_CONFIG[ticket.status] || STATUS_CONFIG.abierto;

  const handleSaveCompany = async (nameToSave: string) => {
    if (!ticket) return;
    const finalName = nameToSave.trim();
    await ticketService.updateTicketCompany(ticket.id, finalName);
    setIsEditingCompany(false);
    ticketService.getCompanies().then(setCompaniesList);
    if (finalName) {
      ticketService.getSubSections(finalName).then(setSubSectionOptions);
    } else {
      setSubSectionOptions([]);
    }
  };

  const handleDeleteCompanyDirect = async (companyToDelete: string) => {
    if (!companyToDelete) return;
    const confirmed = await confirm({
      title: `¿Eliminar empresa "${companyToDelete}"?`,
      message: `Esta acción quitará "${companyToDelete}" de la lista de empresas del sistema.\n\n¿Deseas desasignarla también de los tickets que la tengan asociada?`,
      confirmText: 'Sí, desasignar de tickets',
      cancelText: 'Sólo quitar de la lista',
      type: 'danger'
    });

    try {
      await ticketService.deleteCompany(companyToDelete, confirmed);
      toast.success(
        confirmed
          ? `Empresa "${companyToDelete}" eliminada y desasignada`
          : `Empresa "${companyToDelete}" eliminada de la lista`
      );
      ticketService.getCompanies().then(setCompaniesList);
      if (ticket?.companyName === companyToDelete) {
        setCompanyInput('');
        setIsEditingCompany(false);
      }
    } catch {
      toast.error('Error al eliminar la empresa');
    }
  };

  const handleSaveSubSection = async (subToSave?: string) => {
    if (!ticket) return;
    const cleanSub = (subToSave !== undefined ? subToSave : subSectionInput).trim();
    try {
      await ticketService.updateTicketSubSection(ticket.id, cleanSub);
      if (cleanSub && ticket.companyName) {
        await ticketService.addSubSection(ticket.companyName, cleanSub);
        ticketService.getSubSections(ticket.companyName).then(setSubSectionOptions);
      }
      setIsEditingSubSection(false);
      toast.success(cleanSub ? 'Subtipo actualizado' : 'Subtipo eliminado');
    } catch {
      toast.error('Error al actualizar el subtipo');
    }
  };

  const handleSaveConversationId = async () => {
    if (!ticket) return;
    const finalId = conversationIdInput.trim();
    setIsSavingConversationId(true);
    try {
      await ticketService.updateAntigravityConversationId(ticket.id, finalId);
      setIsEditingConversationId(false);
      toast.success(finalId ? 'Conversation ID actualizado' : 'Conversation ID eliminado');
    } catch {
      toast.error('Error al guardar el Conversation ID');
    } finally {
      setIsSavingConversationId(false);
    }
  };

  const handleSaveTitle = async () => {
    if (!ticket) return;
    const cleanTitle = titleInput.trim();
    if (!cleanTitle) {
      toast.error('El título no puede estar vacío');
      return;
    }
    if (cleanTitle === ticket.title) {
      setIsEditingTitle(false);
      return;
    }
    setIsSavingTitle(true);
    try {
      await ticketService.updateTicketTitle(ticket.id, cleanTitle);
      setIsEditingTitle(false);
      toast.success('Título actualizado');
    } catch {
      toast.error('Error al guardar el título');
    } finally {
      setIsSavingTitle(false);
    }
  };

  const handleCopyConversationId = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!ticket?.antigravityConversationId) return;
    try {
      await navigator.clipboard.writeText(ticket.antigravityConversationId.trim());
      setCopiedConversationId(true);
      toast.success('Conversation ID copiado al portapapeles');
      setTimeout(() => setCopiedConversationId(false), 2000);
    } catch {
      toast.error('No se pudo copiar el Conversation ID');
    }
  };

  const handleCopyFullTicketMd = async () => {
    if (!ticket) return;

    let md = `# [Ticket #${ticket.id}] ${ticket.title}\n\n`;
    md += `**Estado:** ${currentStatusConf.label}  \n`;
    if (ticket.companyName) {
      md += `**Empresa/App:** ${ticket.companyName}  \n`;
    }
    md += `**Reportado por:** ${ticket.authorName} (${ticket.authorEmail})  \n`;
    md += `**Prioridad:** ${ticket.priority.toUpperCase()} | **Categoría:** ${ticket.category.toUpperCase()}  \n`;
    md += `**Fecha de creación:** ${new Date(ticket.createdAt).toLocaleString('es-ES')}  \n`;
    if (ticket.deployVersion) {
      md += `**Versión desplegada:** ${ticket.deployVersion.split(/\r?\n/).map(l => l.trim()).filter(Boolean).join(' • ')}  \n`;
    }
    md += `\n---\n\n`;

    md += `## Petición / Descripción Inicial\n\n`;
    const requestText = ticket.transcription || ticket.rawInputText || ticket.description;
    if (requestText) {
      md += `${requestText.trim()}\n\n`;
    } else {
      md += `*(Sin texto de descripción o transcripción)*\n\n`;
    }

    if (ticket.attachments && ticket.attachments.length > 0) {
      md += `### Adjuntos de la petición:\n`;
      ticket.attachments.forEach((att) => {
        md += `- [${att.name}](${att.url})\n`;
      });
      md += `\n`;
    }

    if (ticket.checklist && ticket.checklist.length > 0) {
      md += `### Checklist / Sub-tareas:\n`;
      ticket.checklist.forEach((item) => {
        md += `- [${item.completed ? 'x' : ' '}] ${item.text}\n`;
      });
      md += `\n`;
    }

    if (ticket.activeClarification) {
      md += `### Aclaraciones / RFC\n\n`;
      md += `**Dev:** ${ticket.activeClarification.devName}  \n`;
      md += `**Entendimiento previo:**\n${ticket.activeClarification.understandingMarkdown}\n\n`;
      if (ticket.activeClarification.questions && ticket.activeClarification.questions.length > 0) {
        md += `**Preguntas y respuestas:**\n`;
        ticket.activeClarification.questions.forEach((q, idx) => {
          md += `${idx + 1}. **${q.question}**\n`;
          if (q.answer) {
            md += `   - *Respuesta:* ${q.answer}\n`;
          } else {
            md += `   - *(Pendiente de respuesta)*\n`;
          }
        });
        md += `\n`;
      }
    }

    md += `---\n\n## Hilo de Conversación / Comentarios (${comments.length})\n\n`;
    if (comments.length === 0) {
      md += `*(No hay comentarios registrados)*\n\n`;
    } else {
      comments.forEach((c, idx) => {
        const dateStr = new Date(c.createdAt).toLocaleString('es-ES');
        const roleLabel = c.authorRole === 'dev' ? '👨‍💻 Dev' : '👤 Usuario';
        md += `### #${idx + 1} - ${c.authorName} (${roleLabel}) - ${dateStr}\n\n`;
        if (c.statusChange) {
          md += `> **Cambio de estado:** ${STATUS_CONFIG[c.statusChange.from]?.label || c.statusChange.from} ➔ ${STATUS_CONFIG[c.statusChange.to]?.label || c.statusChange.to}\n\n`;
        }
        if (c.content) {
          md += `${c.content.trim()}\n\n`;
        }
        if (c.attachments && c.attachments.length > 0) {
          md += `**Adjuntos:**\n`;
          c.attachments.forEach((att) => {
            md += `- [${att.name}](${att.url})\n`;
          });
          md += `\n`;
        }
      });
    }

    try {
      await navigator.clipboard.writeText(md.trim());
      setCopiedFullMd(true);
      toast.success('Ticket completo copiado en formato Markdown');
      setTimeout(() => setCopiedFullMd(false), 2000);
    } catch {
      toast.error('No se pudo copiar el ticket al portapapeles');
    }
  };

  return (
    <div className="ticket-detail-header">
      <div className="ticket-detail-header-left">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.35rem', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '0.85rem', fontWeight: 800, color: 'var(--primary)', backgroundColor: 'var(--primary-light)', padding: '0.2rem 0.5rem', borderRadius: '4px' }}>
            #{ticket.id}
          </span>
          <span
            style={{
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
            }}
          >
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
                  } else if (val === '__DELETE__') {
                    if (ticket.companyName) {
                      handleDeleteCompanyDirect(ticket.companyName);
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
                  <option key={c} value={c}>{c}</option>
                ))}
                <option value="__NEW__">➕ Add new Company/App...</option>
                {ticket.companyName && (
                  <option value="__DELETE__" style={{ color: '#ef4444' }}>🗑️ Eliminar empresa "{ticket.companyName}" del sistema...</option>
                )}
              </select>
              {ticket.companyName && (
                <button
                  type="button"
                  onClick={() => handleDeleteCompanyDirect(ticket.companyName!)}
                  title={`Eliminar empresa "${ticket.companyName}" del sistema`}
                  style={{
                    backgroundColor: '#fee2e2',
                    color: '#ef4444',
                    border: '1px solid #fecaca',
                    borderRadius: '4px',
                    padding: '0.2rem 0.45rem',
                    fontSize: '0.7rem',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '3px'
                  }}
                >
                  <Trash2 size={12} />
                </button>
              )}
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
              title={currentUser.role === 'dev' ? 'Click to reassign company' : undefined}
              style={{
                fontSize: '0.75rem',
                fontWeight: 700,
                color: 'var(--primary)',
                backgroundColor: 'rgba(99, 102, 241, 0.08)',
                border: '1px solid rgba(99, 102, 241, 0.25)',
                padding: '0.2rem 0.55rem',
                borderRadius: '6px',
                cursor: currentUser.role === 'dev' ? 'pointer' : 'default',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px'
              }}
            >
              <span>{ticket.companyName}</span>
              {currentUser.role === 'dev' && <Pencil size={10} color="var(--primary)" style={{ opacity: 0.8 }} />}
            </span>
          ) : (
            currentUser.role === 'dev' ? (
              <span
                onClick={() => {
                  setCompanyInput('');
                  setIsEditingCompany(true);
                }}
                title="Click to assign company"
                style={{
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  color: 'var(--text-muted)',
                  backgroundColor: '#f8fafc',
                  border: '1px dashed var(--border)',
                  padding: '0.2rem 0.55rem',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px'
                }}
              >
                <span>+ Assign Company</span>
                <Pencil size={10} color="var(--text-muted)" style={{ opacity: 0.8 }} />
              </span>
            ) : null
          )}

          {/* Subsección / Subtipo Tag & Selector */}
          {isEditingSubSection ? (
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              <select
                autoFocus
                value={subSectionInput}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === '__NEW__') {
                    const custom = window.prompt('Introduce el nombre del subtipo / subsección:');
                    if (custom && custom.trim()) {
                      handleSaveSubSection(custom.trim());
                    }
                  } else if (val === '__NONE__') {
                    handleSaveSubSection('');
                  } else {
                    handleSaveSubSection(val);
                  }
                }}
                style={{
                  padding: '0.2rem 0.5rem',
                  fontSize: '0.75rem',
                  border: '1.5px solid #0f766e',
                  borderRadius: '6px',
                  backgroundColor: '#fff',
                  color: '#0f766e',
                  fontWeight: 700,
                  outline: 'none',
                  cursor: 'pointer'
                }}
              >
                <option value="">-- Seleccionar subtipo --</option>
                {subSectionOptions.map((sub) => (
                  <option key={sub} value={sub}>{sub}</option>
                ))}
                <option value="__NEW__">➕ Añadir nuevo subtipo...</option>
                {ticket.subSection && (
                  <option value="__NONE__">❌ Quitar subtipo</option>
                )}
              </select>
              <button
                type="button"
                onClick={() => setIsEditingSubSection(false)}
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
          ) : ticket.subSection ? (
            <span
              onClick={() => {
                if (currentUser.role === 'dev') {
                  setSubSectionInput(ticket.subSection || '');
                  setIsEditingSubSection(true);
                }
              }}
              title={currentUser.role === 'dev' ? 'Haz clic para cambiar o quitar el subtipo' : undefined}
              style={{
                fontSize: '0.75rem',
                fontWeight: 700,
                color: '#ffffff',
                backgroundColor: '#0f766e',
                border: '1px solid #0d9488',
                padding: '0.2rem 0.55rem',
                borderRadius: '6px',
                cursor: currentUser.role === 'dev' ? 'pointer' : 'default',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px'
              }}
            >
              <span>{ticket.subSection}</span>
              {currentUser.role === 'dev' && <Pencil size={10} color="#ffffff" style={{ opacity: 0.8 }} />}
            </span>
          ) : (
            currentUser.role === 'dev' ? (
              <span
                onClick={() => {
                  setSubSectionInput('');
                  setIsEditingSubSection(true);
                }}
                title="Haz clic para agregar un subtipo a este ticket"
                style={{
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  color: '#0f766e',
                  backgroundColor: '#f0fdfa',
                  border: '1px dashed #0d9488',
                  padding: '0.2rem 0.55rem',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px'
                }}
              >
                <span>+ Subtipo</span>
                <Pencil size={10} color="#0f766e" style={{ opacity: 0.8 }} />
              </span>
            ) : null
          )}

          {/* Antigravity Conversation ID (Solo visible y editable para Dev) */}
          {currentUser.role === 'dev' && (
            isEditingConversationId ? (
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <input
                  type="text"
                  autoFocus
                  placeholder="ID de conversación Antigravity..."
                  value={conversationIdInput}
                  onChange={(e) => setConversationIdInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSaveConversationId();
                    if (e.key === 'Escape') {
                      setIsEditingConversationId(false);
                      setConversationIdInput(ticket.antigravityConversationId || '');
                    }
                  }}
                  style={{
                    padding: '0.2rem 0.5rem',
                    fontSize: '0.72rem',
                    fontFamily: 'monospace',
                    border: '1.5px solid #7c3aed',
                    borderRadius: '6px',
                    backgroundColor: '#fff',
                    color: '#6d28d9',
                    fontWeight: 600,
                    outline: 'none',
                    minWidth: '220px'
                  }}
                />
                <button
                  type="button"
                  disabled={isSavingConversationId}
                  onClick={handleSaveConversationId}
                  title="Guardar Conversation ID"
                  style={{
                    backgroundColor: '#7c3aed',
                    color: '#fff',
                    border: 'none',
                    borderRadius: '4px',
                    padding: '0.2rem 0.45rem',
                    fontSize: '0.7rem',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center'
                  }}
                >
                  <Check size={11} />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsEditingConversationId(false);
                    setConversationIdInput(ticket.antigravityConversationId || '');
                  }}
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
                  <X size={11} />
                </button>
              </div>
            ) : ticket.antigravityConversationId ? (
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                <span
                  onClick={() => {
                    setConversationIdInput(ticket.antigravityConversationId || '');
                    setIsEditingConversationId(true);
                  }}
                  title="Haz clic para editar el Conversation ID"
                  style={{
                    fontSize: '0.72rem',
                    fontFamily: 'monospace',
                    fontWeight: 700,
                    color: '#6d28d9',
                    backgroundColor: '#f5f3ff',
                    border: '1px solid #ddd6fe',
                    padding: '0.2rem 0.55rem',
                    borderRadius: '6px',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px'
                  }}
                >
                  <Bot size={12} color="#7c3aed" />
                  <span>
                    {ticket.antigravityConversationId.length > 20
                      ? `${ticket.antigravityConversationId.slice(0, 8)}...${ticket.antigravityConversationId.slice(-6)}`
                      : ticket.antigravityConversationId}
                  </span>
                  <Pencil size={10} color="#7c3aed" style={{ opacity: 0.7 }} />
                </span>

                <button
                  type="button"
                  onClick={handleCopyConversationId}
                  title={copiedConversationId ? 'Copiado al portapapeles' : `Copiar Conversation ID completo: ${ticket.antigravityConversationId}`}
                  style={{
                    background: copiedConversationId ? '#dcfce7' : '#ede9fe',
                    border: `1px solid ${copiedConversationId ? '#86efac' : '#c4b5fd'}`,
                    color: copiedConversationId ? '#15803d' : '#6d28d9',
                    padding: '3px 5px',
                    borderRadius: '4px',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    transition: 'all 0.15s ease'
                  }}
                >
                  {copiedConversationId ? <Check size={11} /> : <Copy size={11} />}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setConversationIdInput('');
                  setIsEditingConversationId(true);
                }}
                title="Asignar Conversation ID de Antigravity para este ticket"
                style={{
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  color: '#7c3aed',
                  backgroundColor: '#faf5ff',
                  border: '1px dashed #c084fc',
                  padding: '0.2rem 0.55rem',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  transition: 'all 0.15s ease'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = '#f3e8ff';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = '#faf5ff';
                }}
              >
                <Bot size={13} color="#7c3aed" />
                <span>+ Conversation ID</span>
              </button>
            )
          )}
        </div>

        {isEditingTitle ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '0.25rem', width: '100%' }}>
            <input
              type="text"
              autoFocus
              value={titleInput}
              onChange={(e) => setTitleInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleSaveTitle();
                } else if (e.key === 'Escape') {
                  e.preventDefault();
                  setTitleInput(ticket.title);
                  setIsEditingTitle(false);
                }
              }}
              placeholder="Título del ticket..."
              style={{
                flex: 1,
                minWidth: 0,
                fontSize: '1.2rem',
                fontWeight: 700,
                color: 'var(--text-main)',
                backgroundColor: 'var(--bg-main, #ffffff)',
                border: '1.5px solid var(--primary)',
                borderRadius: '6px',
                padding: '4px 10px',
                outline: 'none'
              }}
            />
            <button
              type="button"
              disabled={isSavingTitle}
              onClick={handleSaveTitle}
              title="Guardar título (Enter)"
              style={{
                backgroundColor: 'var(--primary)',
                color: 'white',
                border: 'none',
                borderRadius: '6px',
                padding: '6px 8px',
                cursor: isSavingTitle ? 'not-allowed' : 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'all 0.15s ease',
                flexShrink: 0
              }}
            >
              <Check size={16} />
            </button>
            <button
              type="button"
              onClick={() => {
                setTitleInput(ticket.title);
                setIsEditingTitle(false);
              }}
              title="Cancelar (Esc)"
              style={{
                backgroundColor: '#f8fafc',
                color: '#64748b',
                border: '1px solid #cbd5e1',
                borderRadius: '6px',
                padding: '6px 8px',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'all 0.15s ease',
                flexShrink: 0
              }}
            >
              <X size={16} />
            </button>
          </div>
        ) : (
          <h2
            className="ticket-detail-title"
            onClick={() => {
              setTitleInput(ticket.title);
              setIsEditingTitle(true);
            }}
            title="Haz clic para editar el título"
            style={{
              fontSize: '1.25rem',
              fontWeight: 800,
              color: 'var(--text-main)',
              marginTop: '0.25rem',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '2px 6px',
              marginLeft: '-6px',
              borderRadius: '6px',
              transition: 'all 0.15s ease'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = 'rgba(0, 0, 0, 0.04)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = 'transparent';
            }}
          >
            <span>{ticket.title}</span>
            <Pencil size={14} style={{ opacity: 0.5, flexShrink: 0 }} />
          </h2>
        )}
      </div>

      <div className="ticket-detail-header-actions">
        {/* Botón Copiar Ticket completo en Markdown */}
        <button
          type="button"
          onClick={handleCopyFullTicketMd}
          title="Copiar ticket completo en Markdown (petición, adjuntos y comentarios)"
          style={{
            background: copiedFullMd ? '#f0fdf4' : '#f8fafc',
            border: `1px solid ${copiedFullMd ? '#86efac' : '#cbd5e1'}`,
            color: copiedFullMd ? '#16a34a' : '#475569',
            padding: '0.4rem',
            borderRadius: '6px',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transition: 'all 0.15s ease'
          }}
          onMouseEnter={(e) => {
            if (!copiedFullMd) e.currentTarget.style.backgroundColor = '#f1f5f9';
          }}
          onMouseLeave={(e) => {
            if (!copiedFullMd) e.currentTarget.style.backgroundColor = '#f8fafc';
          }}
        >
          {copiedFullMd ? <Check size={16} /> : <Copy size={16} />}
        </button>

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
                    } catch {
                      toast.error('No se pudo restaurar el ticket');
                    }
                  }
                }}
                title="Restaurar ticket al tablero activo"
                style={{
                  background: '#f0fdf4',
                  border: '1px solid #bbf7d0',
                  color: '#15803d',
                  padding: '0.4rem',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transition: 'all 0.15s ease'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = '#dcfce7';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = '#f0fdf4';
                }}
              >
                <RefreshCw size={16} />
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
                    } catch {
                      toast.error('No se pudo archivar el ticket', 'Error');
                    }
                  }
                }}
                title="Archivar ticket"
                style={{
                  background: '#fff7ed',
                  border: '1px solid #fed7aa',
                  color: '#c2410c',
                  padding: '0.4rem',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transition: 'all 0.15s ease'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = '#ffedd5';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = '#fff7ed';
                }}
              >
                <Archive size={16} />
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
                    } catch {
                      toast.error('No se pudo eliminar el ticket');
                    }
                  }
                }}
                title="Eliminar ticket definitivamente (Solo brain@npr.cl)"
                style={{
                  background: '#fef2f2',
                  border: '1px solid #fecaca',
                  color: '#dc2626',
                  padding: '0.4rem',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transition: 'all 0.15s ease'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = '#fee2e2';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = '#fef2f2';
                }}
              >
                <Trash2 size={16} />
              </button>
            )}
          </>
        )}

        {/* Botón de Aclaraciones (RFC) */}
        {isDev ? (
          <button
            type="button"
            onClick={() => {
              onOpenClarification(
                ticket.activeClarification && ticket.activeClarification.status === 'pending'
                  ? 'view'
                  : 'create'
              );
            }}
            title={
              ticket.activeClarification && ticket.activeClarification.status === 'pending'
                ? 'Ver Aclaraciones Activas'
                : 'Pedir Aclaraciones (RFC)'
            }
            style={{
              background: ticket.status === 'requiere_info' ? '#fef2f2' : '#eff6ff',
              border: `1px solid ${ticket.status === 'requiere_info' ? '#fecaca' : '#bfdbfe'}`,
              color: ticket.status === 'requiere_info' ? '#dc2626' : '#2563eb',
              padding: '0.4rem',
              borderRadius: '6px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'all 0.15s ease'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.filter = 'brightness(0.96)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.filter = 'none';
            }}
          >
            <HelpCircle size={16} />
          </button>
        ) : (
          ticket.activeClarification && (
            <button
              type="button"
              onClick={() => {
                onOpenClarification(
                  ticket.activeClarification?.status === 'pending' ? 'answer' : 'view'
                );
              }}
              title={
                ticket.activeClarification.status === 'pending'
                  ? 'Responder Preguntas Pendientes'
                  : 'Ver Aclaraciones'
              }
              style={{
                background: ticket.activeClarification.status === 'pending' ? '#fff7ed' : '#f0fdf4',
                border: `1px solid ${ticket.activeClarification.status === 'pending' ? '#fed7aa' : '#bbf7d0'}`,
                color: ticket.activeClarification.status === 'pending' ? '#ea580c' : '#16a34a',
                padding: '0.4rem',
                borderRadius: '6px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                animation: ticket.activeClarification.status === 'pending' ? 'pulse 2s infinite' : 'none'
              }}
            >
              <HelpCircle size={16} />
            </button>
          )
        )}

        {sameColumnTickets.length > 1 && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              backgroundColor: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: '8px',
              padding: '2px 6px',
              marginRight: '0.25rem'
            }}
          >
            <button
              type="button"
              disabled={!hasPrev}
              onClick={onPrevTicket}
              title="Ticket anterior (o flecha izquierda ←)"
              style={{
                background: 'none',
                border: 'none',
                cursor: hasPrev ? 'pointer' : 'not-allowed',
                opacity: hasPrev ? 1 : 0.35,
                padding: '4px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: '4px',
                color: '#475569',
                transition: 'background 0.15s ease'
              }}
              onMouseEnter={(e) => {
                if (hasPrev) e.currentTarget.style.backgroundColor = '#e2e8f0';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = 'transparent';
              }}
            >
              <ChevronLeft size={16} />
            </button>

            <span
              style={{
                fontSize: '0.72rem',
                fontWeight: 700,
                color: '#64748b',
                padding: '0 4px',
                whiteSpace: 'nowrap',
                userSelect: 'none'
              }}
              title={`Navegando en columna '${currentStatusConf.label}'`}
            >
              {currentIndex + 1} de {sameColumnTickets.length}
            </span>

            <button
              type="button"
              disabled={!hasNext}
              onClick={onNextTicket}
              title="Siguiente ticket (o flecha derecha →)"
              style={{
                background: 'none',
                border: 'none',
                cursor: hasNext ? 'pointer' : 'not-allowed',
                opacity: hasNext ? 1 : 0.35,
                padding: '4px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: '4px',
                color: '#475569',
                transition: 'background 0.15s ease'
              }}
              onMouseEnter={(e) => {
                if (hasNext) e.currentTarget.style.backgroundColor = '#e2e8f0';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = 'transparent';
              }}
            >
              <ChevronRight size={16} />
            </button>
          </div>
        )}

        {/* Botón para expandir / contraer tamaño de la ventana modal */}
        <button
          type="button"
          onClick={() => setIsModalExpanded(prev => !prev)}
          title={isModalExpanded ? "Restaurar tamaño normal" : "Maximizar ventana de ticket"}
          style={{
            background: isModalExpanded ? '#eff6ff' : 'none',
            border: isModalExpanded ? '1px solid #bfdbfe' : '1px solid transparent',
            cursor: 'pointer',
            color: isModalExpanded ? '#1d4ed8' : 'var(--text-muted)',
            padding: '4px',
            borderRadius: '6px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transition: 'all 0.15s ease'
          }}
          onMouseEnter={(e) => {
            if (!isModalExpanded) e.currentTarget.style.backgroundColor = '#f1f5f9';
          }}
          onMouseLeave={(e) => {
            if (!isModalExpanded) e.currentTarget.style.backgroundColor = 'transparent';
          }}
        >
          {isModalExpanded ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
        </button>

        <button
          onClick={onClose}
          title="Cerrar (Esc)"
          style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', padding: '4px', borderRadius: '6px' }}
        >
          <X size={20} />
        </button>
      </div>
    </div>
  );
};
