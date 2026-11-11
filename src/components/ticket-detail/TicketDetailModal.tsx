import React, { useState, useEffect, useRef } from 'react';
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
  Trash2,
  Copy,
  Check,
  Timer,
  CheckCircle,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  PackageCheck,
  BellOff,
  Bot,
  Maximize2,
  Minimize2,
  Building2,
  Pencil,
  Plus,
  Loader2,
  CheckSquare,
  Square,
  ListTodo,
  FileCode
} from 'lucide-react';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { Ticket, TicketStatus, TicketAttachment, TicketChecklistItem, STATUS_CONFIG } from '../../types/ticket';
import { useAuth } from '../../context/AuthContext';
import { ticketService } from '../../services/ticketService';
import { emailService } from '../../services/emailService';
import { CommentSection } from './CommentSection';
import { TicketComment } from '../../types/ticket';
import { ImageLightboxModal, LightboxImage } from '../common/ImageLightboxModal';
import { renderStatusIcon } from '../../utils/statusIcons';
import { useConfirm } from '../../context/ConfirmContext';
import { useToast } from '../../context/ToastContext';
import { calculateTicketSla, formatDuration } from '../../utils/slaUtils';
import { getFileTypeInfo, downloadFileCleanly, copyImageToClipboard } from '../../utils/fileUtils';
import { formatMarkdownArrows } from '../../utils/markdownUtils';
import { ClarificationModal } from './ClarificationModal';
import { OwnershipHistoryModal } from './OwnershipHistoryModal';
import { systemSettingsService } from '../../services/systemSettingsService';
import { DEFAULT_COPY_PROMPT_PREFIX } from '../../types/systemConfig';

interface TicketDetailModalProps {
  ticket: Ticket | null;
  tickets?: Ticket[];
  onSelectTicket?: (ticket: Ticket) => void;
  onClose: () => void;
}

