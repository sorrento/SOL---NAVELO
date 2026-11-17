import React, { useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { 
  X, 
  HelpCircle, 
  Send, 
  Plus, 
  Trash2, 
  Eye, 
  Edit3, 
  CheckCircle2, 
  Clock, 
  FileText,
  AlertCircle,
  Terminal,
  User,
  Check,
  Copy,
  ListPlus,
  Undo2
} from 'lucide-react';
import { Ticket, ClarificationRequest } from '../../types/ticket';
import { useAuth } from '../../context/AuthContext';
import { ticketService } from '../../services/ticketService';
import { useToast } from '../../context/ToastContext';
import { formatMarkdownArrows } from '../../utils/markdownUtils';
import { extractClarificationFromMarkdown } from '../../utils/clarificationParser';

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

  // Determinar modo automáticamente si no se especifica
  const currentMode: 'create' | 'answer' | 'view' = initialMode || (() => {
    if (activeClarification && activeClarification.status === 'pending') {
      return isDev ? 'view' : 'answer';
    }
    return isDev ? 'create' : 'view';
  })();

  // State para Dev (Crear solicitud)
  const [understanding, setUnderstanding] = useState(
    activeClarification?.understandingMarkdown || ''
  );
  const [questions, setQuestions] = useState<string[]>(
    activeClarification?.questions.map(q => q.question) || ['']
  );
  const [activeTab, setActiveTab] = useState<'write' | 'preview'>('write');

  // State para Usuario (Responder solicitud)
  const [answers, setAnswers] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    if (activeClarification?.questions) {
      activeClarification.questions.forEach(q => {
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

  // Copiar todo en Markdown estructurado
  const handleCopyAllMd = async () => {
    try {
      let md = '';

      // Título y datos de cabecera
      md += `# Aclaraciones - Ticket #${ticket.id}: ${ticket.title}\n\n`;

      // 1. Entendimiento / Análisis del dev
      const desc = currentMode === 'create' ? understanding : (activeClarification?.understandingMarkdown || ticket.description || '');
      if (desc && desc.trim()) {
        md += `## Entendimiento y Análisis del Problema\n\n`;
        md += `${desc.trim()}\n\n`;
      }

      // 2. Preguntas y respuestas correspondientes
      md += `## Preguntas y Aclaraciones\n\n`;

      if (currentMode === 'create') {
        const validQuestions = questions.filter(q => q.trim().length > 0);
        if (validQuestions.length > 0) {
          validQuestions.forEach((q, idx) => {
            md += `### ${idx + 1}. ${q.trim()}\n\n`;
            md += `> *(Pendiente de respuesta del usuario)*\n\n`;
          });
        }
      } else if (activeClarification?.questions) {
        activeClarification.questions.forEach((q, idx) => {
          md += `### ${idx + 1}. ${q.question.trim()}\n\n`;
          const currentAnswer = answers[q.id] || q.answer;
          if (currentAnswer && currentAnswer.trim()) {
            md += `**Respuesta:**\n${currentAnswer.trim()}\n\n`;
          } else {
            md += `> *(Sin respuesta)*\n\n`;
          }
        });
      }

      // 3. Comentario global del usuario si existe
      if (userGeneralNote && userGeneralNote.trim()) {
        md += `## Nota Adicional del Usuario\n\n`;
        md += `> ${userGeneralNote.trim()}\n\n`;
      }

      await navigator.clipboard.writeText(md.trim() + '\n');
      setCopiedMd(true);
      toast.success('Análisis, preguntas y respuestas copiados en Markdown');
      setTimeout(() => setCopiedMd(false), 2500);
    } catch (err) {
      console.error('Error al copiar al portapapeles:', err);
      toast.error('No se pudo copiar al portapapeles');
    }
  };

  // Helpers para manejo de preguntas (Dev)
  const handleAddQuestion = () => {
    setQuestions([...questions, '']);
  };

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

  // Submit Dev: Crear solicitud de aclaraciones
  const handleSubmitDev = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!understanding.trim()) {
      toast.error('Por favor escribe tu análisis o entendimiento del problema');
      return;
    }

    const validQuestions = questions.filter(q => q.trim().length > 0);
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

  // Submit User: Responder preguntas
  const handleSubmitUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClarification) return;

    // Verificar que al menos respondió una pregunta
    const answeredCount = Object.values(answers).filter(a => a && a.trim().length > 0).length;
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
            {/* Botón Copiar Todo (Markdown) */}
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
          {/* MODO CREAR (DEV) */}
          {currentMode === 'create' && (
            <form
              onSubmit={handleSubmitDev}
              style={{
                display: 'grid',
                gridTemplateColumns: '1.2fr 0.8fr',
                width: '100%',
                height: '100%'
              }}
            >
              {/* Columna Izquierda: Editor Markdown para el entendimiento */}
              <div
                style={{
                  padding: '1.5rem',
                  borderRight: '1px solid var(--border)',
                  display: 'flex',
                  flexDirection: 'column',
                  overflowY: 'auto'
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: '0.75rem'
                  }}
                >
                  <label
                    style={{
                      fontSize: '0.85rem',
                      fontWeight: 700,
                      color: 'var(--text-main)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px'
                    }}
                  >
                    <FileText size={16} color="#0284c7" />
                    1. Tu entendimiento del problema (Markdown amplio)
                  </label>

                  {/* Acciones y Tabs Escribir / Previsualizar */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    {extractionBackup && (
                      <button
                        type="button"
                        onClick={handleUndoExtraction}
                        title="Deshacer última extracción"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          padding: '4px 9px',
                          fontSize: '0.75rem',
                          fontWeight: 600,
                          borderRadius: '6px',
                          border: '1px solid #cbd5e1',
                          backgroundColor: '#ffffff',
                          color: '#475569',
                          cursor: 'pointer'
                        }}
                      >
                        <Undo2 size={12} />
                        Deshacer
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={handleExtractQuestions}
                      disabled={!understanding.trim()}
                      title="Separar la sección de dudas del texto y pasarlas a la lista de preguntas"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        padding: '4px 10px',
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        borderRadius: '6px',
                        border: '1px solid #fed7aa',
                        backgroundColor: understanding.trim() ? '#fff7ed' : '#f8fafc',
                        color: understanding.trim() ? '#c2410c' : '#94a3b8',
                        cursor: understanding.trim() ? 'pointer' : 'not-allowed',
                        transition: 'all 0.15s ease'
                      }}
                    >
                      <ListPlus size={13} />
                      Extraer preguntas
                    </button>

                    <div
                      style={{
                        display: 'flex',
                        backgroundColor: '#f1f5f9',
                        padding: '2px',
                        borderRadius: '6px'
                      }}
                    >
                    <button
                      type="button"
                      onClick={() => setActiveTab('write')}
                      style={{
                        padding: '3px 10px',
                        fontSize: '0.75rem',
                        fontWeight: 600,
                        borderRadius: '4px',
                        border: 'none',
                        cursor: 'pointer',
                        backgroundColor: activeTab === 'write' ? '#ffffff' : 'transparent',
                        color: activeTab === 'write' ? '#0f172a' : '#64748b',
                        boxShadow: activeTab === 'write' ? '0 1px 2px rgba(0,0,0,0.06)' : 'none'
                      }}
                    >
                      <Edit3 size={12} style={{ display: 'inline', marginRight: '4px' }} />
                      Escribir
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('preview')}
                      style={{
                        padding: '3px 10px',
                        fontSize: '0.75rem',
                        fontWeight: 600,
                        borderRadius: '4px',
                        border: 'none',
                        cursor: 'pointer',
                        backgroundColor: activeTab === 'preview' ? '#ffffff' : 'transparent',
                        color: activeTab === 'preview' ? '#0f172a' : '#64748b',
                        boxShadow: activeTab === 'preview' ? '0 1px 2px rgba(0,0,0,0.06)' : 'none'
                      }}
                    >
                      <Eye size={12} style={{ display: 'inline', marginRight: '4px' }} />
                      Vista previa
                    </button>
                    </div>
                  </div>
                </div>

                <p style={{ fontSize: '0.78rem', color: '#64748b', margin: '0 0 0.75rem 0' }}>
                  Explica con total comodidad el contexto técnico, qué revisaste, qué crees que ocurre y qué hipótesis tienes. Puedes pegar código, listas y tablas en Markdown.
                </p>

                {activeTab === 'write' ? (
                  <textarea
                    value={understanding}
                    onChange={(e) => setUnderstanding(e.target.value)}
                    placeholder="Escribe aquí tu análisis detallado en Markdown...&#10;&#10;Ejemplo:&#10;He revisado el endpoint `/orders` y veo que cuando el proveedor es LNG Seattle no viene el campo `supplier_code`...&#10;&#10;Por lo tanto, la UI bloquea el guardado porque espera un string no vacío."
                    style={{
                      flex: 1,
                      minHeight: '260px',
                      padding: '1rem',
                      fontFamily: 'Consolas, Monaco, monospace, sans-serif',
                      fontSize: '0.85rem',
                      lineHeight: '1.55',
                      border: '1.5px solid #cbd5e1',
                      borderRadius: '8px',
                      resize: 'none',
                      outline: 'none',
                      backgroundColor: '#fdfdfe',
                      color: '#0f172a'
                    }}
                    onFocus={(e) => (e.target.style.borderColor = 'var(--primary)')}
                    onBlur={(e) => (e.target.style.borderColor = '#cbd5e1')}
                  />
                ) : (
                  <div
                    className="markdown-content"
                    style={{
                      flex: 1,
                      minHeight: '260px',
                      padding: '1rem',
                      border: '1px solid #e2e8f0',
                      borderRadius: '8px',
                      backgroundColor: '#f8fafc',
                      overflowY: 'auto',
                      fontSize: '0.88rem',
                      lineHeight: '1.6'
                    }}
                  >
                    {understanding.trim() ? (
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>
                        {formatMarkdownArrows(understanding)}
                      </ReactMarkdown>
                    ) : (
                      <span style={{ color: '#94a3b8', fontStyle: 'italic' }}>
                        (Sin contenido para previsualizar)
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Columna Derecha: Preguntas Estructuradas */}
              <div
                style={{
                  padding: '1.5rem',
                  display: 'flex',
                  flexDirection: 'column',
                  overflowY: 'auto',
                  backgroundColor: '#f8fafc'
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: '0.75rem'
                  }}
                >
                  <label
                    style={{
                      fontSize: '0.85rem',
                      fontWeight: 700,
                      color: 'var(--text-main)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px'
                    }}
                  >
                    <HelpCircle size={16} color="#d97706" />
                    2. Preguntas concretas para el usuario ({questions.length})
                  </label>

                  <button
                    type="button"
                    onClick={handleAddQuestion}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      color: 'var(--primary)',
                      background: '#e0f2fe',
                      border: '1px solid #bae6fd',
                      borderRadius: '6px',
                      padding: '4px 8px',
                      cursor: 'pointer'
                    }}
                  >
                    <Plus size={13} />
                    Agregar pregunta
                  </button>
                </div>

                <p style={{ fontSize: '0.78rem', color: '#64748b', margin: '0 0 1rem 0' }}>
                  El usuario verá cada pregunta en una caja separada, facilitando que responda a todas sin omitir ninguna.
                </p>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', flex: 1 }}>
                  {questions.map((q, idx) => (
                    <div
                      key={idx}
                      style={{
                        backgroundColor: '#ffffff',
                        border: '1px solid #e2e8f0',
                        borderRadius: '8px',
                        padding: '0.75rem',
                        boxShadow: '0 1px 2px rgba(0,0,0,0.03)'
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          marginBottom: '0.35rem'
                        }}
                      >
                        <span
                          style={{
                            fontSize: '0.75rem',
                            fontWeight: 700,
                            color: '#d97706'
                          }}
                        >
                          Pregunta #{idx + 1}
                        </span>

                        {questions.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveQuestion(idx)}
                            title="Eliminar pregunta"
                            style={{
                              background: 'none',
                              border: 'none',
                              color: '#94a3b8',
                              cursor: 'pointer',
                              padding: '2px'
                            }}
                            onMouseEnter={(e) => (e.currentTarget.style.color = '#ef4444')}
                            onMouseLeave={(e) => (e.currentTarget.style.color = '#94a3b8')}
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>

                      <textarea
                        value={q}
                        onChange={(e) => handleQuestionChange(idx, e.target.value)}
                        placeholder={`Ej: ¿El caso solo aplica para LNG Seattle o también para otros suppliers?`}
                        rows={Math.min(7, Math.max(2, q.split('\n').length))}
                        style={{
                          width: '100%',
                          padding: '0.5rem',
                          fontSize: '0.82rem',
                          borderRadius: '6px',
                          border: '1px solid #cbd5e1',
                          resize: 'vertical',
                          outline: 'none',
                          boxSizing: 'border-box'
                        }}
                        onFocus={(e) => (e.target.style.borderColor = '#d97706')}
                        onBlur={(e) => (e.target.style.borderColor = '#cbd5e1')}
                      />
                    </div>
                  ))}
                </div>

                {/* Footer Submit */}
                <div
                  style={{
                    marginTop: '1.25rem',
                    paddingTop: '1rem',
                    borderTop: '1px solid #e2e8f0',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.5rem'
                  }}
                >
                  <button
                    type="submit"
                    disabled={submitting}
                    style={{
                      width: '100%',
                      padding: '0.75rem',
                      borderRadius: '8px',
                      border: 'none',
                      backgroundColor: '#dc2626',
                      color: 'white',
                      fontWeight: 700,
                      fontSize: '0.88rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '8px',
                      cursor: submitting ? 'not-allowed' : 'pointer',
                      boxShadow: '0 2px 4px rgba(220, 38, 38, 0.25)',
                      opacity: submitting ? 0.7 : 1
                    }}
                  >
                    <Send size={16} />
                    {submitting ? 'Enviando al Usuario...' : 'Enviar Aclaraciones (Pasa a Requiere Info)'}
                  </button>

                  <span style={{ fontSize: '0.7rem', color: '#64748b', textAlign: 'center' }}>
                    Al enviar, el estado del ticket cambiará a <strong>Requiere Info</strong> y el usuario recibirá el aviso destacado.
                  </span>
                </div>
              </div>
            </form>
          )}

          {/* MODO RESPONDER (USUARIO) O VER (DEV / USUARIO) */}
          {(currentMode === 'answer' || currentMode === 'view') && activeClarification && (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1.15fr 0.85fr',
                width: '100%',
                height: '100%'
              }}
            >
              {/* Columna Izquierda: Explicación del Dev en Markdown Limpio */}
              <div
                style={{
                  padding: '1.75rem',
                  borderRight: '1px solid var(--border)',
                  overflowY: 'auto',
                  display: 'flex',
                  flexDirection: 'column'
                }}
              >
                <div
                  style={{
                    backgroundColor: '#f8fafc',
                    border: '1px solid #e2e8f0',
                    borderRadius: '10px',
                    padding: '0.85rem 1rem',
                    marginBottom: '1.25rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <div style={{
                      width: '32px',
                      height: '32px',
                      borderRadius: '6px',
                      backgroundColor: '#f1f5f9',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: '#475569'
                    }}>
                      <Terminal size={16} />
                    </div>
                    <div>
                      <span style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                        Análisis preparado por
                      </span>
                      <strong style={{ display: 'block', fontSize: '0.85rem', color: '#0f172a' }}>
                        {activeClarification.devName} {activeClarification.devEmail && <span style={{ fontWeight: 400, color: '#64748b' }}>({activeClarification.devEmail})</span>}
                      </strong>
                    </div>
                  </div>
                  <span style={{ fontSize: '0.72rem', color: '#64748b', display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <Clock size={12} color="#94a3b8" />
                    {new Date(activeClarification.createdAt).toLocaleString()}
                  </span>
                </div>

                <h3
                  style={{
                    fontSize: '1rem',
                    fontWeight: 800,
                    color: 'var(--text-main)',
                    marginBottom: '0.75rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                >
                  <FileText size={18} color="#0284c7" />
                  Lo que el desarrollador ha entendido:
                </h3>

                <div
                  className="markdown-content"
                  style={{
                    backgroundColor: '#f8fafc',
                    padding: '1.25rem',
                    borderRadius: '10px',
                    border: '1px solid #e2e8f0',
                    fontSize: '0.9rem',
                    lineHeight: '1.65',
                    color: '#1e293b',
                    overflowY: 'auto',
                    flex: 1
                  }}
                >
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                    {formatMarkdownArrows(activeClarification.understandingMarkdown)}
                  </ReactMarkdown>
                </div>
              </div>

              {/* Columna Derecha: Preguntas y Formulario de Respuestas */}
              <div
                style={{
                  padding: '1.75rem',
                  overflowY: 'auto',
                  display: 'flex',
                  flexDirection: 'column',
                  backgroundColor: '#f8fafc'
                }}
              >
                <div style={{ marginBottom: '1rem' }}>
                  <h3
                    style={{
                      fontSize: '1rem',
                      fontWeight: 800,
                      color: 'var(--text-main)',
                      margin: '0 0 0.35rem 0',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px'
                    }}
                  >
                    <HelpCircle size={18} color="#475569" />
                    {currentMode === 'answer' ? 'Por favor responde a estas dudas:' : 'Preguntas y Respuestas:'}
                  </h3>
                  <div style={{ fontSize: '0.78rem', color: '#64748b', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    {currentMode === 'answer' ? (
                      <span>Tu retroalimentación permitirá al equipo técnico desbloquear y resolver el ticket rápidamente.</span>
                    ) : (
                      <>
                        <span style={{ fontWeight: 600 }}>Estado:</span>
                        {activeClarification.status === 'answered' ? (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: '#16a34a', fontWeight: 600 }}>
                            <CheckCircle2 size={13} color="#16a34a" /> Respondido por el usuario
                          </span>
                        ) : (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: '#d97706', fontWeight: 600 }}>
                            <Clock size={13} color="#d97706" /> Esperando respuesta del usuario
                          </span>
                        )}
                      </>
                    )}
                  </div>
                </div>

                <form
                  onSubmit={handleSubmitUser}
                  style={{ display: 'flex', flexDirection: 'column', gap: '1rem', flex: 1 }}
                >
                  {activeClarification.questions.map((q, idx) => (
                    <div
                      key={q.id}
                      style={{
                        backgroundColor: '#ffffff',
                        border: '1px solid #e2e8f0',
                        borderRadius: '10px',
                        padding: '1rem',
                        boxShadow: '0 1px 3px rgba(0,0,0,0.03)'
                      }}
                    >
                      <div
                        style={{
                          fontSize: '0.85rem',
                          fontWeight: 400,
                          color: '#0f172a',
                          marginBottom: '0.65rem',
                          lineHeight: 1.5,
                          display: 'flex',
                          alignItems: 'flex-start',
                          gap: '8px'
                        }}
                      >
                        <span style={{
                          fontSize: '0.72rem',
                          fontWeight: 800,
                          backgroundColor: '#f1f5f9',
                          color: '#475569',
                          padding: '2px 7px',
                          borderRadius: '4px',
                          border: '1px solid #e2e8f0',
                          whiteSpace: 'nowrap',
                          marginTop: '2px'
                        }}>
                          #{idx + 1}
                        </span>
                        <div className="markdown-content" style={{ flex: 1, fontSize: '0.85rem', fontWeight: 400, color: '#1e293b', lineHeight: 1.5 }}>
                          <ReactMarkdown remarkPlugins={[remarkGfm]}>
                            {formatMarkdownArrows(q.question)}
                          </ReactMarkdown>
                        </div>
                      </div>

                      {currentMode === 'answer' ? (
                        <textarea
                          value={answers[q.id] || ''}
                          onChange={(e) =>
                            setAnswers({ ...answers, [q.id]: e.target.value })
                          }
                          placeholder="Escribe tu aclaración aquí (acepta texto o Markdown)..."
                          rows={3}
                          style={{
                            width: '100%',
                            padding: '0.65rem',
                            fontSize: '0.85rem',
                            borderRadius: '6px',
                            border: '1.5px solid #cbd5e1',
                            outline: 'none',
                            resize: 'vertical',
                            boxSizing: 'border-box'
                          }}
                          onFocus={(e) => (e.target.style.borderColor = 'var(--primary)')}
                          onBlur={(e) => (e.target.style.borderColor = '#cbd5e1')}
                        />
                      ) : (
                        <div
                          style={{
                            backgroundColor: '#f8fafc',
                            border: '1px solid #e2e8f0',
                            padding: '0.75rem 0.9rem',
                            borderRadius: '6px',
                            fontSize: '0.85rem',
                            color: q.answer ? '#0f172a' : '#94a3b8'
                          }}
                        >
                          {q.answer ? (
                            <div className="markdown-content" style={{ fontSize: '0.85rem', lineHeight: '1.5' }}>
                              <strong style={{ display: 'block', fontSize: '0.72rem', textTransform: 'uppercase', color: '#64748b', marginBottom: '4px' }}>
                                Respuesta:
                              </strong>
                              <ReactMarkdown remarkPlugins={[remarkGfm]}>
                                {formatMarkdownArrows(q.answer)}
                              </ReactMarkdown>
                            </div>
                          ) : (
                            <span style={{ fontStyle: 'italic', fontSize: '0.8rem' }}>
                              Pendiente de respuesta...
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  ))}

                  {/* Campo de notas generales opcional */}
                  {currentMode === 'answer' && (
                    <div style={{ marginTop: '0.5rem' }}>
                      <label style={{ fontSize: '0.78rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '0.25rem' }}>
                        Nota adicional o comentario global (opcional):
                      </label>
                      <textarea
                        value={userGeneralNote}
                        onChange={(e) => setUserGeneralNote(e.target.value)}
                        placeholder="Cualquier otro detalle adicional que quieras mencionar..."
                        rows={2}
                        style={{
                          width: '100%',
                          padding: '0.5rem',
                          fontSize: '0.82rem',
                          borderRadius: '6px',
                          border: '1px solid #cbd5e1',
                          outline: 'none',
                          boxSizing: 'border-box'
                        }}
                      />
                    </div>
                  )}

                  {/* Botón de Enviar Respuestas para Usuario */}
                  {currentMode === 'answer' && (
                    <div style={{ marginTop: 'auto', paddingTop: '1rem' }}>
                      <button
                        type="submit"
                        disabled={submitting}
                        style={{
                          width: '100%',
                          padding: '0.8rem',
                          borderRadius: '8px',
                          border: 'none',
                          backgroundColor: '#16a34a',
                          color: 'white',
                          fontWeight: 700,
                          fontSize: '0.9rem',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '8px',
                          cursor: submitting ? 'not-allowed' : 'pointer',
                          boxShadow: '0 2px 4px rgba(22, 163, 74, 0.25)',
                          opacity: submitting ? 0.7 : 1
                        }}
                      >
                        <CheckCircle2 size={18} />
                        {submitting ? 'Enviando Respuestas...' : 'Enviar Aclaraciones al Desarrollador'}
                      </button>
                      <span style={{ fontSize: '0.7rem', color: '#64748b', display: 'block', textAlign: 'center', marginTop: '4px' }}>
                        El estado del ticket pasará automáticamente a <strong>Abierto</strong>.
                      </span>
                    </div>
                  )}

                  {/* Info footer para modo vista */}
                  {currentMode === 'view' && (
                    <div
                      style={{
                        marginTop: 'auto',
                        padding: '0.75rem',
                        backgroundColor: '#f1f5f9',
                        borderRadius: '8px',
                        fontSize: '0.75rem',
                        color: '#64748b',
                        textAlign: 'center'
                      }}
                    >
                      {activeClarification.status === 'answered' ? (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', justifyContent: 'center' }}>
                          <CheckCircle2 size={13} color="#16a34a" />
                          Respondido por <strong>{activeClarification.answeredBy || 'Usuario'}</strong> el{' '}
                          {activeClarification.answeredAt ? new Date(activeClarification.answeredAt).toLocaleString() : ''}
                        </span>
                      ) : (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', justifyContent: 'center' }}>
                          <Clock size={13} color="#64748b" />
                          En espera de que el usuario envíe sus respuestas.
                        </span>
                      )}
                    </div>
                  )}
                </form>
              </div>
            </div>
          )}

          {/* CASO: No hay solicitud activa y no es Dev */}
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
