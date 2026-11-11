import React, { useState, useEffect, useRef } from 'react';
import {
  Questionnaire,
  QuestionnaireQuestion,
  QuestionAnswer,
  QuestionnaireAttachment
} from '../../types/questionnaire';
import { questionnaireService } from '../../services/questionnaireService';
import { useVoiceDictation } from '../../hooks/useVoiceDictation';
import {
  Sparkles,
  CheckCircle2,
  Check,
  Mic,
  MicOff,
  Paperclip,
  Image as ImageIcon,
  Send,
  Loader2,
  X,
  FileText,
  HelpCircle,
  ExternalLink,
  ChevronRight,
  ChevronLeft
} from 'lucide-react';

interface ClientQuestionnaireViewProps {
  token: string;
}

export const ClientQuestionnaireView: React.FC<ClientQuestionnaireViewProps> = ({ token }) => {
  const [questionnaire, setQuestionnaire] = useState<Questionnaire | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [activeQuestionId, setActiveQuestionId] = useState<string | number | null>(null);
  const [uploadingQId, setUploadingQId] = useState<string | number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [showThankYou, setShowThankYou] = useState(false);

  // Cargar y suscribir en tiempo real
  useEffect(() => {
    setLoading(true);
    const unsub = questionnaireService.subscribeByToken(token, (data) => {
      setLoading(false);
      if (!data) {
        setError('No se ha encontrado este cuestionario o el enlace ya no es válido.');
      } else {
        setQuestionnaire(data);
        if (data.status === 'completed') {
          setShowThankYou(true);
        }
      }
    });

    return () => unsub();
  }, [token]);

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#f8fafc', flexDirection: 'column', gap: '1rem' }}>
        <Loader2 size={36} className="animate-spin" color="#2563eb" />
        <p style={{ color: '#64748b', fontSize: '0.95rem' }}>Cargando cuestionario de definición...</p>
      </div>
    );
  }

  if (error || !questionnaire) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#f8fafc', padding: '1.5rem' }}>
        <div style={{ maxWidth: '480px', backgroundColor: '#ffffff', borderRadius: '16px', padding: '2rem', textAlign: 'center', border: '1px solid #e2e8f0', boxShadow: '0 4px 12px rgba(0,0,0,0.05)' }}>
          <HelpCircle size={48} color="#ef4444" style={{ margin: '0 auto 1rem' }} />
          <h2 style={{ fontSize: '1.3rem', fontWeight: 700, color: '#0f172a', marginBottom: '0.5rem' }}>Enlace no encontrado</h2>
          <p style={{ color: '#64748b', fontSize: '0.9rem', lineHeight: 1.5 }}>{error || 'El cuestionario solicitado no existe o fue eliminado.'}</p>
        </div>
      </div>
    );
  }

  // Agrupaciones y conteos
  const categories = Array.from(new Set(questionnaire.questions.map((q) => q.category)));
  const totalQuestions = questionnaire.questions.length;
  const answeredCount = questionnaire.questions.filter((q) => {
    const ans = questionnaire.answers?.[String(q.id)];
    if (!ans) return false;
    return ans.selectedOptionIndex !== undefined && ans.selectedOptionIndex !== null || !!ans.customText;
  }).length;
  const progressPercent = Math.round((answeredCount / (totalQuestions || 1)) * 100);

  const filteredQuestions = selectedCategory === 'all'
    ? questionnaire.questions
    : questionnaire.questions.filter((q) => q.category === selectedCategory);

  const handleFinish = async () => {
    if (!questionnaire) return;
    setSubmitting(true);
    try {
      await questionnaireService.markAsCompleted(questionnaire.id);
      setShowThankYou(true);
    } catch (e) {
      console.error(e);
      alert('Hubo un problema al finalizar. Tus respuestas ya quedaron guardadas automáticamente.');
    } finally {
      setSubmitting(false);
    }
  };

  if (showThankYou) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#f8fafc', padding: '1.5rem' }}>
        <div style={{ maxWidth: '520px', backgroundColor: '#ffffff', borderRadius: '20px', padding: '2.5rem', textAlign: 'center', border: '1px solid #e2e8f0', boxShadow: '0 10px 25px rgba(0,0,0,0.06)' }}>
          <div style={{ width: 64, height: 64, borderRadius: '50%', backgroundColor: '#ecfdf5', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.5rem', border: '2px solid #a7f3d0' }}>
            <CheckCircle2 size={36} color="#059669" />
          </div>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 800, color: '#0f172a', marginBottom: '0.75rem' }}>¡Muchas gracias!</h2>
          <p style={{ color: '#475569', fontSize: '0.95rem', lineHeight: 1.6, marginBottom: '1.5rem' }}>
            Hemos recibido todas tus respuestas y especificaciones para <strong>{questionnaire.title}</strong> ({questionnaire.company}). Nuestro equipo de desarrollo ya tiene todo para avanzar con precisión.
          </p>
          <div style={{ padding: '1rem', backgroundColor: '#f8fafc', borderRadius: '12px', border: '1px solid #e2e8f0', fontSize: '0.85rem', color: '#64748b' }}>
            Puedes guardar este enlace por si deseas volver a consultar las respuestas en el futuro.
          </div>
          <button
            type="button"
            onClick={() => setShowThankYou(false)}
            style={{ marginTop: '1.5rem', background: 'none', border: 'none', color: '#2563eb', fontWeight: 600, cursor: 'pointer', fontSize: '0.9rem' }}
          >
            ← Volver a ver mis respuestas
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#f8fafc', color: '#0f172a', display: 'flex', flexDirection: 'column', fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }}>
      {/* Top Header Barra */}
      <header style={{ height: '74px', padding: '0 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid #e2e8f0', backgroundColor: '#ffffff', position: 'sticky', top: 0, zIndex: 40, boxShadow: '0 1px 3px rgba(0,0,0,0.02)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div style={{ width: '38px', height: '38px', backgroundColor: '#2563eb', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 800, fontSize: '1.1rem', boxShadow: '0 2px 6px rgba(37,99,235,0.25)' }}>
            ✦
          </div>
          <div>
            <div style={{ fontSize: '1.1rem', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span>{questionnaire.company}</span>
              <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#64748b', backgroundColor: '#f1f5f9', padding: '2px 8px', borderRadius: '6px' }}>Definición</span>
            </div>
            <div style={{ fontSize: '0.78rem', color: '#64748b' }}>{questionnaire.title}</div>
          </div>
        </div>

        {/* Barra de progreso */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '4px' }}>
            <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#0f172a' }}>
              {answeredCount} de {totalQuestions} respondidas ({progressPercent}%)
            </span>
            <div style={{ width: '180px', height: '8px', backgroundColor: '#e2e8f0', borderRadius: '999px', overflow: 'hidden' }}>
              <div
                style={{
                  width: `${progressPercent}%`,
                  height: '100%',
                  backgroundColor: progressPercent === 100 ? '#10b981' : '#2563eb',
                  transition: 'width 0.4s ease'
                }}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={handleFinish}
            disabled={submitting}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              backgroundColor: '#2563eb',
              color: '#ffffff',
              border: 'none',
              padding: '8px 16px',
              borderRadius: '10px',
              fontWeight: 600,
              fontSize: '0.85rem',
              cursor: 'pointer',
              transition: 'all 0.2s',
              opacity: submitting ? 0.7 : 1
            }}
          >
            {submitting ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
            Finalizar y Enviar
          </button>
        </div>
      </header>

      {/* Contenedor Principal */}
      <div style={{ maxWidth: '1000px', width: '100%', margin: '0 auto', padding: '24px 20px 80px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
        
        {/* Banner Explicativo */}
        <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '16px', padding: '20px', boxShadow: '0 2px 8px rgba(0,0,0,0.02)' }}>
          <h1 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0f172a', marginBottom: '6px' }}>
            Preguntas y Especificaciones del Proyecto
          </h1>
          <p style={{ fontSize: '0.88rem', color: '#64748b', lineHeight: 1.5, margin: 0 }}>
            Para avanzar con el desarrollo necesitamos aclarar estos puntos clave. Puedes responder a tu ritmo (se guarda automáticamente cada vez que eliges o escribes). Además, puedes <strong>dictar por voz</strong>, <strong>pegar capturas (Ctrl+V)</strong> o adjuntar archivos.
          </p>
        </div>

        {/* Filtro por Categorías */}
        <div style={{ display: 'flex', gap: '8px', overflowX: 'auto', paddingBottom: '4px' }}>
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            style={{
              padding: '6px 14px',
              borderRadius: '999px',
              fontSize: '0.82rem',
              fontWeight: 600,
              border: '1px solid',
              borderColor: selectedCategory === 'all' ? '#2563eb' : '#e2e8f0',
              backgroundColor: selectedCategory === 'all' ? '#eff6ff' : '#ffffff',
              color: selectedCategory === 'all' ? '#2563eb' : '#64748b',
              cursor: 'pointer',
              whiteSpace: 'nowrap'
            }}
          >
            Todas ({totalQuestions})
          </button>
          {categories.map((cat) => {
            const countInCat = questionnaire.questions.filter((q) => q.category === cat).length;
            const isCatActive = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                style={{
                  padding: '6px 14px',
                  borderRadius: '999px',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  border: '1px solid',
                  borderColor: isCatActive ? '#2563eb' : '#e2e8f0',
                  backgroundColor: isCatActive ? '#eff6ff' : '#ffffff',
                  color: isCatActive ? '#2563eb' : '#64748b',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap'
                }}
              >
                {cat} ({countInCat})
              </button>
            );
          })}
        </div>

        {/* Lista de Preguntas */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {filteredQuestions.map((q, idx) => {
            const qKey = String(q.id);
            const answer = questionnaire.answers?.[qKey] || {};
            const isAnswered = answer.selectedOptionIndex !== undefined && answer.selectedOptionIndex !== null || !!answer.customText;

            return (
              <QuestionCard
                key={q.id}
                index={idx + 1}
                question={q}
                answer={answer}
                questionnaireId={questionnaire.id}
                questionnaireToken={questionnaire.token}
                isAnswered={isAnswered}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
};

// Componente Individual para cada Pregunta
interface QuestionCardProps {
  index: number;
  question: QuestionnaireQuestion;
  answer: QuestionAnswer;
  questionnaireId: string;
  questionnaireToken: string;
  isAnswered: boolean;
}

const QuestionCard: React.FC<QuestionCardProps> = ({
  index,
  question,
  answer,
  questionnaireId,
  questionnaireToken,
  isAnswered
}) => {
  const [clarification, setClarification] = useState(answer.clarification || '');
  const [customText, setCustomText] = useState(answer.customText || '');
  const [attachments, setAttachments] = useState<QuestionnaireAttachment[]>(answer.attachments || []);
  const [isUploading, setIsUploading] = useState(false);
  const [isDictatingTarget, setIsDictatingTarget] = useState<'clarification' | 'custom' | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  // Sincronizar estado local si cambia Firestore externamente
  useEffect(() => {
    setClarification(answer.clarification || '');
    setCustomText(answer.customText || '');
    setAttachments(answer.attachments || []);
  }, [answer.clarification, answer.customText, answer.attachments]);

  // Dictado por voz
  const { isListening, isSupported, startDictation, stopDictation } = useVoiceDictation({
    lang: 'es-ES',
    onTranscriptUpdate: (text) => {
      if (isDictatingTarget === 'clarification') {
        const newVal = clarification ? `${clarification} ${text}` : text;
        setClarification(newVal);
        saveAnswerDebounced({ clarification: newVal });
      } else if (isDictatingTarget === 'custom') {
        const newVal = customText ? `${customText} ${text}` : text;
        setCustomText(newVal);
        saveAnswerDebounced({ customText: newVal });
      }
    }
  });

  const toggleVoice = (target: 'clarification' | 'custom') => {
    if (isListening) {
      stopDictation();
      setIsDictatingTarget(null);
    } else {
      setIsDictatingTarget(target);
      startDictation(target === 'clarification' ? clarification : customText);
    }
  };

  // Guardar respuesta con debounce
  const saveTimeoutRef = useRef<any>(null);
  const saveAnswerDebounced = (partial: Partial<QuestionAnswer>) => {
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    saveTimeoutRef.current = setTimeout(async () => {
      try {
        await questionnaireService.saveAnswer(questionnaireId, question.id, {
          selectedOptionIndex: answer.selectedOptionIndex,
          customText: partial.customText !== undefined ? partial.customText : customText,
          clarification: partial.clarification !== undefined ? partial.clarification : clarification,
          attachments: partial.attachments !== undefined ? partial.attachments : attachments,
          ...partial
        });
      } catch (err) {
        console.error('Error auto-guardando respuesta:', err);
      }
    }, 400);
  };

  const handleSelectOption = async (optionIndex: number | 'custom') => {
    const isDeselecting = answer.selectedOptionIndex === optionIndex;
    const newIndex = isDeselecting ? null : optionIndex;
    try {
      await questionnaireService.saveAnswer(questionnaireId, question.id, {
        selectedOptionIndex: newIndex,
        customText,
        clarification,
        attachments
      });
    } catch (err) {
      console.error('Error seleccionando opción:', err);
    }
  };

  // Subida de archivos
  const handleFileUpload = async (file: File | Blob, originalName?: string) => {
    setIsUploading(true);
    try {
      const att = await questionnaireService.uploadAttachment(questionnaireToken, question.id, file, originalName);
      const newAtts = [...attachments, att];
      setAttachments(newAtts);
      await questionnaireService.saveAnswer(questionnaireId, question.id, {
        selectedOptionIndex: answer.selectedOptionIndex,
        customText,
        clarification,
        attachments: newAtts
      });
    } catch (err) {
      console.error('Error subiendo archivo:', err);
      alert('Error al subir el archivo');
    } finally {
      setIsUploading(false);
    }
  };

  // Eliminar adjunto
  const handleRemoveAttachment = async (attId: string) => {
    const newAtts = attachments.filter((a) => a.id !== attId);
    setAttachments(newAtts);
    await questionnaireService.saveAnswer(questionnaireId, question.id, {
      selectedOptionIndex: answer.selectedOptionIndex,
      customText,
      clarification,
      attachments: newAtts
    });
  };

  // Pegar capturas (Ctrl+V) cuando el foco esté dentro de esta tarjeta
  const handlePaste = (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;

    for (let i = 0; i < items.length; i++) {
      if (items[i].type.indexOf('image') !== -1) {
        const file = items[i].getAsFile();
        if (file) {
          e.preventDefault();
          handleFileUpload(file, `screenshot_${Date.now()}.png`);
          break;
        }
      }
    }
  };

  return (
    <div
      ref={cardRef}
      onPaste={handlePaste}
      tabIndex={0}
      style={{
        backgroundColor: '#ffffff',
        borderRadius: '16px',
        border: '1px solid',
        borderColor: isAnswered ? '#bfdbfe' : '#e2e8f0',
        padding: '24px',
        boxShadow: isAnswered ? '0 4px 14px rgba(37,99,235,0.04)' : '0 2px 6px rgba(0,0,0,0.02)',
        position: 'relative',
        outline: 'none',
        transition: 'border-color 0.2s, box-shadow 0.2s'
      }}
    >
      {/* Cabecera de la Pregunta */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px', marginBottom: '16px' }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: '10px' }}>
          <span style={{ fontSize: '0.8rem', fontWeight: 800, color: '#2563eb', backgroundColor: '#eff6ff', padding: '2px 8px', borderRadius: '6px' }}>
            {question.category}
          </span>
          <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#0f172a', margin: 0 }}>
            {index}. {question.question}
          </h3>
        </div>

        {isAnswered ? (
          <span style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.75rem', fontWeight: 700, color: '#059669', backgroundColor: '#ecfdf5', padding: '3px 8px', borderRadius: '999px', flexShrink: 0 }}>
            <Check size={14} /> Respondida
          </span>
        ) : (
          <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#94a3b8', backgroundColor: '#f8fafc', padding: '3px 8px', borderRadius: '999px', flexShrink: 0 }}>
            Pendiente
          </span>
        )}
      </div>

      {/* Opciones Predefinidas */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '12px', marginBottom: '16px' }}>
        {question.options.map((opt, optIdx) => {
          const isSelected = answer.selectedOptionIndex === optIdx;

          return (
            <div
              key={optIdx}
              onClick={() => handleSelectOption(optIdx)}
              style={{
                borderRadius: '12px',
                border: '1.5px solid',
                borderColor: isSelected ? '#2563eb' : '#e2e8f0',
                backgroundColor: isSelected ? '#eff6ff' : '#ffffff',
                padding: '16px',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
                position: 'relative',
                transition: 'all 0.15s ease'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '8px' }}>
                <span style={{ fontSize: '0.92rem', fontWeight: 700, color: isSelected ? '#1d4ed8' : '#1e293b' }}>
                  {opt.title}
                </span>
                <div
                  style={{
                    width: 20,
                    height: 20,
                    borderRadius: '50%',
                    border: '1.5px solid',
                    borderColor: isSelected ? '#2563eb' : '#cbd5e1',
                    backgroundColor: isSelected ? '#2563eb' : '#ffffff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0
                  }}
                >
                  {isSelected && <Check size={12} color="#ffffff" strokeWidth={3} />}
                </div>
              </div>

              {opt.description && (
                <p style={{ fontSize: '0.8rem', color: '#64748b', margin: 0, lineHeight: 1.45 }}>
                  {opt.description}
                </p>
              )}

              {opt.recommended && (
                <div style={{ alignSelf: 'flex-start', marginTop: '4px' }}>
                  <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#059669', backgroundColor: '#ecfdf5', border: '1px solid #a7f3d0', padding: '2px 6px', borderRadius: '4px' }}>
                    ★ Recomendado
                  </span>
                </div>
              )}
            </div>
          );
        })}

        {/* Opción abierta / personalizada si está permitida */}
        {question.allowCustom !== false && (
          <div
            onClick={() => {
              if (answer.selectedOptionIndex !== 'custom') handleSelectOption('custom');
            }}
            style={{
              borderRadius: '12px',
              border: '1.5px solid',
              borderColor: answer.selectedOptionIndex === 'custom' ? '#2563eb' : '#e2e8f0',
              backgroundColor: answer.selectedOptionIndex === 'custom' ? '#eff6ff' : '#ffffff',
              padding: '16px',
              cursor: 'pointer',
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
              position: 'relative'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: '0.92rem', fontWeight: 700, color: answer.selectedOptionIndex === 'custom' ? '#1d4ed8' : '#1e293b' }}>
                Otra opción diferente / A medida
              </span>
              <div
                style={{
                  width: 20,
                  height: 20,
                  borderRadius: '50%',
                  border: '1.5px solid',
                  borderColor: answer.selectedOptionIndex === 'custom' ? '#2563eb' : '#cbd5e1',
                  backgroundColor: answer.selectedOptionIndex === 'custom' ? '#2563eb' : '#ffffff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}
              >
                {answer.selectedOptionIndex === 'custom' && <Check size={12} color="#ffffff" strokeWidth={3} />}
              </div>
            </div>

            {answer.selectedOptionIndex === 'custom' && (
              <div style={{ marginTop: '4px', display: 'flex', flexDirection: 'column', gap: '6px' }} onClick={(e) => e.stopPropagation()}>
                <div style={{ position: 'relative' }}>
                  <textarea
                    rows={2}
                    placeholder="Describe aquí cómo te gustaría resolver este punto..."
                    value={customText}
                    onChange={(e) => {
                      setCustomText(e.target.value);
                      saveAnswerDebounced({ customText: e.target.value, selectedOptionIndex: 'custom' });
                    }}
                    style={{
                      width: '100%',
                      padding: '8px 36px 8px 10px',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      fontSize: '0.85rem',
                      fontFamily: 'inherit',
                      boxSizing: 'border-box'
                    }}
                  />
                  {isSupported && (
                    <button
                      type="button"
                      onClick={() => toggleVoice('custom')}
                      title="Dictar por voz"
                      style={{
                        position: 'absolute',
                        right: 8,
                        top: 8,
                        background: isListening && isDictatingTarget === 'custom' ? '#ef4444' : 'none',
                        color: isListening && isDictatingTarget === 'custom' ? '#fff' : '#64748b',
                        border: 'none',
                        borderRadius: '6px',
                        padding: '4px',
                        cursor: 'pointer'
                      }}
                    >
                      {isListening && isDictatingTarget === 'custom' ? <MicOff size={16} /> : <Mic size={16} />}
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Zona Inferior: Aclaraciones, Notas y Archivos / Capturas */}
      <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <label style={{ fontSize: '0.8rem', fontWeight: 600, color: '#475569' }}>
            Aclaraciones o notas adicionales sobre esta pregunta (opcional):
          </label>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {isSupported && (
              <button
                type="button"
                onClick={() => toggleVoice('clarification')}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  background: isListening && isDictatingTarget === 'clarification' ? '#ef4444' : '#f1f5f9',
                  color: isListening && isDictatingTarget === 'clarification' ? '#ffffff' : '#334155',
                  border: '1px solid #e2e8f0',
                  padding: '3px 8px',
                  borderRadius: '6px',
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                <Mic size={13} />
                {isListening && isDictatingTarget === 'clarification' ? 'Escuchando...' : 'Dictar voz'}
              </button>
            )}

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
                background: '#f1f5f9',
                color: '#334155',
                border: '1px solid #e2e8f0',
                padding: '3px 8px',
                borderRadius: '6px',
                fontSize: '0.75rem',
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              {isUploading ? <Loader2 size={13} className="animate-spin" /> : <Paperclip size={13} />}
              Adjuntar archivo
            </button>
            <input
              ref={fileInputRef}
              type="file"
              style={{ display: 'none' }}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleFileUpload(f, f.name);
                e.target.value = '';
              }}
            />
          </div>
        </div>

        <textarea
          rows={2}
          placeholder="Escribe algún matiz o condición especial aquí (o pega una captura con Ctrl+V)..."
          value={clarification}
          onChange={(e) => {
            setClarification(e.target.value);
            saveAnswerDebounced({ clarification: e.target.value });
          }}
          style={{
            width: '100%',
            padding: '8px 12px',
            borderRadius: '8px',
            border: '1px solid #e2e8f0',
            fontSize: '0.82rem',
            color: '#1e293b',
            fontFamily: 'inherit',
            boxSizing: 'border-box'
          }}
        />

        {/* Lista de archivos / capturas adjuntos */}
        {attachments.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '4px' }}>
            {attachments.map((att) => (
              <div
                key={att.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  backgroundColor: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: '6px',
                  padding: '4px 8px',
                  fontSize: '0.78rem'
                }}
              >
                {att.type?.includes('image') ? <ImageIcon size={14} color="#2563eb" /> : <FileText size={14} color="#64748b" />}
                <a
                  href={att.url}
                  target="_blank"
                  rel="noreferrer"
                  style={{ color: '#2563eb', textDecoration: 'none', maxWidth: '160px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                >
                  {att.name}
                </a>
                <button
                  type="button"
                  onClick={() => handleRemoveAttachment(att.id)}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, color: '#94a3b8' }}
                >
                  <X size={13} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
