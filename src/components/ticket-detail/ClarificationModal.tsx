import React, { useRef, useState } from 'react';
import { X, HelpCircle, Check, Copy } from 'lucide-react';
import { Ticket } from '../../types/ticket';
import { useAuth } from '../../context/AuthContext';
import { ticketService } from '../../services/ticketService';
import { useToast } from '../../context/ToastContext';
import { extractClarificationFromMarkdown } from '../../utils/clarificationParser';
import { buildClarificationClipboardMarkdown } from './clarification/clarificationMarkdown';
import { ClarificationCreateForm } from './clarification/ClarificationCreateForm';
import { ClarificationAnswerView } from './clarification/ClarificationAnswerView';

interface ClarificationModalProps {
  ticket: Ticket;
  isOpen: boolean;
  onClose: () => void;
  mode?: 'create' | 'answer' | 'view';
}

export const ClarificationModal: React.FC<ClarificationModalProps> = ({
  ticket,
  isOpen,
  onClose,
  mode: initialMode
}) => {
  const { currentUser, isDev } = useAuth();
  const { toast } = useToast();

  const activeClarification = ticket.activeClarification;

  const currentMode: 'create' | 'answer' | 'view' = initialMode || (() => {
    if (activeClarification && activeClarification.status === 'pending') {
      return isDev ? 'view' : 'answer';
    }
    return isDev ? 'create' : 'view';
  })();

  const [understanding, setUnderstanding] = useState(
    activeClarification?.understandingMarkdown || ''
  );
  const [questions, setQuestions] = useState<string[]>(
    activeClarification?.questions.map((q) => q.question) || ['']
  );
  const [activeTab, setActiveTab] = useState<'write' | 'preview'>('write');

  const [answers, setAnswers] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    if (activeClarification?.questions) {
      activeClarification.questions.forEach((q) => {
        init[q.id] = q.answer || '';
      });
    }
    return init;
  });
  const [userGeneralNote, setUserGeneralNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [copiedMd, setCopiedMd] = useState(false);
  const [extractionBackup, setExtractionBackup] = useState<{
    understanding: string;
    questions: string[];
  } | null>(null);
  const mouseDownOnBackdropRef = useRef(false);

  if (!isOpen) return null;

  const handleCopyAllMd = async () => {
    try {
      const md = buildClarificationClipboardMarkdown({
        ticket,
        currentMode,
        understanding,
        questions,
        activeClarification,
        answers,
        userGeneralNote
      });
      await navigator.clipboard.writeText(md);
      setCopiedMd(true);
      toast.success('Análisis, preguntas y respuestas copiados en Markdown');
      setTimeout(() => setCopiedMd(false), 2500);
    } catch (err) {
      console.error('Error al copiar al portapapeles:', err);
      toast.error('No se pudo copiar al portapapeles');
    }
  };

  const handleAddQuestion = () => setQuestions([...questions, '']);

  const handleRemoveQuestion = (index: number) => {
    if (questions.length <= 1) return;
    setQuestions(questions.filter((_, i) => i !== index));
  };

  const handleQuestionChange = (index: number, val: string) => {
    const updated = [...questions];
    updated[index] = val;
    setQuestions(updated);
  };

  const handleExtractQuestions = () => {
    if (!understanding.trim()) {
      toast.error('Pega primero el texto con tu análisis y dudas');
      return;
    }

    const parsed = extractClarificationFromMarkdown(understanding);
    if (parsed.questions.length === 0) {
      toast.error('No se detectaron preguntas. Incluye un encabezado como "### Dudas" o una lista numerada.');
      return;
    }

    setExtractionBackup({ understanding, questions });

    const existingNonEmpty = questions.filter((q) => q.trim().length > 0);
    const nextQuestions =
      existingNonEmpty.length === 0
        ? parsed.questions
        : [...existingNonEmpty, ...parsed.questions];

    setUnderstanding(parsed.understandingMarkdown);
    setQuestions(nextQuestions);

    toast.success(
      `${parsed.questions.length} ${parsed.questions.length === 1 ? 'pregunta extraída' : 'preguntas extraídas'} automáticamente`
    );
  };

  const handleUndoExtraction = () => {
    if (!extractionBackup) return;
    setUnderstanding(extractionBackup.understanding);
    setQuestions(extractionBackup.questions);
    setExtractionBackup(null);
    toast.success('Extracción revertida');
  };

  const handleSubmitDev = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!understanding.trim()) {
      toast.error('Por favor escribe tu análisis o entendimiento del problema');
      return;
    }

    const validQuestions = questions.filter((q) => q.trim().length > 0);
    if (validQuestions.length === 0) {
      toast.error('Debes incluir al menos una pregunta para el usuario');
      return;
    }

    setSubmitting(true);
    try {
      await ticketService.submitClarificationRequest({
        ticket,
        devId: currentUser.id,
        devName: currentUser.name || 'Desarrollador',
        devEmail: currentUser.email,
        understandingMarkdown: understanding,
        questions: validQuestions
      });

      toast.success('Solicitud enviada al usuario con éxito. Estado actualizado a "Requiere Info".');
      onClose();
    } catch (err: any) {
      console.error(err);
      toast.error('Error al enviar solicitud: ' + (err?.message || 'Error desconocido'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClarification) return;

    const answeredCount = Object.values(answers).filter((a) => a && a.trim().length > 0).length;
    if (answeredCount === 0 && !userGeneralNote.trim()) {
      toast.error('Por favor responde a las preguntas antes de enviar.');
      return;
    }

    setSubmitting(true);
    try {
      await ticketService.answerClarificationRequest({
        ticket,
        user: {
          id: currentUser.id,
          name: currentUser.name || 'Usuario',
          email: currentUser.email
        },
        answers,
        generalNote: userGeneralNote
      });

      toast.success('¡Aclaraciones enviadas al equipo de desarrollo! El ticket volvió a "Abierto".');
      onClose();
    } catch (err: any) {
      console.error(err);
      toast.error('Error al enviar respuestas: ' + (err?.message || 'Error'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.75)',
        backdropFilter: 'blur(5px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1100,
        padding: '1.5rem'
      }}
      onMouseDown={(e) => {
        mouseDownOnBackdropRef.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (mouseDownOnBackdropRef.current && e.target === e.currentTarget) {
          onClose();
        }
        mouseDownOnBackdropRef.current = false;
      }}
    >
      <div
        style={{
          backgroundColor: '#ffffff',
          borderRadius: '16px',
          width: '100%',
          maxWidth: '1050px',
          height: '90vh',
          maxHeight: '850px',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.35)',
          border: '1px solid rgba(255, 255, 255, 0.2)'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          style={{
            padding: '1.25rem 1.75rem',
            borderBottom: '1px solid var(--border)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: 'linear-gradient(to right, #f8fafc, #ffffff)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              style={{
                width: '42px',
                height: '42px',
                borderRadius: '10px',
                backgroundColor: currentMode === 'answer' ? '#fff7ed' : '#eff6ff',
                color: currentMode === 'answer' ? '#ea580c' : '#2563eb',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                border: `1.5px solid ${currentMode === 'answer' ? '#ffedd5' : '#dbeafe'}`
              }}
            >
              <HelpCircle size={22} />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span
                  style={{
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.05em',
                    padding: '2px 8px',
                    borderRadius: '6px',
                    backgroundColor: currentMode === 'answer' ? '#fed7aa' : '#bfdbfe',
                    color: currentMode === 'answer' ? '#9a3412' : '#1e40af'
                  }}
                >
                  {currentMode === 'create'
                    ? 'Dev Request (RFC)'
                    : currentMode === 'answer'
                    ? 'Respuesta Requerida'
                    : 'Aclaraciones'}
                </span>
                <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
                  Ticket #{ticket.id}
                </span>
              </div>
              <h2
                style={{
                  fontSize: '1.2rem',
                  fontWeight: 800,
                  color: 'var(--text-main)',
                  margin: '3px 0 0 0',
                  lineHeight: 1.3
                }}
              >
                {currentMode === 'create'
                  ? 'Plantear Entendimiento y Preguntas al Usuario'
                  : currentMode === 'answer'
                  ? 'Revisar Análisis y Responder Preguntas del Desarrollador'
                  : 'Análisis y Preguntas Aclaratorias del Ticket'}
              </h2>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              type="button"
              onClick={handleCopyAllMd}
              title="Copiar descripción, preguntas y respuestas en formato Markdown"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 12px',
                fontSize: '0.78rem',
                fontWeight: 700,
                color: copiedMd ? '#16a34a' : '#334155',
                backgroundColor: copiedMd ? '#f0fdf4' : '#f8fafc',
                border: `1.5px solid ${copiedMd ? '#86efac' : '#cbd5e1'}`,
                borderRadius: '8px',
                cursor: 'pointer',
                transition: 'all 0.15s ease'
              }}
              onMouseEnter={(e) => {
                if (!copiedMd) {
                  e.currentTarget.style.backgroundColor = '#f1f5f9';
                  e.currentTarget.style.borderColor = '#94a3b8';
                }
              }}
              onMouseLeave={(e) => {
                if (!copiedMd) {
                  e.currentTarget.style.backgroundColor = '#f8fafc';
                  e.currentTarget.style.borderColor = '#cbd5e1';
                }
              }}
            >
              {copiedMd ? <Check size={14} color="#16a34a" /> : <Copy size={14} color="#64748b" />}
              <span>{copiedMd ? 'Copiado al Portapapeles' : 'Copiar Todo (MD)'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              title="Cerrar ventana"
              style={{
                background: '#f1f5f9',
                border: 'none',
                borderRadius: '8px',
                padding: '8px',
                cursor: 'pointer',
                color: '#64748b',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'all 0.15s ease'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = '#e2e8f0';
                e.currentTarget.style.color = '#1e293b';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = '#f1f5f9';
                e.currentTarget.style.color = '#64748b';
              }}
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
          {currentMode === 'create' && (
            <ClarificationCreateForm
              understanding={understanding}
              setUnderstanding={setUnderstanding}
              questions={questions}
              activeTab={activeTab}
              setActiveTab={setActiveTab}
              submitting={submitting}
              hasExtractionBackup={Boolean(extractionBackup)}
              onUndoExtraction={handleUndoExtraction}
              onExtractQuestions={handleExtractQuestions}
              onAddQuestion={handleAddQuestion}
              onRemoveQuestion={handleRemoveQuestion}
              onQuestionChange={handleQuestionChange}
              onSubmit={handleSubmitDev}
            />
          )}

          {(currentMode === 'answer' || currentMode === 'view') && activeClarification && (
            <ClarificationAnswerView
              activeClarification={activeClarification}
              currentMode={currentMode}
              answers={answers}
              setAnswers={setAnswers}
              userGeneralNote={userGeneralNote}
              setUserGeneralNote={setUserGeneralNote}
              submitting={submitting}
              onSubmit={handleSubmitUser}
            />
          )}

          {currentMode === 'view' && !activeClarification && (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                width: '100%',
                padding: '3rem',
                color: '#64748b',
                textAlign: 'center'
              }}
            >
              <HelpCircle size={48} color="#cbd5e1" style={{ marginBottom: '1rem' }} />
              <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#334155' }}>
                No hay aclaraciones pendientes
              </h3>
              <p style={{ fontSize: '0.85rem', maxWidth: '420px', marginTop: '0.5rem' }}>
                Actualmente no hay ninguna solicitud de aclaraciones abierta para este ticket.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