export const TicketDetailModal: React.FC<TicketDetailModalProps> = ({
  ticket,
  tickets = [],
  onSelectTicket,
  onClose
}) => {
  const { currentUser, isDev } = useAuth();
  const { confirm } = useConfirm();
  const { toast } = useToast();
  const [comments, setComments] = useState<TicketComment[]>([]);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [activeImageIndex, setActiveImageIndex] = useState<number | null>(null);
  const [isEditingCompany, setIsEditingCompany] = useState(false);
  const [companyInput, setCompanyInput] = useState('');
  const [companiesList, setCompaniesList] = useState<string[]>([]);
  const [isEditingSubSection, setIsEditingSubSection] = useState(false);
  const [subSectionInput, setSubSectionInput] = useState('');
  const [subSectionOptions, setSubSectionOptions] = useState<string[]>([]);
  const [copiedTranscription, setCopiedTranscription] = useState(false);
  const [copiedFullMd, setCopiedFullMd] = useState(false);
  const [showRawTranscription, setShowRawTranscription] = useState(false);
  const [copiedImageId, setCopiedImageId] = useState<string | null>(null);
  const [copyPromptPrefix, setCopyPromptPrefix] = useState<string>(DEFAULT_COPY_PROMPT_PREFIX);
  const [isClarificationOpen, setIsClarificationOpen] = useState(false);
  const [clarificationModalMode, setClarificationModalMode] = useState<'create' | 'answer' | 'view'>('view');
  const [silentStatusNotify, setSilentStatusNotify] = useState(false);
  const [isModalExpanded, setIsModalExpanded] = useState(false);
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [titleInput, setTitleInput] = useState('');
  const [isSavingTitle, setIsSavingTitle] = useState(false);
  const [isEditingDescription, setIsEditingDescription] = useState(false);
  const [descriptionInput, setDescriptionInput] = useState('');
  const [isSavingDescription, setIsSavingDescription] = useState(false);
  const [isUploadingAttachments, setIsUploadingAttachments] = useState(false);
  const [deletingAttachmentId, setDeletingAttachmentId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [newChecklistText, setNewChecklistText] = useState('');
  const [isAddingChecklistItem, setIsAddingChecklistItem] = useState(false);
  const [isGeneratingChecklist, setIsGeneratingChecklist] = useState(false);
  const [isEditingConversationId, setIsEditingConversationId] = useState(false);
  const [conversationIdInput, setConversationIdInput] = useState('');
  const [copiedConversationId, setCopiedConversationId] = useState(false);
  const [isSavingConversationId, setIsSavingConversationId] = useState(false);
  const [isOwnershipHistoryOpen, setIsOwnershipHistoryOpen] = useState(false);
  const backdropPointerRef = useRef({ startedOutside: false, endedOutside: false });

  const currentSla = React.useMemo(() => {
    if (!ticket) return null;
    return calculateTicketSla(ticket, comments);
  }, [ticket, comments]);

  useEffect(() => {
    ticketService.getCompanies().then(setCompaniesList);
    const unsub = systemSettingsService.subscribeSettings((settings) => {
      if (settings?.copyPromptPrefix !== undefined) {
        setCopyPromptPrefix(settings.copyPromptPrefix);
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!ticket) return;
    setCompanyInput(ticket.companyName || '');
    setSubSectionInput(ticket.subSection || '');
    setIsEditingSubSection(false);
    if (ticket.companyName) {
      ticketService.getSubSections(ticket.companyName).then(setSubSectionOptions);
    } else {
      setSubSectionOptions([]);
    }
    setTitleInput(ticket.title || '');
    setIsEditingTitle(false);
    setDescriptionInput(ticket.description || ticket.transcription || ticket.rawInputText || '');
    setIsEditingDescription(false);
    setConversationIdInput(ticket.antigravityConversationId || '');
    setIsEditingConversationId(false);
    const unsub = ticketService.subscribeComments(ticket.id, (list) => {
      setComments(list);
    });
    return () => unsub();
  }, [ticket]);

  // Lista de tickets en la misma columna / estado
  const sameColumnTickets = React.useMemo(() => {
    if (!ticket) return [];
    return tickets.filter((t) => t.status === ticket.status);
  }, [tickets, ticket?.status]);

  const currentIndex = React.useMemo(() => {
    if (!ticket || sameColumnTickets.length === 0) return -1;
    return sameColumnTickets.findIndex((t) => t.id === ticket.id);
  }, [ticket, sameColumnTickets]);

  const hasPrev = currentIndex > 0;
  const hasNext = currentIndex >= 0 && currentIndex < sameColumnTickets.length - 1;

  const handlePrevTicket = React.useCallback(() => {
    if (hasPrev && onSelectTicket) {
      onSelectTicket(sameColumnTickets[currentIndex - 1]);
    }
  }, [hasPrev, currentIndex, sameColumnTickets, onSelectTicket]);

  const handleNextTicket = React.useCallback(() => {
    if (hasNext && onSelectTicket) {
      onSelectTicket(sameColumnTickets[currentIndex + 1]);
    }
  }, [hasNext, currentIndex, sameColumnTickets, onSelectTicket]);

  // Keyboard navigation: Escape to close, Left/Right arrows to navigate
  useEffect(() => {
    if (!ticket) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignorar si el usuario está en un input, textarea o contenido editable
      const activeEl = document.activeElement;
      const isInput =
        activeEl instanceof HTMLInputElement ||
        activeEl instanceof HTMLTextAreaElement ||
        activeEl instanceof HTMLSelectElement ||
        (activeEl && (activeEl as HTMLElement).isContentEditable);

      if (e.key === 'Escape' && activeImageIndex === null) {
        onClose();
        return;
      }

      if (isInput) return;

      if (e.key === 'ArrowLeft') {
        if (hasPrev) {
          e.preventDefault();
          handlePrevTicket();
        }
      } else if (e.key === 'ArrowRight') {
        if (hasNext) {
          e.preventDefault();
          handleNextTicket();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [ticket, activeImageIndex, onClose, hasPrev, hasNext, handlePrevTicket, handleNextTicket]);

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
    } catch (err) {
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
    } catch (err) {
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
    } catch (err) {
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
    } catch (err) {
      toast.error('Error al guardar el título');
    } finally {
      setIsSavingTitle(false);
    }
  };

  const handleSaveDescription = async () => {
    if (!ticket) return;
    const cleanDesc = descriptionInput.trim();
    const currentDesc = (ticket.description || ticket.transcription || ticket.rawInputText || '').trim();
    if (cleanDesc === currentDesc) {
      setIsEditingDescription(false);
      return;
    }
    setIsSavingDescription(true);
    try {
      await ticketService.updateTicketDescription(ticket.id, cleanDesc);
      setIsEditingDescription(false);
      toast.success('Descripción actualizada');
    } catch (err) {
      toast.error('Error al guardar la descripción');
    } finally {
      setIsSavingDescription(false);
    }
  };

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

  const handleToggleChecklistItem = async (itemId: string) => {
    if (!ticket) return;
    const currentList = ticket.checklist || [];
    const updated = currentList.map(item => {
      if (item.id === itemId) {
        const nextCompleted = !item.completed;
        return {
          ...item,
          completed: nextCompleted,
          completedAt: nextCompleted ? new Date().toISOString() : undefined,
          completedBy: nextCompleted ? (currentUser?.name || 'Usuario') : undefined
        };
      }
      return item;
    });
    try {
      await ticketService.updateTicketChecklist(ticket.id, updated);
    } catch (err) {
      toast.error('Error al actualizar checklist');
    }
  };

  const handleAddChecklistItem = async () => {
    if (!ticket) return;
    const cleanText = newChecklistText.trim();
    if (!cleanText) return;
    const currentList = ticket.checklist || [];
    const newItem: TicketChecklistItem = {
      id: `chk_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      text: cleanText,
      completed: false
    };
    const updated = [...currentList, newItem];
    try {
      await ticketService.updateTicketChecklist(ticket.id, updated);
      setNewChecklistText('');
      setIsAddingChecklistItem(false);
    } catch (err) {
      toast.error('Error al agregar ítem al checklist');
    }
  };

  const handleDeleteChecklistItem = async (itemId: string) => {
    if (!ticket) return;
    const currentList = ticket.checklist || [];
    const updated = currentList.filter(item => item.id !== itemId);
    try {
      await ticketService.updateTicketChecklist(ticket.id, updated);
    } catch (err) {
      toast.error('Error al eliminar ítem');
    }
  };

  const handleRemoveChecklistCompletely = async () => {
    if (!ticket) return;
    const confirmed = await confirm({
      title: 'Eliminar Checklist',
      message: '¿Estás seguro de que deseas eliminar todas las sub-tareas de este ticket?',
      confirmText: 'Eliminar checklist',
      cancelText: 'Cancelar',
      type: 'danger'
    });
    if (!confirmed) return;
    try {
      await ticketService.updateTicketChecklist(ticket.id, []);
      toast.success('Checklist eliminado');
    } catch (err) {
      toast.error('Error al eliminar checklist');
    }
  };

  const handleGenerateChecklistFromDescription = async () => {
    if (!ticket) return;
    const textContent = (ticket.description || ticket.transcription || ticket.rawInputText || '').trim();
    if (!textContent) {
      toast.error('No hay descripción disponible para extraer tareas');
      return;
    }

    if (ticket.checklist && ticket.checklist.length > 0) {
      const confirmReplace = await confirm({
        title: 'Generar Checklist con IA',
        message: 'Este ticket ya contiene tareas en su checklist. ¿Deseas agregar las nuevas tareas al checklist existente o reemplazarlo?',
        confirmText: 'Agregar a la lista',
        cancelText: 'Cancelar',
        type: 'info'
      });
      if (!confirmReplace) return;
    }

    setIsGeneratingChecklist(true);
    try {
      let taskStrings: string[] = [];

      // 1. Intentar con Gemini
      const apiKey = import.meta.env.VITE_GEMINI_API_KEY || '';
      if (apiKey) {
        try {
          const genAI = new GoogleGenerativeAI(apiKey);
          const model = genAI.getGenerativeModel({ model: 'gemini-3.5-flash-lite' });

          const prompt = `Eres un Lead Software Developer y gestor técnico. A partir de la siguiente descripción de una petición de software, extrae un listado de tareas técnicas claras, concretas y procesables para un checklist de desarrollo.
Reglas:
- Cada tarea debe comenzar con un verbo en infinitivo o un objetivo claro (ej: "Implementar campo editable...", "Renombrar sección...", "Ampliar vista de haberes...").
- Mantén cada tarea concisa (máximo 12-15 palabras).
- No inventes requerimientos que no estén en el texto.
- Devuelve ÚNICAMENTE un array JSON válido de strings con las tareas (por ejemplo: ["Tarea 1", "Tarea 2"]).

DESCRIPCIÓN DE LA PETICIÓN:
${textContent}`;

          const res = await model.generateContent(prompt);
          const responseText = res.response.text() || '';
          const cleanedJson = responseText.replace(/```json/gi, '').replace(/```/gi, '').trim();
          const parsed = JSON.parse(cleanedJson);
          if (Array.isArray(parsed) && parsed.length > 0) {
            taskStrings = parsed.map((item: any) => String(item).trim()).filter(Boolean);
          }
        } catch (geminiErr) {
          console.warn('Fallo generación con Gemini, usando extracción heurística:', geminiErr);
        }
      }

      // 2. Fallback heurístico si no hay API key o si falló la IA
      if (taskStrings.length === 0) {
        const rawLines = textContent.split(/\r?\n|(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚ])/).map(l => l.trim()).filter(Boolean);
        for (const line of rawLines) {
          const clean = line.replace(/^[-*•\d.)\]\s]+/, '').trim();
          if (clean.length > 15 && clean.length < 180) {
            taskStrings.push(clean);
          }
        }
      }

      if (taskStrings.length === 0) {
        toast.error('No se pudieron extraer tareas de la descripción');
        return;
      }

      const existingItems = ticket.checklist || [];
      const newItems: TicketChecklistItem[] = taskStrings.map((taskText, idx) => ({
        id: `chk_${Date.now()}_${idx}_${Math.random().toString(36).substring(2, 6)}`,
        text: taskText,
        completed: false
      }));

      const mergedList = [...existingItems, ...newItems];
      await ticketService.updateTicketChecklist(ticket.id, mergedList);
      toast.success(`Se generaron ${newItems.length} tareas a partir de la descripción`);
    } catch (err) {
      console.error('Error generando checklist con IA:', err);
      toast.error('Error al generar la lista de tareas');
    } finally {
      setIsGeneratingChecklist(false);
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
      if (!silentStatusNotify) {
        await emailService.notifyStatusChanged(ticket, ticket.status, newStatus, currentUser.name);
      }
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleCopyTranscription = async () => {
    const textContent = ticket.transcription || ticket.rawInputText || ticket.description || '';
    const promptText = (copyPromptPrefix !== undefined ? copyPromptPrefix : DEFAULT_COPY_PROMPT_PREFIX).trim();
    const prefix = promptText ? `${promptText}\n---\n` : '';
    const fullTextToCopy = `${prefix}${textContent}`;

    try {
      await navigator.clipboard.writeText(fullTextToCopy);
      setCopiedTranscription(true);
      toast.success('Copiado al portapapeles con formato de análisis');
      setTimeout(() => setCopiedTranscription(false), 2000);
    } catch (err) {
      toast.error('No se pudo copiar al portapapeles');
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
    } catch (err) {
      toast.error('No se pudo copiar el ticket al portapapeles');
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

  return (
    <>
      <div
        className="ticket-detail-backdrop"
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
        onPointerDown={(event) => {
          const startedOutside = event.target === event.currentTarget;
          backdropPointerRef.current = { startedOutside, endedOutside: false };
        }}
        onPointerUp={(event) => {
          backdropPointerRef.current.endedOutside = event.target === event.currentTarget;
        }}
        onClick={(event) => {
          const { startedOutside, endedOutside } = backdropPointerRef.current;
          backdropPointerRef.current = { startedOutside: false, endedOutside: false };
          if (event.target === event.currentTarget && startedOutside && endedOutside) {
            onClose();
          }
        }}
      >
        <div
          className={`ticket-detail-dialog ${isModalExpanded ? 'is-expanded' : ''}`}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Modal Header */}
          <div className="ticket-detail-header">
            <div className="ticket-detail-header-left">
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
                    <Building2 size={13} color="#0f766e" />
                    <span>{ticket.companyName}</span>
                    {currentUser.role === 'dev' && <Pencil size={10} color="#0f766e" style={{ opacity: 0.7 }} />}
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
                      + Subtipo
                    </span>
                  ) : null
                )}
                {/* Antigravity Conversation ID (Solo visible y editable para Dev) */}
                {isDev && (
                  isEditingConversationId ? (
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', backgroundColor: '#f5f3ff', padding: '2px 6px', borderRadius: '6px', border: '1px solid #c4b5fd' }}>
                      <Bot size={13} color="#7c3aed" />
                      <input
                        type="text"
                        autoFocus
                        placeholder="Conversation ID (UUID)..."
                        value={conversationIdInput}
                        onChange={(e) => setConversationIdInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleSaveConversationId();
                          } else if (e.key === 'Escape') {
                            e.preventDefault();
                            setConversationIdInput(ticket.antigravityConversationId || '');
                            setIsEditingConversationId(false);
                          }
                        }}
                        style={{
                          fontSize: '0.72rem',
                          fontFamily: 'monospace',
                          padding: '0.15rem 0.35rem',
                          border: '1px solid #a78bfa',
                          borderRadius: '4px',
                          outline: 'none',
                          width: '190px',
                          color: '#5b21b6',
                          backgroundColor: '#ffffff'
                        }}
                      />
                      <button
                        type="button"
                        disabled={isSavingConversationId}
                        onClick={handleSaveConversationId}
                        title="Guardar Conversation ID (Enter)"
                        style={{
                          backgroundColor: '#7c3aed',
                          color: 'white',
                          border: 'none',
                          borderRadius: '4px',
                          padding: '0.18rem 0.45rem',
                          fontSize: '0.68rem',
                          fontWeight: 700,
                          cursor: isSavingConversationId ? 'not-allowed' : 'pointer'
                        }}
                      >
                        {isSavingConversationId ? '...' : 'OK'}
                      </button>
                      <button
                        type="button"
                        disabled={isSavingConversationId}
                        onClick={() => {
                          setConversationIdInput(ticket.antigravityConversationId || '');
                          setIsEditingConversationId(false);
                        }}
                        title="Cancelar (Esc)"
                        style={{
                          backgroundColor: '#e2e8f0',
                          color: '#475569',
                          border: 'none',
                          borderRadius: '4px',
                          padding: '0.18rem 0.35rem',
                          fontSize: '0.68rem',
                          cursor: 'pointer'
                        }}
                      >
                        ✕
                      </button>
                    </div>
                  ) : ticket.antigravityConversationId ? (
                    <div
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        backgroundColor: '#f5f3ff',
                        border: '1px solid #ddd6fe',
                        borderRadius: '6px',
                        padding: '0.15rem 0.45rem',
                        fontSize: '0.72rem'
                      }}
                    >
                      <span
                        onClick={() => {
                          setConversationIdInput(ticket.antigravityConversationId || '');
                          setIsEditingConversationId(true);
                        }}
                        title="Haz clic para editar el Conversation ID de Antigravity"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          cursor: 'pointer',
                          color: '#6d28d9',
                          fontWeight: 700
                        }}
                      >
                        <Bot size={13} color="#7c3aed" />
                        <span style={{ fontFamily: 'monospace', fontSize: '0.7rem' }}>
                          {ticket.antigravityConversationId.length > 18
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
                    setClarificationModalMode(
                      ticket.activeClarification && ticket.activeClarification.status === 'pending'
                        ? 'view'
                        : 'create'
                    );
                    setIsClarificationOpen(true);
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
                      setClarificationModalMode(
                        ticket.activeClarification?.status === 'pending' ? 'answer' : 'view'
                      );
                      setIsClarificationOpen(true);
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
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  backgroundColor: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: '8px',
                  padding: '2px 6px',
                  marginRight: '0.25rem'
                }}>
                  <button
                    type="button"
                    disabled={!hasPrev}
                    onClick={handlePrevTicket}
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

                  <span style={{
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    color: '#64748b',
                    padding: '0 4px',
                    whiteSpace: 'nowrap',
                    userSelect: 'none'
                  }} title={`Navegando en columna '${currentStatusConf.label}'`}>
                    {currentIndex + 1} de {sameColumnTickets.length}
                  </span>

                  <button
                    type="button"
                    disabled={!hasNext}
                    onClick={handleNextTicket}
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

          {/* Modal Body */}
          <div className="ticket-detail-body">
            {/* Left Column: Evidence & Description */}
            <div className="ticket-detail-left-col">

              {/* 1. Screen Clip */}
              {ticket.videoUrl && (
                <div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '0.4rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    <Video size={13} color="#0284c7" /> Screen Clip ({ticket.clipDuration?.toFixed(1) || '10'}s)
                  </label>
                  <video
                    src={ticket.videoUrl}
                    controls
                    preload="metadata"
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
                  <label style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', margin: 0 }}>
                    <Paperclip size={13} color="#6366f1" /> Files & Screenshots ({ticket.attachments?.length || 0})
                  </label>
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

              {/* 3. Dictated Voice Audio */}
              {ticket.audioUrl && (
                <div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '0.4rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    <Mic size={13} color="#0284c7" /> Dictated Voice Track ({ticket.audioDuration || ''}s)
                  </label>
                  <audio src={ticket.audioUrl} controls style={{ width: '100%', height: '36px' }} />
                </div>
              )}

              {/* 4. Voice Transcription / User Input / Description */}
              <div style={{ backgroundColor: '#f0f9ff', padding: '0.75rem 1rem', borderRadius: '8px', border: '1px solid #bae6fd' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.45rem', flexWrap: 'wrap', gap: '6px' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.75rem', fontWeight: 700, color: '#0369a1', textTransform: 'uppercase', letterSpacing: '0.05em', margin: 0 }}>
                    <FileText size={13} /> Petición / Descripción Inicial
                  </label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    {!isEditingDescription && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setDescriptionInput(ticket.description || ticket.transcription || ticket.rawInputText || '');
                            setIsEditingDescription(true);
                          }}
                          title="Editar descripción del ticket"
                          aria-label="Editar descripción del ticket"
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            background: '#ffffff',
                            color: '#0369a1',
                            border: '1px solid #bae6fd',
                            borderRadius: '6px',
                            padding: '4px',
                            cursor: 'pointer',
                            transition: 'all 0.15s ease'
                          }}
                        >
                          <Pencil size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowRawTranscription(!showRawTranscription)}
                          title={showRawTranscription ? 'Ver formateado con Markdown' : 'Ver texto original plano'}
                          aria-label={showRawTranscription ? 'Ver formateado con Markdown' : 'Ver texto original plano'}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            background: '#ffffff',
                            color: '#0369a1',
                            border: '1px solid #bae6fd',
                            borderRadius: '6px',
                            padding: '4px',
                            cursor: 'pointer',
                            transition: 'all 0.15s ease'
                          }}
                        >
                          {showRawTranscription ? <FileText size={13} /> : <FileCode size={13} />}
                        </button>
                        <button
                          type="button"
                          disabled={isGeneratingChecklist}
                          onClick={handleGenerateChecklistFromDescription}
                          title="Extraer y generar lista de tareas (checklist) con IA a partir de esta descripción"
                          aria-label="Generar tareas con IA"
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            background: '#ffffff',
                            color: '#6366f1',
                            border: '1px solid #c7d2fe',
                            borderRadius: '6px',
                            padding: '4px',
                            cursor: isGeneratingChecklist ? 'not-allowed' : 'pointer',
                            transition: 'all 0.15s ease'
                          }}
                          onMouseEnter={(e) => {
                            if (!isGeneratingChecklist) {
                              e.currentTarget.style.backgroundColor = '#eef2ff';
                              e.currentTarget.style.borderColor = '#818cf8';
                            }
                          }}
                          onMouseLeave={(e) => {
                            if (!isGeneratingChecklist) {
                              e.currentTarget.style.backgroundColor = '#ffffff';
                              e.currentTarget.style.borderColor = '#c7d2fe';
                            }
                          }}
                        >
                          {isGeneratingChecklist ? (
                            <Loader2 size={13} className="spin" />
                          ) : (
                            <ListTodo size={13} />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={handleCopyTranscription}
                          title={copiedTranscription ? 'Copiado al portapapeles' : 'Copiar transcripción con formato para análisis'}
                          aria-label={copiedTranscription ? 'Copiado' : 'Copiar'}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            background: copiedTranscription ? '#0284c7' : '#ffffff',
                            color: copiedTranscription ? '#ffffff' : '#0284c7',
                            border: '1px solid #bae6fd',
                            borderRadius: '6px',
                            padding: '4px',
                            cursor: 'pointer',
                            transition: 'all 0.15s ease',
                            boxShadow: '0 1px 2px rgba(0,0,0,0.04)'
                          }}
                        >
                          {copiedTranscription ? <Check size={13} /> : <Copy size={13} />}
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {isEditingDescription ? (
                  <div style={{ marginTop: '0.5rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    <textarea
                      value={descriptionInput}
                      onChange={(e) => setDescriptionInput(e.target.value)}
                      placeholder="Escribe la descripción o petición del ticket..."
                      rows={6}
                      autoFocus
                      style={{
                        width: '100%',
                        padding: '0.65rem 0.75rem',
                        fontSize: '0.85rem',
                        fontFamily: 'inherit',
                        lineHeight: 1.5,
                        borderRadius: '6px',
                        border: '1px solid #0284c7',
                        backgroundColor: '#ffffff',
                        color: 'var(--text-main)',
                        resize: 'vertical',
                        outline: 'none',
                        boxShadow: '0 0 0 2px rgba(2, 132, 199, 0.2)'
                      }}
                    />
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '6px' }}>
                      <button
                        type="button"
                        disabled={isSavingDescription}
                        onClick={() => {
                          setDescriptionInput(ticket.description || ticket.transcription || ticket.rawInputText || '');
                          setIsEditingDescription(false);
                        }}
                        style={{
                          backgroundColor: '#ffffff',
                          color: 'var(--text-muted)',
                          border: '1px solid var(--border)',
                          borderRadius: '6px',
                          padding: '4px 10px',
                          fontSize: '0.75rem',
                          fontWeight: 600,
                          cursor: 'pointer'
                        }}
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        disabled={isSavingDescription}
                        onClick={handleSaveDescription}
                        style={{
                          backgroundColor: '#0284c7',
                          color: '#ffffff',
                          border: 'none',
                          borderRadius: '6px',
                          padding: '4px 12px',
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          cursor: isSavingDescription ? 'not-allowed' : 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px'
                        }}
                      >
                        {isSavingDescription ? (
                          <>
                            <Loader2 size={12} className="spin" />
                            <span>Guardando...</span>
                          </>
                        ) : (
                          <>
                            <Check size={12} />
                            <span>Guardar cambios</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                ) : (
                  showRawTranscription ? (
                    <pre
                      style={{
                        fontSize: '0.82rem',
                        color: '#0c4a6e',
                        backgroundColor: '#e0f2fe',
                        padding: '0.6rem 0.75rem',
                        borderRadius: '6px',
                        margin: 0,
                        whiteSpace: 'pre-wrap',
                        wordBreak: 'break-word',
                        fontFamily: 'monospace',
                        lineHeight: 1.45
                      }}
                    >
                      {ticket.description || ticket.transcription || ticket.rawInputText || '(Sin descripción inicial)'}
                    </pre>
                  ) : (
                    <div
                      className="markdown-body transcription-markdown"
                      style={{
                        fontSize: '0.85rem',
                        color: '#0c4a6e',
                        lineHeight: 1.55,
                        wordBreak: 'break-word'
                      }}
                    >
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>
                        {formatMarkdownArrows(ticket.description || ticket.transcription || ticket.rawInputText || '*(Sin descripción inicial)*')}
                      </ReactMarkdown>
                    </div>
                  )
                )}
              </div>

              {/* Checklist / Sub-tasks (Optional) */}
              {ticket.checklist && ticket.checklist.length > 0 ? (
                <div style={{ backgroundColor: '#ffffff', padding: '0.85rem 1rem', borderRadius: '8px', border: '1px solid var(--border)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.6rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <CheckSquare size={14} color="#6366f1" />
                      <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-main)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                        Checklist ({ticket.checklist.filter(i => i.completed).length}/{ticket.checklist.length})
                      </span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <button
                        type="button"
                        onClick={() => setIsAddingChecklistItem(true)}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: 'var(--primary)',
                          fontSize: '0.72rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '3px'
                        }}
                      >
                        <Plus size={12} /> Agregar tarea
                      </button>
                      <button
                        type="button"
                        onClick={handleRemoveChecklistCompletely}
                        title="Eliminar checklist completo"
                        style={{
                          background: 'none',
                          border: 'none',
                          color: '#94a3b8',
                          cursor: 'pointer',
                          padding: '2px',
                          display: 'flex',
                          alignItems: 'center'
                        }}
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>

                  {/* Progress Bar */}
                  <div style={{ width: '100%', height: '6px', backgroundColor: '#f1f5f9', borderRadius: '999px', overflow: 'hidden', marginBottom: '0.75rem' }}>
                    <div
                      style={{
                        height: '100%',
                        width: `${Math.round((ticket.checklist.filter(i => i.completed).length / ticket.checklist.length) * 100)}%`,
                        backgroundColor: ticket.checklist.filter(i => i.completed).length === ticket.checklist.length ? '#10b981' : '#6366f1',
                        transition: 'width 0.25s ease'
                      }}
                    />
                  </div>

                  {/* List of Items */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                    {ticket.checklist.map((item) => (
                      <div
                        key={item.id}
                        style={{
                          display: 'flex',
                          alignItems: 'flex-start',
                          justifyContent: 'space-between',
                          gap: '8px',
                          padding: '0.35rem 0.5rem',
                          borderRadius: '6px',
                          backgroundColor: item.completed ? '#f8fafc' : 'transparent',
                          transition: 'background-color 0.15s ease'
                        }}
                      >
                        <div
                          onClick={() => handleToggleChecklistItem(item.id)}
                          style={{
                            display: 'flex',
                            alignItems: 'flex-start',
                            gap: '8px',
                            cursor: 'pointer',
                            flex: 1,
                            minWidth: 0
                          }}
                        >
                          <div style={{ marginTop: '2px', color: item.completed ? '#10b981' : '#94a3b8', flexShrink: 0 }}>
                            {item.completed ? <CheckSquare size={15} /> : <Square size={15} />}
                          </div>
                          <span
                            style={{
                              fontSize: '0.82rem',
                              color: item.completed ? '#94a3b8' : 'var(--text-main)',
                              textDecoration: item.completed ? 'line-through' : 'none',
                              lineHeight: 1.4,
                              wordBreak: 'break-word'
                            }}
                          >
                            {item.text}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteChecklistItem(item.id)}
                          title="Eliminar tarea"
                          style={{
                            background: 'none',
                            border: 'none',
                            color: '#cbd5e1',
                            cursor: 'pointer',
                            padding: '2px',
                            display: 'flex',
                            alignItems: 'center',
                            transition: 'color 0.15s ease'
                          }}
                          onMouseEnter={(e) => (e.currentTarget.style.color = '#ef4444')}
                          onMouseLeave={(e) => (e.currentTarget.style.color = '#cbd5e1')}
                        >
                          <X size={13} />
                        </button>
                      </div>
                    ))}
                  </div>

                  {/* Add item inline */}
                  {isAddingChecklistItem ? (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '0.5rem' }}>
                      <input
                        type="text"
                        autoFocus
                        value={newChecklistText}
                        onChange={(e) => setNewChecklistText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddChecklistItem();
                          } else if (e.key === 'Escape') {
                            e.preventDefault();
                            setIsAddingChecklistItem(false);
                            setNewChecklistText('');
                          }
                        }}
                        placeholder="Escribe la sub-tarea y presiona Enter..."
                        style={{
                          flex: 1,
                          fontSize: '0.8rem',
                          padding: '4px 8px',
                          borderRadius: '5px',
                          border: '1px solid var(--primary)',
                          outline: 'none'
                        }}
                      />
                      <button
                        type="button"
                        onClick={handleAddChecklistItem}
                        style={{
                          backgroundColor: 'var(--primary)',
                          color: '#ffffff',
                          border: 'none',
                          borderRadius: '5px',
                          padding: '4px 10px',
                          fontSize: '0.75rem',
                          fontWeight: 600,
                          cursor: 'pointer'
                        }}
                      >
                        Añadir
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setIsAddingChecklistItem(false);
                          setNewChecklistText('');
                        }}
                        style={{
                          backgroundColor: 'transparent',
                          color: 'var(--text-muted)',
                          border: 'none',
                          cursor: 'pointer',
                          padding: '4px'
                        }}
                      >
                        <X size={15} />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setIsAddingChecklistItem(true)}
                      style={{
                        marginTop: '0.4rem',
                        background: 'none',
                        border: 'none',
                        color: 'var(--text-muted)',
                        fontSize: '0.75rem',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        padding: '2px 0'
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--primary)')}
                      onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--text-muted)')}
                    >
                      <Plus size={13} /> Añadir otra tarea
                    </button>
                  )}
                </div>
              ) : (
                <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
                  {isAddingChecklistItem ? (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', width: '100%', backgroundColor: '#ffffff', padding: '0.6rem 0.75rem', borderRadius: '8px', border: '1px solid var(--border)' }}>
                      <input
                        type="text"
                        autoFocus
                        value={newChecklistText}
                        onChange={(e) => setNewChecklistText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddChecklistItem();
                          } else if (e.key === 'Escape') {
                            e.preventDefault();
                            setIsAddingChecklistItem(false);
                            setNewChecklistText('');
                          }
                        }}
                        placeholder="Escribe la primera sub-tarea y presiona Enter..."
                        style={{
                          flex: 1,
                          fontSize: '0.8rem',
                          padding: '4px 8px',
                          borderRadius: '5px',
                          border: '1px solid var(--primary)',
                          outline: 'none'
                        }}
                      />
                      <button
                        type="button"
                        onClick={handleAddChecklistItem}
                        style={{
                          backgroundColor: 'var(--primary)',
                          color: '#ffffff',
                          border: 'none',
                          borderRadius: '5px',
                          padding: '4px 10px',
                          fontSize: '0.75rem',
                          fontWeight: 600,
                          cursor: 'pointer'
                        }}
                      >
                        Añadir
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setIsAddingChecklistItem(false);
                          setNewChecklistText('');
                        }}
                        style={{
                          backgroundColor: 'transparent',
                          color: 'var(--text-muted)',
                          border: 'none',
                          cursor: 'pointer',
                          padding: '4px'
                        }}
                      >
                        <X size={15} />
                      </button>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        onClick={() => setIsAddingChecklistItem(true)}
                        style={{
                          background: 'none',
                          border: '1px dashed #cbd5e1',
                          borderRadius: '6px',
                          color: '#64748b',
                          fontSize: '0.74rem',
                          fontWeight: 600,
                          padding: '4px 10px',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                          transition: 'all 0.15s ease'
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.borderColor = 'var(--primary)';
                          e.currentTarget.style.color = 'var(--primary)';
                          e.currentTarget.style.backgroundColor = '#f5f3ff';
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.borderColor = '#cbd5e1';
                          e.currentTarget.style.color = '#64748b';
                          e.currentTarget.style.backgroundColor = 'transparent';
                        }}
                      >
                        <CheckSquare size={13} /> + Añadir Checklist de tareas
                      </button>
                      <button
                        type="button"
                        disabled={isGeneratingChecklist}
                        onClick={handleGenerateChecklistFromDescription}
                        style={{
                          background: 'none',
                          border: '1px dashed #c7d2fe',
                          borderRadius: '6px',
                          color: '#6366f1',
                          fontSize: '0.74rem',
                          fontWeight: 600,
                          padding: '4px 10px',
                          cursor: isGeneratingChecklist ? 'not-allowed' : 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                          transition: 'all 0.15s ease'
                        }}
                        onMouseEnter={(e) => {
                          if (!isGeneratingChecklist) {
                            e.currentTarget.style.borderColor = '#6366f1';
                            e.currentTarget.style.backgroundColor = '#eef2ff';
                          }
                        }}
                        onMouseLeave={(e) => {
                          if (!isGeneratingChecklist) {
                            e.currentTarget.style.borderColor = '#c7d2fe';
                            e.currentTarget.style.backgroundColor = 'transparent';
                          }
                        }}
                      >
                        {isGeneratingChecklist ? (
                          <>
                            <Loader2 size={13} className="spin" />
                            <span>Generando con IA...</span>
                          </>
                        ) : (
                          <>
                            <ListTodo size={13} />
                            <span>Generar desde descripción con IA</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Metadata & Author */}
              <div style={{ display: 'grid', gridTemplateColumns: ticket.deployVersion ? '1fr 1fr' : '1fr 1fr', gap: '0.75rem', backgroundColor: '#f8fafc', padding: '0.85rem', borderRadius: '8px', fontSize: '0.8rem', border: '1px solid var(--border)' }}>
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
                {ticket.deployVersion && (
                  <div style={{ gridColumn: 'span 2', paddingTop: '0.5rem', borderTop: '1px dashed #cbd5e1', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <span style={{ color: '#7c3aed', display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.74rem', fontWeight: 700 }}>
                      <Tag size={12} color="#7c3aed" /> Versión Desplegada:
                    </span>
                    <span style={{
                      fontSize: '0.75rem',
                      fontFamily: 'monospace',
                      fontWeight: 600,
                      backgroundColor: '#f5f3ff',
                      color: '#6d28d9',
                      padding: '2px 8px',
                      borderRadius: '5px',
                      border: '1px solid #ddd6fe'
                    }}>
                      {ticket.deployVersion.split(/\r?\n/).map(l => l.trim()).filter(Boolean).join(' • ')}
                    </span>
                  </div>
                )}
              </div>

              {/* 5. SLA & Response Times Tracking */}
              {currentSla && (() => {
                const sla = currentSla;
                const metrics = [sla.taken, sla.firstSolution, sla.finalSolution];

                return (
                  <div style={{
                    backgroundColor: '#ffffff',
                    border: '1px solid #e2e8f0',
                    borderRadius: '10px',
                    padding: '0.85rem 1rem',
                    boxShadow: '0 1px 2px rgba(0,0,0,0.03)'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <Timer size={15} color="var(--primary)" />
                        <span style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--text-main)', letterSpacing: '-0.01em' }}>
                          SLA & Tiempos de Respuesta
                        </span>
                      </div>
                      <span style={{
                        fontSize: '0.68rem',
                        fontWeight: 700,
                        padding: '0.15rem 0.5rem',
                        borderRadius: '12px',
                        backgroundColor: sla.hasBreachedSla ? '#fee2e2' : '#f0fdf4',
                        color: sla.hasBreachedSla ? '#b91c1c' : '#15803d',
                        border: `1px solid ${sla.hasBreachedSla ? '#fecaca' : '#bbf7d0'}`
                      }}>
                        {sla.hasBreachedSla ? '⚠️ SLA Excedido' : '✓ En Cumplimiento'}
                      </span>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.65rem' }}>
                      {metrics.map((m, idx) => {
                        const isMet = m.status === 'met';
                        const isBreached = m.status === 'breached';
                        const isWarning = m.status === 'warning';

                        const cardBg = isBreached ? '#fef2f2' : isMet ? '#f0fdf4' : isWarning ? '#fffbeb' : '#f8fafc';
                        const cardBorder = isBreached ? '#fecaca' : isMet ? '#bbf7d0' : isWarning ? '#fde68a' : '#e2e8f0';
                        const accentColor = isBreached ? '#b91c1c' : isMet ? '#15803d' : isWarning ? '#b45309' : '#0284c7';

                        return (
                          <div
                            key={m.title}
                            style={{
                              backgroundColor: cardBg,
                              border: `1px solid ${cardBorder}`,
                              borderRadius: '8px',
                              padding: '0.6rem 0.75rem',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '3px'
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                              <span style={{ fontSize: '0.68rem', fontWeight: 700, color: '#64748b' }}>
                                {idx + 1}. {m.title}
                              </span>
                              {m.isCompleted ? (
                                isBreached ? <AlertCircle size={13} color="#dc2626" /> : <CheckCircle size={13} color="#16a34a" />
                              ) : (
                                <span style={{ width: '7px', height: '7px', borderRadius: '50%', backgroundColor: accentColor, display: 'inline-block' }} />
                              )}
                            </div>

                            <div style={{ display: 'flex', alignItems: 'baseline', gap: '4px', marginTop: '2px' }}>
                              <span style={{ fontSize: '0.95rem', fontWeight: 800, color: accentColor }}>
                                {m.elapsedFormatted}
                              </span>
                            </div>

                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '2px', fontSize: '0.64rem', color: '#64748b' }}>
                              <span>Meta: <strong>{m.targetLabel}</strong></span>
                              <span style={{ fontWeight: 600, color: accentColor }}>
                                {m.isCompleted ? (isBreached ? 'Excedido' : 'Logrado') : 'En curso'}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Barra de Distribución: Dev vs Cliente */}
                    {sla.rawTotalElapsedMs > 0 && (
                      <div style={{ marginTop: '0.75rem', paddingTop: '0.65rem', borderTop: '1px solid #f1f5f9' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.68rem', fontWeight: 700, color: '#475569', marginBottom: '0.35rem' }}>
                          <span>⏱️ Tiempo total transcurrido: {sla.rawTotalFormatted}</span>
                          <span style={{ color: sla.clientWaitPercentage > 50 ? '#d97706' : '#64748b' }}>
                            👤 Espera cliente: {sla.clientWaitPercentage}% ({sla.clientWaitFormatted})
                          </span>
                        </div>

                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.62rem', color: '#94a3b8', marginBottom: '0.2rem' }}>
                          <span>Cronología: inicio → {sla.finalSolution.isCompleted ? 'resolución' : 'ahora'}</span>
                          <button
                            type="button"
                            onClick={() => setIsOwnershipHistoryOpen(true)}
                            style={{
                              background: 'transparent',
                              border: 'none',
                              color: '#0284c7',
                              fontWeight: 700,
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '3px',
                              padding: '1px 4px',
                              borderRadius: '4px',
                              fontSize: '0.64rem',
                              textDecoration: 'underline'
                            }}
                            title="Ver desglose detallado de eventos y tiempos"
                          >
                            🔍 Ver detalle de eventos ({sla.ownershipSegments.length})
                          </button>
                        </div>
                        <div
                          role="img"
                          aria-label={`Cronología de responsables: ${sla.netDevFormatted} en manos del dev y ${sla.clientWaitFormatted} en manos del usuario`}
                          style={{ height: '9px', width: '100%', backgroundColor: '#e2e8f0', borderRadius: '5px', overflow: 'hidden', display: 'flex' }}
                        >
                          {sla.ownershipSegments.map((segment, index) => {
                            const isUser = segment.owner === 'user';
                            const ownerLabel = isUser ? 'Usuario' : 'Dev';
                            const startedAt = new Date(segment.startedAt).toLocaleString('es-ES');
                            const endedAt = new Date(segment.endedAt).toLocaleString('es-ES');
                            const duration = formatDuration(segment.durationMs);
                            return (
                              <div
                                key={`${segment.startedAt}-${index}`}
                                style={{
                                  width: `${(segment.durationMs / sla.rawTotalElapsedMs) * 100}%`,
                                  backgroundColor: isUser ? '#f59e0b' : '#0284c7',
                                  borderRight: index < sla.ownershipSegments.length - 1 ? '1px solid #fff' : undefined,
                                  transition: 'width 0.3s'
                                }}
                                title={`${ownerLabel}: ${duration}\n${startedAt} → ${endedAt}`}
                              />
                            );
                          })}
                        </div>

                        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '0.3rem', fontSize: '0.64rem', color: '#64748b' }}>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#0284c7' }} />
                            En manos del dev: <strong>{sla.netDevFormatted}</strong>
                          </span>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#f59e0b' }} />
                            En manos del cliente: <strong>{sla.clientWaitFormatted}</strong>
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Action Banner for Clarifications / Requiere Info */}
              {ticket.status === 'requiere_info' && ticket.activeClarification && (
                <div style={{
                  backgroundColor: '#fff7ed',
                  border: '1.5px solid #fed7aa',
                  borderRadius: '10px',
                  padding: '1.1rem',
                  boxShadow: '0 2px 4px rgba(234, 88, 12, 0.08)'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <HelpCircle size={18} color="#c2410c" />
                      <strong style={{ fontSize: '0.9rem', color: '#9a3412' }}>
                        {!isDev ? 'Acción requerida: El desarrollador necesita aclaraciones' : 'Esperando aclaraciones del usuario'}
                      </strong>
                    </div>
                    {ticket.activeClarification?.questions && (
                      <span style={{
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        backgroundColor: '#ffedd5',
                        color: '#c2410c',
                        padding: '2px 8px',
                        borderRadius: '12px'
                      }}>
                        {ticket.activeClarification.questions.length} preguntas
                      </span>
                    )}
                  </div>
                  <p style={{ fontSize: '0.8rem', color: '#c2410c', margin: '0 0 0.85rem 0', lineHeight: 1.45 }}>
                    {!isDev
                      ? 'El equipo técnico ha dejado un análisis detallado y preguntas clave para continuar con la solución. Abre el panel para responder cómodamente.'
                      : 'Has solicitado aclaraciones al usuario. Puedes revisar el análisis y el estado de sus respuestas.'}
                  </p>
                  <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      onClick={() => {
                        setClarificationModalMode(!isDev ? 'answer' : 'view');
                        setIsClarificationOpen(true);
                      }}
                      style={{
                        padding: '0.5rem 1rem',
                        fontSize: '0.82rem',
                        fontWeight: 700,
                        borderRadius: '6px',
                        border: 'none',
                        backgroundColor: '#ea580c',
                        color: 'white',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        boxShadow: '0 1px 2px rgba(234, 88, 12, 0.25)'
                      }}
                    >
                      <HelpCircle size={15} />
                      {!isDev ? 'Abrir análisis y responder preguntas' : 'Ver análisis y estado de respuestas'}
                    </button>
                  </div>
                </div>
              )}

              {/* Informational Banner for Ready to Deploy */}
              {!isDev && ticket.status === 'pendiente_despliegue' && (
                <div style={{
                  backgroundColor: '#f5f3ff',
                  border: '1.5px solid #ddd6fe',
                  borderRadius: '10px',
                  padding: '1.1rem',
                  boxShadow: '0 2px 4px rgba(124, 58, 237, 0.06)'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '0.4rem' }}>
                    <PackageCheck size={18} color="#7c3aed" />
                    <strong style={{ fontSize: '0.9rem', color: '#5b21b6' }}>
                      Solución lista · Pendiente de despliegue
                    </strong>
                  </div>
                  <p style={{ fontSize: '0.8rem', color: '#6d28d9', margin: 0, lineHeight: 1.5 }}>
                    El equipo técnico ya ha completado la solución para este ticket. Los cambios se aplicarán en la próxima actualización de la aplicación. Te avisaremos en cuanto esté desplegado para que puedas validarlo.
                  </p>
                </div>
              )}

              {/* Action Banner for User Validation & Deploy Info */}
              {ticket.status === 'validar_usuario' && (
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
                      {!isDev ? 'Acción requerida: Valida la solución' : 'Ticket en Validación de Usuario (Desplegado)'}
                    </strong>
                  </div>
                  <p style={{ fontSize: '0.8rem', color: '#15803d', margin: '0 0 0.85rem 0', lineHeight: 1.45 }}>
                    {!isDev
                      ? 'El equipo técnico ha preparado una solución. Por favor, pruébala y confírmanos si está resuelto o si aún presenta incidencias.'
                      : 'El ticket se encuentra esperando la confirmación y validación por parte del usuario.'}
                  </p>

                  {/* Versión desplegada si está disponible */}
                  {ticket.deployVersion && (
                    <div style={{
                      backgroundColor: '#ffffff',
                      border: '1px solid #bbf7d0',
                      borderRadius: '8px',
                      padding: '0.55rem 0.75rem',
                      marginBottom: '0.85rem',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      flexWrap: 'wrap'
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.74rem', fontWeight: 700, color: '#166534' }}>
                        <Tag size={13} color="#16a34a" />
                        <span>Versión a verificar:</span>
                      </div>
                      <div style={{
                        fontSize: '0.78rem',
                        fontFamily: 'monospace',
                        fontWeight: 600,
                        color: '#14532d',
                        backgroundColor: '#dcfce7',
                        padding: '3px 8px',
                        borderRadius: '6px',
                        border: '1px solid #bbf7d0'
                      }}>
                        {ticket.deployVersion.split(/\r?\n/).map(l => l.trim()).filter(Boolean).join(' • ')}
                      </div>
                    </div>
                  )}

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
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.6rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-main)', margin: 0, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    <RefreshCw size={12} /> {isDev ? 'Change Ticket Status (Dev Mode)' : 'Estado del Ticket'}
                  </label>

                  <label
                    title="Si está marcado, se cambiará el estado sin enviar notificación por email"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      fontSize: '0.72rem',
                      color: silentStatusNotify ? '#d97706' : '#64748b',
                      fontWeight: silentStatusNotify ? 700 : 500,
                      cursor: 'pointer',
                      userSelect: 'none',
                      padding: '2px 6px',
                      borderRadius: '5px',
                      backgroundColor: silentStatusNotify ? '#fffbeb' : 'transparent',
                      border: silentStatusNotify ? '1px solid #fde68a' : '1px solid transparent',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={silentStatusNotify}
                      onChange={(e) => setSilentStatusNotify(e.target.checked)}
                      style={{ cursor: 'pointer', accentColor: '#d97706' }}
                    />
                    <BellOff size={12} color={silentStatusNotify ? '#d97706' : '#94a3b8'} />
                    <span>No avisar (sin email)</span>
                  </label>
                </div>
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
            <div className="ticket-detail-right-col">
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

      {/* Clarification (RFC) Modal */}
      {isClarificationOpen && (
        <ClarificationModal
          ticket={ticket}
          isOpen={isClarificationOpen}
          mode={clarificationModalMode}
          onClose={() => setIsClarificationOpen(false)}
        />
      )}

      {/* Ownership Segments Debug Modal */}
      {isOwnershipHistoryOpen && currentSla && (
        <OwnershipHistoryModal
          isOpen={isOwnershipHistoryOpen}
          onClose={() => setIsOwnershipHistoryOpen(false)}
          ticket={ticket}
          comments={comments}
          segments={currentSla.ownershipSegments}
          rawTotalElapsedMs={currentSla.rawTotalElapsedMs}
          rawTotalFormatted={currentSla.rawTotalFormatted}
          netDevFormatted={currentSla.netDevFormatted}
          clientWaitFormatted={currentSla.clientWaitFormatted}
        />
      )}
    </>
  );
};
