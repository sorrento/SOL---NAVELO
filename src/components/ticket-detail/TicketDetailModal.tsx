import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { Ticket, TicketStatus, TicketComment } from '../../types/ticket';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { ticketService } from '../../services/ticketService';
import { CommentSection } from './CommentSection';
import { ImageLightboxModal, LightboxImage } from '../common/ImageLightboxModal';
import { calculateTicketSla } from '../../utils/slaUtils';
import { ClarificationModal } from './ClarificationModal';
import { OwnershipHistoryModal } from './OwnershipHistoryModal';
import { VideoTranscriptionModal } from './VideoTranscriptionModal';
import { systemSettingsService } from '../../services/systemSettingsService';
import { DEFAULT_COPY_PROMPT_PREFIX } from '../../types/systemConfig';
import { TicketDetailHeader } from './sections/TicketDetailHeader';
import { TicketAttachmentsSection } from './sections/TicketAttachmentsSection';
import { TicketDescriptionSection } from './sections/TicketDescriptionSection';
import { TicketChecklistSection } from './sections/TicketChecklistSection';
import { TicketSlaSection } from './sections/TicketSlaSection';
import { TicketStatusActions } from './sections/TicketStatusActions';
import { QuotesApprovalCard } from './sections/QuotesApprovalCard';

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
  const { toast } = useToast();

  const [comments, setComments] = useState<TicketComment[]>([]);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [activeImageIndex, setActiveImageIndex] = useState<number | null>(null);
  const [copyPromptPrefix, setCopyPromptPrefix] = useState<string>(DEFAULT_COPY_PROMPT_PREFIX);
  const [isClarificationOpen, setIsClarificationOpen] = useState(false);
  const [clarificationModalMode, setClarificationModalMode] = useState<'create' | 'answer' | 'view'>('view');
  const [silentStatusNotify, setSilentStatusNotify] = useState(false);
  const [isModalExpanded, setIsModalExpanded] = useState(false);
  const [isOwnershipHistoryOpen, setIsOwnershipHistoryOpen] = useState(false);
  const [isVideoStudioOpen, setIsVideoStudioOpen] = useState(false);

  const backdropPointerRef = useRef({ startedOutside: false, endedOutside: false });

  const currentSla = useMemo(() => {
    if (!ticket) return null;
    return calculateTicketSla(ticket, comments);
  }, [ticket, comments]);

  useEffect(() => {
    const unsub = systemSettingsService.subscribeSettings((settings) => {
      if (settings?.copyPromptPrefix !== undefined) {
        setCopyPromptPrefix(settings.copyPromptPrefix);
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!ticket) return;
    const unsub = ticketService.subscribeComments(
      ticket.id,
      (list) => {
        setComments(list);
      },
      (err) => {
        toast.error(err.message || 'No se pudieron cargar los comentarios del ticket', 'Error');
      }
    );
    return () => unsub();
  }, [ticket]);

  // Lista de tickets en la misma columna / estado
  const sameColumnTickets = useMemo(() => {
    if (!ticket) return [];
    return tickets.filter((t) => t.status === ticket.status);
  }, [tickets, ticket?.status]);

  const currentIndex = useMemo(() => {
    if (!ticket || sameColumnTickets.length === 0) return -1;
    return sameColumnTickets.findIndex((t) => t.id === ticket.id);
  }, [ticket, sameColumnTickets]);

  const hasPrev = currentIndex > 0;
  const hasNext = currentIndex >= 0 && currentIndex < sameColumnTickets.length - 1;

  const handlePrevTicket = useCallback(() => {
    if (hasPrev && onSelectTicket) {
      onSelectTicket(sameColumnTickets[currentIndex - 1]);
    }
  }, [hasPrev, currentIndex, sameColumnTickets, onSelectTicket]);

  const handleNextTicket = useCallback(() => {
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

      if (e.key === 'Escape' && activeImageIndex === null && !isVideoStudioOpen) {
        onClose();
        return;
      }

      if (isInput || isVideoStudioOpen) return;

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
  }, [ticket, activeImageIndex, isVideoStudioOpen, onClose, hasPrev, hasNext, handlePrevTicket, handleNextTicket]);

  if (!ticket) return null;

  // Filter only image attachments for lightbox
  const imageAttachments: LightboxImage[] = (ticket.attachments || [])
    .filter((att) => att.type.startsWith('image/'))
    .map((att) => ({ url: att.url, name: att.name, size: att.size }));

  const handleStatusChange = async (
    newStatus: TicketStatus,
    targetRole?: 'captain' | 'owner' | 'tech',
    note?: string
  ) => {
    if (!currentUser) return;
    if (newStatus === ticket.status && !targetRole) return;
    setUpdatingStatus(true);
    try {
      await ticketService.updateTicketStatus(
        ticket.id,
        newStatus,
        {
          id: currentUser.id,
          name: currentUser.name,
          email: currentUser.email,
          role: currentUser.role
        },
        { targetRole, note }
      );
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update status', 'Action Blocked');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleRejectWithReason = async (reason: string) => {
    if (!currentUser) return;
    setUpdatingStatus(true);
    try {
      await ticketService.rejectRequestWithReason(ticket.id, reason, {
        id: currentUser.id,
        name: currentUser.name,
        email: currentUser.email,
        role: currentUser.role
      });
      toast.info(`Request #${ticket.id} rejected`, 'Rejected');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to reject request', 'Error');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleOpenClarification = (mode: 'create' | 'view' | 'answer') => {
    setClarificationModalMode(mode);
    setIsClarificationOpen(true);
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
          <TicketDetailHeader
            ticket={ticket}
            comments={comments}
            isDev={isDev}
            copyPromptPrefix={copyPromptPrefix}
            isModalExpanded={isModalExpanded}
            setIsModalExpanded={setIsModalExpanded}
            sameColumnTickets={sameColumnTickets}
            currentIndex={currentIndex}
            hasPrev={hasPrev}
            hasNext={hasNext}
            onPrevTicket={handlePrevTicket}
            onNextTicket={handleNextTicket}
            onClose={onClose}
            onOpenClarification={handleOpenClarification}
          />

          {/* Modal Body */}
          <div className="ticket-detail-body">
            {/* Left Column: Description, Evidence, Checklist, Quotes, SLA & Actions */}
            <div className="ticket-detail-left-col">
              {/* 1. Request / Initial Description & Voice Audio */}
              <TicketDescriptionSection
                ticket={ticket}
                copyPromptPrefix={copyPromptPrefix}
                onOpenVideoStudio={() => setIsVideoStudioOpen(true)}
              />

              {/* 2. Video Clips & Attachments */}
              <TicketAttachmentsSection
                ticket={ticket}
                imageAttachments={imageAttachments}
                onOpenImage={(index) => setActiveImageIndex(index)}
                onOpenVideoStudio={() => setIsVideoStudioOpen(true)}
              />

              {/* Sub-tasks / Checklist & Author info */}
              <TicketChecklistSection ticket={ticket} />

              {/* Multi-currency Quotes & Owner Approval */}
              <QuotesApprovalCard ticket={ticket} />

              {/* 5. SLA & Response Times Tracking */}
              <TicketSlaSection
                sla={currentSla}
                onOpenOwnershipHistory={() => setIsOwnershipHistoryOpen(true)}
              />

              {/* Status Selector & Decision Action Banners */}
              <TicketStatusActions
                ticket={ticket}
                isDev={isDev}
                updatingStatus={updatingStatus}
                silentStatusNotify={silentStatusNotify}
                setSilentStatusNotify={setSilentStatusNotify}
                onOpenClarification={handleOpenClarification}
                onStatusChange={handleStatusChange}
                onRejectWithReason={handleRejectWithReason}
              />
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
          captainWaitFormatted={currentSla.captainWaitFormatted}
          ownerWaitFormatted={currentSla.ownerWaitFormatted}
          techWaitFormatted={currentSla.techWaitFormatted}
          netDevFormatted={currentSla.netDevFormatted}
          clientWaitFormatted={currentSla.clientWaitFormatted}
        />
      )}
      {/* Video + Transcription Split Studio Modal */}
      {isVideoStudioOpen && ticket.videoUrl && (
        <VideoTranscriptionModal
          ticket={ticket}
          isOpen={isVideoStudioOpen}
          copyPromptPrefix={copyPromptPrefix}
          onClose={() => setIsVideoStudioOpen(false)}
        />
      )}
    </>
  );
};
