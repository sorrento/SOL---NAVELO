import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  Mic,
  FileText,
  Pencil,
  FileCode,
  Copy,
  Check,
  Loader2,
  Columns2
} from 'lucide-react';
import { Ticket } from '../../../types/ticket';
import { ticketService } from '../../../services/ticketService';
import { useToast } from '../../../context/ToastContext';
import { formatMarkdownArrows } from '../../../utils/markdownUtils';
import { DEFAULT_COPY_PROMPT_PREFIX } from '../../../types/systemConfig';

interface TicketDescriptionSectionProps {
  ticket: Ticket;
  copyPromptPrefix?: string;
  onOpenVideoStudio?: () => void;
}

export const TicketDescriptionSection: React.FC<TicketDescriptionSectionProps> = ({
  ticket,
  copyPromptPrefix,
  onOpenVideoStudio
}) => {
  const { toast } = useToast();

  const [isEditingDescription, setIsEditingDescription] = useState(false);
  const [descriptionInput, setDescriptionInput] = useState('');
  const [isSavingDescription, setIsSavingDescription] = useState(false);
  const [showRawTranscription, setShowRawTranscription] = useState(false);
  const [copiedTranscription, setCopiedTranscription] = useState(false);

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
    } catch {
      toast.error('Error al guardar la descripción');
    } finally {
      setIsSavingDescription(false);
    }
  };

  const handleCopyTranscription = async () => {
    const textContent = ticket.description || ticket.transcription || ticket.rawInputText || '';
    const promptText = (copyPromptPrefix !== undefined ? copyPromptPrefix : DEFAULT_COPY_PROMPT_PREFIX).trim();
    const prefix = promptText ? `${promptText}\n---\n` : '';
    const fullTextToCopy = `${prefix}${textContent}`;

    try {
      await navigator.clipboard.writeText(fullTextToCopy);
      setCopiedTranscription(true);
      toast.success('Copiado al portapapeles con formato de análisis');
      setTimeout(() => setCopiedTranscription(false), 2000);
    } catch {
      toast.error('No se pudo copiar al portapapeles');
    }
  };

  return (
    <>
      {/* 3. Dictated Voice Audio */}
      {ticket.audioUrl && (
        <div>
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '5px',
              fontSize: '0.75rem',
              fontWeight: 700,
              color: 'var(--text-muted)',
              marginBottom: '0.4rem',
              textTransform: 'uppercase',
              letterSpacing: '0.05em'
            }}
          >
            <Mic size={13} color="#0284c7" /> Dictated Voice Track ({ticket.audioDuration || ''}s)
          </label>
          <audio src={ticket.audioUrl} controls style={{ width: '100%', height: '36px' }} />
        </div>
      )}

      {/* 4. Voice Transcription / User Input / Description */}
      <div style={{ backgroundColor: '#f0f9ff', padding: '0.75rem 1rem', borderRadius: '8px', border: '1px solid #bae6fd' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: '0.45rem',
            flexWrap: 'wrap',
            gap: '6px'
          }}
        >
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '5px',
              fontSize: '0.75rem',
              fontWeight: 700,
              color: '#0369a1',
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
              margin: 0
            }}
          >
            <FileText size={13} /> Petición / Descripción Inicial
          </label>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            {!isEditingDescription && (
              <>
                {ticket.videoUrl && onOpenVideoStudio && (
                  <button
                    type="button"
                    onClick={onOpenVideoStudio}
                    title="Editar transcripción junto al vídeo"
                    aria-label="Editar transcripción junto al vídeo"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      background: '#ffffff',
                      color: '#0369a1',
                      border: '1px solid #bae6fd',
                      borderRadius: '6px',
                      padding: '4px 7px',
                      fontSize: '0.72rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <Columns2 size={13} />
                    <span>Vídeo + Texto</span>
                  </button>
                )}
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
              </>
            )}
            <button
              type="button"
              onClick={handleCopyTranscription}
              title="Copiar descripción al portapapeles"
              aria-label="Copiar descripción al portapapeles"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                background: '#ffffff',
                color: copiedTranscription ? '#16a34a' : '#0369a1',
                border: copiedTranscription ? '1px solid #86efac' : '1px solid #bae6fd',
                borderRadius: '6px',
                padding: '4px 8px',
                fontSize: '0.75rem',
                fontWeight: 600,
                cursor: 'pointer',
                transition: 'all 0.15s ease'
              }}
            >
              {copiedTranscription ? <Check size={13} /> : <Copy size={13} />}
              <span>{copiedTranscription ? 'Copiado' : 'Copiar'}</span>
            </button>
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
    </>
  );
};
