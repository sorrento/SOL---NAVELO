import React, { useState, useEffect, useRef, useCallback } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  X,
  Play,
  Pause,
  RotateCcw,
  RotateCw,
  Save,
  Loader2,
  Copy,
  Check,
  FileText,
  FileCode,
  Video,
  Keyboard
} from 'lucide-react';
import { Ticket } from '../../types/ticket';
import { ticketService } from '../../services/ticketService';
import { useToast } from '../../context/ToastContext';
import { useConfirm } from '../../context/ConfirmContext';
import { formatMarkdownArrows } from '../../utils/markdownUtils';
import { DEFAULT_COPY_PROMPT_PREFIX } from '../../types/systemConfig';

interface VideoTranscriptionModalProps {
  ticket: Ticket;
  isOpen: boolean;
  copyPromptPrefix?: string;
  onClose: () => void;
}

const SPEED_OPTIONS = [1, 1.25, 1.5, 1.75, 2];
const SEEK_STEP_SECONDS = 3;

const formatTime = (seconds: number): string => {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

const kbdStyle: React.CSSProperties = {
  display: 'inline-block',
  padding: '1px 5px',
  fontSize: '0.68rem',
  fontWeight: 600,
  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
  color: '#334155',
  backgroundColor: '#f1f5f9',
  border: '1px solid #cbd5e1',
  borderRadius: '4px',
  boxShadow: '0 1px 0 #cbd5e1'
};

export const VideoTranscriptionModal: React.FC<VideoTranscriptionModalProps> = ({
  ticket,
  isOpen,
  copyPromptPrefix,
  onClose
}) => {
  const { toast } = useToast();
  const { confirm } = useConfirm();

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const isConfirmingCloseRef = useRef(false);

  const savedText = (ticket.description || ticket.transcription || ticket.rawInputText || '').trim();
  const [text, setText] = useState(savedText);
  const [isSaving, setIsSaving] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [copied, setCopied] = useState(false);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(ticket.clipDuration || 0);
  const [playbackRate, setPlaybackRate] = useState(1.5);

  const hasUnsavedChanges = text.trim() !== savedText;

  // Sync text & focus textarea when opening or switching ticket
  useEffect(() => {
    if (!isOpen) return;
    setText(ticket.description || ticket.transcription || ticket.rawInputText || '');
    setShowPreview(false);
    const timer = setTimeout(() => {
      textareaRef.current?.focus();
    }, 50);
    return () => clearTimeout(timer);
  }, [isOpen, ticket.id]);

  const focusEditorIfActive = useCallback(() => {
    if (!showPreview) {
      textareaRef.current?.focus();
    }
  }, [showPreview]);

  const togglePlayPause = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      video.play().catch(() => { });
    } else {
      video.pause();
    }
  }, []);

  const seekBy = useCallback((deltaSeconds: number) => {
    const video = videoRef.current;
    if (!video) return;
    const maxTime = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : Infinity;
    const nextTime = Math.min(maxTime, Math.max(0, video.currentTime + deltaSeconds));
    video.currentTime = nextTime;
    setCurrentTime(nextTime);
  }, []);

  const changeSpeed = useCallback((newRate: number) => {
    const video = videoRef.current;
    setPlaybackRate(newRate);
    if (video) {
      video.defaultPlaybackRate = newRate;
      video.playbackRate = newRate;
    }
  }, []);

  const stepSpeed = useCallback((direction: 1 | -1) => {
    const currentIdx = SPEED_OPTIONS.indexOf(playbackRate);
    const baseIdx = currentIdx === -1 ? SPEED_OPTIONS.indexOf(1.5) : currentIdx;
    const nextIdx = Math.min(SPEED_OPTIONS.length - 1, Math.max(0, baseIdx + direction));
    changeSpeed(SPEED_OPTIONS[nextIdx]);
  }, [playbackRate, changeSpeed]);

  const handleSave = useCallback(async () => {
    const clean = text.trim();
    if (clean === savedText) {
      toast.info('No hay cambios pendientes por guardar');
      return;
    }
    setIsSaving(true);
    try {
      await ticketService.updateTicketDescription(ticket.id, clean);
      toast.success('Transcripción actualizada');
    } catch {
      toast.error('Error al guardar la transcripción');
    } finally {
      setIsSaving(false);
    }
  }, [text, savedText, ticket.id, toast]);

  const handleCopy = async () => {
    const promptText = (copyPromptPrefix !== undefined ? copyPromptPrefix : DEFAULT_COPY_PROMPT_PREFIX).trim();
    const prefix = promptText ? `${promptText}\n---\n` : '';
    const fullText = `${prefix}${text.trim()}`;
    try {
      await navigator.clipboard.writeText(fullText);
      setCopied(true);
      toast.success('Copiado al portapapeles con formato de análisis');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('No se pudo copiar al portapapeles');
    }
  };

  const handleRequestClose = useCallback(async () => {
    if (isConfirmingCloseRef.current) return;
    if (!hasUnsavedChanges) {
      onClose();
      return;
    }
    isConfirmingCloseRef.current = true;
    try {
      const discard = await confirm({
        title: 'Cambios sin guardar',
        message: 'Tienes cambios en la transcripción que aún no se han guardado. ¿Quieres salir sin guardar?',
        confirmText: 'Salir sin guardar',
        cancelText: 'Seguir editando',
        type: 'danger'
      });
      if (discard) {
        onClose();
      }
    } finally {
      isConfirmingCloseRef.current = false;
    }
  }, [hasUnsavedChanges, confirm, onClose]);

  // Global keyboard shortcuts inside the modal (capture phase so Alt combos don't trigger browser actions)
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (isConfirmingCloseRef.current) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        handleRequestClose();
        return;
      }

      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 's') {
        e.preventDefault();
        e.stopPropagation();
        handleSave();
        return;
      }

      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.code === 'Space') {
        e.preventDefault();
        e.stopPropagation();
        togglePlayPause();
        return;
      }

      if (e.altKey && !e.ctrlKey && !e.metaKey) {
          if (e.key.toLowerCase() === 'k') {
            e.preventDefault();
            e.stopPropagation();
            togglePlayPause();
          } else if (e.key === 'ArrowLeft') {
            e.preventDefault();
            e.stopPropagation();
            seekBy(e.shiftKey ? -10 : -SEEK_STEP_SECONDS);
          } else if (e.key === 'ArrowRight') {
            e.preventDefault();
            e.stopPropagation();
            seekBy(e.shiftKey ? 10 : SEEK_STEP_SECONDS);
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            e.stopPropagation();
            stepSpeed(1);
          } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            e.stopPropagation();
            stepSpeed(-1);
          }
        }
      };

      window.addEventListener('keydown', handleKeyDown, true);
      return () => window.removeEventListener('keydown', handleKeyDown, true);
    }, [isOpen, handleRequestClose, handleSave, togglePlayPause, seekBy, stepSpeed]);

  if (!isOpen || !ticket.videoUrl) return null;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1200,
        backgroundColor: 'rgba(15, 23, 42, 0.85)',
        display: 'flex',
        alignItems: 'stretch',
        justifyContent: 'stretch',
        padding: 0
      }}
      onClick={handleRequestClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100vw',
          height: '100vh',
          backgroundColor: '#ffffff',
          borderRadius: 0,
          boxShadow: 'none',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          border: 'none'
        }}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '0.75rem 1.15rem',
            borderBottom: '1px solid #e2e8f0',
            backgroundColor: '#f8fafc',
            gap: '1rem'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', minWidth: 0 }}>
            <div
              style={{
                width: '30px',
                height: '30px',
                borderRadius: '8px',
                backgroundColor: '#e0f2fe',
                color: '#0284c7',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}
            >
              <Video size={16} />
            </div>
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontSize: '0.9rem',
                  fontWeight: 700,
                  color: '#0f172a',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis'
                }}
              >
                Revisión de vídeo y transcripción
              </div>
              <div
                style={{
                  fontSize: '0.75rem',
                  color: '#64748b',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis'
                }}
              >
                {ticket.title}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
            {hasUnsavedChanges && (
              <span
                style={{
                  fontSize: '0.73rem',
                  fontWeight: 600,
                  color: '#b45309',
                  backgroundColor: '#fef3c7',
                  border: '1px solid #fde68a',
                  padding: '3px 8px',
                  borderRadius: '999px'
                }}
              >
                Sin guardar
              </span>
            )}
            <button
              type="button"
              onClick={handleCopy}
              title="Copiar transcripción con prompt de análisis"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '6px 10px',
                fontSize: '0.78rem',
                fontWeight: 600,
                borderRadius: '7px',
                border: copied ? '1px solid #86efac' : '1px solid #cbd5e1',
                backgroundColor: copied ? '#f0fdf4' : '#ffffff',
                color: copied ? '#16a34a' : '#334155',
                cursor: 'pointer'
              }}
            >
              {copied ? <Check size={14} /> : <Copy size={14} />}
              <span>{copied ? 'Copiado' : 'Copiar'}</span>
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={isSaving || !hasUnsavedChanges}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 12px',
                fontSize: '0.8rem',
                fontWeight: 600,
                borderRadius: '7px',
                border: 'none',
                backgroundColor: hasUnsavedChanges ? '#0284c7' : '#cbd5e1',
                color: '#ffffff',
                cursor: isSaving || !hasUnsavedChanges ? 'not-allowed' : 'pointer'
              }}
            >
              {isSaving ? <Loader2 size={14} className="spin" /> : <Save size={14} />}
              <span>{isSaving ? 'Guardando...' : 'Guardar'}</span>
            </button>
            <button
              type="button"
              onClick={handleRequestClose}
              title="Cerrar (Esc)"
              aria-label="Cerrar"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '32px',
                height: '32px',
                borderRadius: '7px',
                border: '1px solid #e2e8f0',
                backgroundColor: '#ffffff',
                color: '#475569',
                cursor: 'pointer'
              }}
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Split Body */}
        <div
          style={{
            flex: 1,
            minHeight: 0,
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 3.2fr) minmax(300px, 1fr)',
            gap: '0'
          }}
        >
          {/* Left Column: Video Player & Controls */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              padding: '1rem',
              backgroundColor: '#0f172a',
              gap: '0.75rem',
              minHeight: 0
            }}
          >
            <div
              style={{
                flex: 1,
                minHeight: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: '#020617',
                borderRadius: '10px',
                overflow: 'hidden'
              }}
            >
              <video
                ref={(el) => {
                  videoRef.current = el;
                  if (el && el.defaultPlaybackRate !== playbackRate) {
                    el.defaultPlaybackRate = playbackRate;
                    el.playbackRate = playbackRate;
                  }
                }}
                src={ticket.videoUrl}
                controls
                preload="metadata"
                onLoadedMetadata={(e) => {
                  e.currentTarget.defaultPlaybackRate = playbackRate;
                  e.currentTarget.playbackRate = playbackRate;
                  if (Number.isFinite(e.currentTarget.duration)) {
                    setDuration(e.currentTarget.duration);
                  }
                }}
                onPlay={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
                onEnded={() => setIsPlaying(false)}
                onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                onRateChange={(e) => setPlaybackRate(e.currentTarget.playbackRate)}
                style={{
                  width: '100%',
                  height: '100%',
                  maxHeight: '100%',
                  objectFit: 'contain'
                }}
              />
            </div>

            {/* Quick Player Bar */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '8px',
                padding: '0.5rem 0.75rem',
                backgroundColor: '#1e293b',
                borderRadius: '8px',
                color: '#e2e8f0'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <button
                  type="button"
                  onClick={() => {
                    seekBy(-SEEK_STEP_SECONDS);
                    focusEditorIfActive();
                  }}
                  title="Retroceder 3s (Alt + ←)"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    padding: '5px 9px',
                    borderRadius: '6px',
                    border: '1px solid #334155',
                    backgroundColor: '#0f172a',
                    color: '#e2e8f0',
                    fontSize: '0.76rem',
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  <RotateCcw size={13} /> -{SEEK_STEP_SECONDS}s
                </button>
                <button
                  type="button"
                  onClick={() => {
                    togglePlayPause();
                    focusEditorIfActive();
                  }}
                  title="Play / Pausa (Ctrl + Espacio)"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '5px 12px',
                    borderRadius: '6px',
                    border: 'none',
                    backgroundColor: '#0284c7',
                    color: '#ffffff',
                    fontSize: '0.78rem',
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  {isPlaying ? <Pause size={14} /> : <Play size={14} />}
                  <span>{isPlaying ? 'Pausar' : 'Reproducir'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    seekBy(SEEK_STEP_SECONDS);
                    focusEditorIfActive();
                  }}
                  title="Avanzar 3s (Alt + →)"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    padding: '5px 9px',
                    borderRadius: '6px',
                    border: '1px solid #334155',
                    backgroundColor: '#0f172a',
                    color: '#e2e8f0',
                    fontSize: '0.76rem',
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  +{SEEK_STEP_SECONDS}s <RotateCw size={13} />
                </button>
                <span
                  style={{
                    marginLeft: '6px',
                    fontSize: '0.76rem',
                    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
                    color: '#94a3b8'
                  }}
                >
                  {formatTime(currentTime)} / {formatTime(duration)}
                </span>
              </div>

              {/* Speed selector */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                {SPEED_OPTIONS.map((rate) => {
                  const active = Math.abs(playbackRate - rate) < 0.01;
                  return (
                    <button
                      key={rate}
                      type="button"
                      onClick={() => {
                        changeSpeed(rate);
                        focusEditorIfActive();
                      }}
                      style={{
                        padding: '3px 7px',
                        borderRadius: '5px',
                        border: active ? '1px solid #38bdf8' : '1px solid #334155',
                        backgroundColor: active ? '#0369a1' : '#0f172a',
                        color: active ? '#ffffff' : '#cbd5e1',
                        fontSize: '0.72rem',
                        fontWeight: 600,
                        cursor: 'pointer'
                      }}
                    >
                      {rate}x
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Discreet Shortcuts Hint */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '10px',
                padding: '0.45rem 0.7rem',
                backgroundColor: 'rgba(30, 41, 59, 0.75)',
                borderRadius: '7px',
                fontSize: '0.72rem',
                color: '#94a3b8'
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: '#cbd5e1', fontWeight: 600 }}>
                <Keyboard size={13} /> Atajos:
              </span>
              <span>
                <kbd style={kbdStyle}>Ctrl</kbd> + <kbd style={kbdStyle}>Espacio</kbd> Play/Pausa
              </span>
              <span>
                <kbd style={kbdStyle}>Alt</kbd> + <kbd style={kbdStyle}>←</kbd>/<kbd style={kbdStyle}>→</kbd> ±{SEEK_STEP_SECONDS}s
              </span>
              <span>
                <kbd style={kbdStyle}>Alt</kbd> + <kbd style={kbdStyle}>↑</kbd>/<kbd style={kbdStyle}>↓</kbd> Velocidad
              </span>
              <span>
                <kbd style={kbdStyle}>Ctrl</kbd> + <kbd style={kbdStyle}>S</kbd> Guardar
              </span>
            </div>
          </div>

          {/* Right Column: Transcription Editor */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              borderLeft: '1px solid #e2e8f0',
              backgroundColor: '#ffffff',
              minHeight: 0
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '0.7rem 1rem',
                borderBottom: '1px solid #e2e8f0',
                backgroundColor: '#f8fafc'
              }}
            >
              <span
                style={{
                  fontSize: '0.76rem',
                  fontWeight: 700,
                  color: '#0369a1',
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em'
                }}
              >
                Transcripción / Descripción
              </span>
              <button
                type="button"
                onClick={() => setShowPreview((prev) => !prev)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  padding: '4px 9px',
                  fontSize: '0.74rem',
                  fontWeight: 600,
                  borderRadius: '6px',
                  border: '1px solid #bae6fd',
                  backgroundColor: showPreview ? '#e0f2fe' : '#ffffff',
                  color: '#0369a1',
                  cursor: 'pointer'
                }}
              >
                {showPreview ? <FileText size={13} /> : <FileCode size={13} />}
                <span>{showPreview ? 'Volver a editar' : 'Vista previa'}</span>
              </button>
            </div>

            <div style={{ flex: 1, minHeight: 0, padding: '0.9rem 1rem', display: 'flex', flexDirection: 'column' }}>
              {showPreview ? (
                <div
                  className="markdown-body transcription-markdown"
                  style={{
                    flex: 1,
                    overflowY: 'auto',
                    fontSize: '0.88rem',
                    lineHeight: 1.6,
                    color: '#1e293b',
                    padding: '0.5rem',
                    backgroundColor: '#f8fafc',
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0'
                  }}
                >
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                    {formatMarkdownArrows(text || '(Sin transcripción)')}
                  </ReactMarkdown>
                </div>
              ) : (
                <textarea
                  ref={textareaRef}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="Edita aquí la transcripción para hacerla más clara mientras controlas el vídeo con Alt + teclas..."
                  style={{
                    flex: 1,
                    width: '100%',
                    resize: 'none',
                    border: '1px solid #cbd5e1',
                    borderRadius: '8px',
                    padding: '0.75rem 0.85rem',
                    fontSize: '0.88rem',
                    lineHeight: 1.6,
                    color: '#0f172a',
                    backgroundColor: '#ffffff',
                    outline: 'none',
                    fontFamily: 'inherit'
                  }}
                />
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
