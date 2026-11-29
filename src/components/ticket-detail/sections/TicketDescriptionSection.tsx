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
      toast.success('Description updated');
    } catch {
      toast.error('Error saving description');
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
      toast.success('Copied to clipboard with analysis format');
      setTimeout(() => setCopiedTranscription(false), 2000);
    } catch {
      toast.error('Could not copy to clipboard');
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
            <FileText size={13} /> Request / Initial Description
          </label>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            {!isEditingDescription && (
              <>
                {ticket.videoUrl && onOpenVideoStudio && (
                  <button
                    type="button"
                    onClick={onOpenVideoStudio}
                    title="Edit transcription alongside video"
                    aria-label="Edit transcription alongside video"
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
                    <span>Video + Text</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setDescriptionInput(ticket.description || ticket.transcription || ticket.rawInputText || '');
                    setIsEditingDescription(true);
                  }}
                  title="Edit ticket description"
                  aria-label="Edit ticket description"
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
                  title={showRawTranscription ? 'View formatted with Markdown' : 'View plain raw text'}
                  aria-label={showRawTranscription ? 'View formatted with Markdown' : 'View plain raw text'}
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
              title={copiedTranscription ? 'Copied to clipboard' : 'Copy description to clipboard'}
              aria-label="Copy description to clipboard"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: '#ffffff',
                color: copiedTranscription ? '#16a34a' : '#0369a1',
                border: copiedTranscription ? '1px solid #86efac' : '1px solid #bae6fd',
                borderRadius: '6px',
                padding: '5px',
                cursor: 'pointer',
                transition: 'all 0.15s ease'
              }}
            >
              {copiedTranscription ? <Check size={13} /> : <Copy size={13} />}
            </button>
          </div>
        </div>

        {isEditingDescription ? (
          <div style={{ marginTop: '0.5rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <textarea
              value={descriptionInput}
              onChange={(e) => setDescriptionInput(e.target.value)}
              placeholder="Enter request details..."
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
                Cancel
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
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <Check size={12} />
                    <span>Save changes</span>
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
              {ticket.description || ticket.transcription || ticket.rawInputText || '(No initial description)'}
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
                {formatMarkdownArrows(ticket.description || ticket.transcription || ticket.rawInputText || '*(No initial description)*')}
              </ReactMarkdown>
            </div>
          )
        )}
      </div>
    </>
  );
};
