import React, { useState, useEffect } from 'react';
import { Check, Pencil, X } from 'lucide-react';
import { Ticket, TicketComment } from '../../../types/ticket';
import { ticketService } from '../../../services/ticketService';
import { useConfirm } from '../../../context/ConfirmContext';
import { useToast } from '../../../context/ToastContext';
import { useAuth } from '../../../context/AuthContext';
import { buildFullTicketMarkdown } from './ticketDetailMarkdown';
import { TicketHeaderTags } from './TicketHeaderTags';
import { TicketHeaderActions } from './TicketHeaderActions';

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

  const handleSaveCompany = async (nameToSave: string) => {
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
      console.error('Error al eliminar la empresa:', err);
      toast.error('Error al eliminar la empresa');
    }
  };

  const handleSaveSubSection = async (subToSave?: string) => {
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
      console.error('Error al actualizar el subtipo:', err);
      toast.error('Error al actualizar el subtipo');
    }
  };

  const handleSaveConversationId = async () => {
    const finalId = conversationIdInput.trim();
    setIsSavingConversationId(true);
    try {
      await ticketService.updateAntigravityConversationId(ticket.id, finalId);
      setIsEditingConversationId(false);
      toast.success(finalId ? 'Conversation ID actualizado' : 'Conversation ID eliminado');
    } catch (err) {
      console.error('Error al guardar el Conversation ID:', err);
      toast.error('Error al guardar el Conversation ID');
    } finally {
      setIsSavingConversationId(false);
    }
  };

  const handleSaveTitle = async () => {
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
      console.error('Error al guardar el título:', err);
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
    } catch (err) {
      console.error('No se pudo copiar el Conversation ID:', err);
      toast.error('No se pudo copiar el Conversation ID');
    }
  };

  const handleCopyFullTicketMd = async () => {
    try {
      await navigator.clipboard.writeText(buildFullTicketMarkdown(ticket, comments));
      setCopiedFullMd(true);
      toast.success('Ticket completo copiado en formato Markdown');
      setTimeout(() => setCopiedFullMd(false), 2000);
    } catch (err) {
      console.error('No se pudo copiar el ticket al portapapeles:', err);
      toast.error('No se pudo copiar el ticket al portapapeles');
    }
  };

  const handleRestoreTicket = async (e: React.MouseEvent) => {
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
        console.error('No se pudo restaurar el ticket:', err);
        toast.error('No se pudo restaurar el ticket');
      }
    }
  };

  const handleArchiveTicket = async (e: React.MouseEvent) => {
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
        console.error('No se pudo archivar el ticket:', err);
        toast.error('No se pudo archivar el ticket', 'Error');
      }
    }
  };

  const handlePermanentlyDeleteTicket = async (e: React.MouseEvent) => {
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
        console.error('No se pudo eliminar definitivamente el ticket:', err);
        toast.error('No se pudo eliminar el ticket');
      }
    }
  };

  return (
    <div className="ticket-detail-header">
      <div className="ticket-detail-header-left">
        <TicketHeaderTags
          ticket={ticket}
          isDevRole={currentUser.role === 'dev'}
          isEditingCompany={isEditingCompany}
          setIsEditingCompany={setIsEditingCompany}
          companyInput={companyInput}
          setCompanyInput={setCompanyInput}
          companiesList={companiesList}
          onSaveCompany={handleSaveCompany}
          onDeleteCompanyDirect={handleDeleteCompanyDirect}
          isEditingSubSection={isEditingSubSection}
          setIsEditingSubSection={setIsEditingSubSection}
          subSectionInput={subSectionInput}
          setSubSectionInput={setSubSectionInput}
          subSectionOptions={subSectionOptions}
          onSaveSubSection={handleSaveSubSection}
          isEditingConversationId={isEditingConversationId}
          setIsEditingConversationId={setIsEditingConversationId}
          conversationIdInput={conversationIdInput}
          setConversationIdInput={setConversationIdInput}
          isSavingConversationId={isSavingConversationId}
          copiedConversationId={copiedConversationId}
          onSaveConversationId={handleSaveConversationId}
          onCopyConversationId={handleCopyConversationId}
        />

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
            onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = 'rgba(0, 0, 0, 0.04)'; }}
            onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'transparent'; }}
          >
            <span>{ticket.title}</span>
            <Pencil size={14} style={{ opacity: 0.5, flexShrink: 0 }} />
          </h2>
        )}
      </div>

      <TicketHeaderActions
        ticket={ticket}
        isDev={isDev}
        isSuperAdmin={(currentUser?.email || '').toLowerCase().trim() === 'brain@npr.cl'}
        copiedFullMd={copiedFullMd}
        onCopyFullTicketMd={handleCopyFullTicketMd}
        onRestoreTicket={handleRestoreTicket}
        onArchiveTicket={handleArchiveTicket}
        onPermanentlyDeleteTicket={handlePermanentlyDeleteTicket}
        onOpenClarification={onOpenClarification}
        sameColumnTickets={sameColumnTickets}
        currentIndex={currentIndex}
        hasPrev={hasPrev}
        hasNext={hasNext}
        onPrevTicket={onPrevTicket}
        onNextTicket={onNextTicket}
        isModalExpanded={isModalExpanded}
        setIsModalExpanded={setIsModalExpanded}
        onClose={onClose}
      />
    </div>
  );
};
