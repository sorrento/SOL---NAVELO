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
  ChevronLeft,
  ChevronDown,
  Info,
  Circle,
  FolderCheck,
  Keyboard
} from 'lucide-react';

interface ClientQuestionnaireViewProps {
  token: string;
}

export const ClientQuestionnaireView: React.FC<ClientQuestionnaireViewProps> = ({ token }) => {
  const [questionnaire, setQuestionnaire] = useState<Questionnaire | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [activeQuestionIndex, setActiveQuestionIndex] = useState<number>(0);
  const [activeQuestionId, setActiveQuestionId] = useState<string | number | null>(null);
  const [uploadingQId, setUploadingQId] = useState<string | number | null>(null);
  const [globalSyncStatus, setGlobalSyncStatus] = useState<'saved' | 'saving'>('saved');
  const [submitting, setSubmitting] = useState(false);
  const [showThankYou, setShowThankYou] = useState(false);
  const [isBannerCollapsed, setIsBannerCollapsed] = useState(false);
  const [showKeyboardHelp, setShowKeyboardHelp] = useState(false);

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
        // Seleccionar automáticamente la primera categoría si aún no hay seleccionada
        if (data.questions && data.questions.length > 0) {
          setSelectedCategory((prev) => {
            if (prev) return prev;
            return data.questions[0].category || 'General';
          });
        }
      }
    });

    return () => unsub();
  }, [token]);

  // Agrupaciones y conteos
  const categories = Array.from(new Set(questionnaire?.questions.map((q) => q.category) || []));
  const totalQuestions = questionnaire?.questions.length || 0;
  const answeredCount = questionnaire?.questions.filter((q) => {
    const ans = questionnaire.answers?.[String(q.id)];
    if (!ans) return false;
    return ans.selectedOptionIndex !== undefined && ans.selectedOptionIndex !== null || !!ans.customText;
  }).length || 0;
  const progressPercent = Math.round((answeredCount / (totalQuestions || 1)) * 100);

  const filteredQuestions = questionnaire?.questions.filter((q) => q.category === selectedCategory) || [];
  const currentCategoryIndex = categories.indexOf(selectedCategory);
  const prevCategory = currentCategoryIndex > 0 ? categories[currentCategoryIndex - 1] : null;
  const nextCategory = currentCategoryIndex < categories.length - 1 ? categories[currentCategoryIndex + 1] : null;

  // Navegación por teclado global (Alt+Left/Right para secciones, Alt+Up/Down para preguntas)
  useEffect(() => {
    if (!questionnaire) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      // Si el foco está en un input o textarea activo, no interceptamos flechas salvo que use combinación con Alt
      const isInputFocused = ['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName);

      if (e.altKey && e.key === 'ArrowRight') {
        e.preventDefault();
        if (nextCategory) {
          setSelectedCategory(nextCategory);
          setActiveQuestionIndex(0);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      } else if (e.altKey && e.key === 'ArrowLeft') {
        e.preventDefault();
        if (prevCategory) {
          setSelectedCategory(prevCategory);
          setActiveQuestionIndex(0);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      } else if (!isInputFocused) {
        if (e.key === '?') {
          e.preventDefault();
          setShowKeyboardHelp((prev) => !prev);
        } else if (e.key === 'ArrowDown' || e.key === 'j') {
          e.preventDefault();
          setActiveQuestionIndex((prev) => {
            const nextIdx = Math.min(prev + 1, filteredQuestions.length - 1);
            const el = document.getElementById(`q-card-${filteredQuestions[nextIdx]?.id}`);
            el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            el?.focus();
            return nextIdx;
          });
        } else if (e.key === 'ArrowUp' || e.key === 'k') {
          e.preventDefault();
          setActiveQuestionIndex((prev) => {
            const prevIdx = Math.max(prev - 1, 0);
            const el = document.getElementById(`q-card-${filteredQuestions[prevIdx]?.id}`);
            el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            el?.focus();
            return prevIdx;
          });
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [questionnaire, categories, currentCategoryIndex, nextCategory, prevCategory, filteredQuestions]);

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
      <header style={{ height: '64px', padding: '0 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid #e2e8f0', backgroundColor: '#ffffff', position: 'sticky', top: 0, zIndex: 40, boxShadow: '0 1px 3px rgba(0,0,0,0.02)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ width: '34px', height: '34px', backgroundColor: '#2563eb', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 800, fontSize: '1rem', boxShadow: '0 2px 6px rgba(37,99,235,0.2)' }}>
            ✦
          </div>
          <div>
            <div style={{ fontSize: '1rem', fontWeight: 800, color: '#0f172a', lineHeight: 1.2 }}>
              {questionnaire.company}
            </div>
            <div style={{ fontSize: '0.74rem', color: '#64748b' }}>{questionnaire.title}</div>
          </div>
        </div>

        {/* Indicador de estado y progreso */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          {/* Botón Atajos de Teclado */}
          <button
            type="button"
            onClick={() => setShowKeyboardHelp(true)}
            title="Ver atajos de teclado (?)"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '6px 12px',
              borderRadius: '8px',
              border: '1px solid #e2e8f0',
              backgroundColor: '#f8fafc',
              color: '#475569',
              fontSize: '0.76rem',
              fontWeight: 600,
              cursor: 'pointer',
              transition: 'all 0.15s'
            }}
          >
            <Keyboard size={14} color="#64748b" />
            <span>Atajos de teclado</span>
            <kbd style={{ padding: '1px 5px', backgroundColor: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '4px', fontSize: '0.68rem', fontWeight: 700 }}>?</kbd>
          </button>

          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '4px' }}>
            <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#0f172a' }}>
              {answeredCount} de {totalQuestions} respondidas ({progressPercent}%)
            </span>
            <div style={{ width: '150px', height: '6px', backgroundColor: '#e2e8f0', borderRadius: '999px', overflow: 'hidden' }}>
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
        </div>
      </header>

      {/* Layout Principal: Sidebar Izquierda + Contenido Central (Aprovechando el ancho completo) */}
      <div style={{ width: '100%', padding: '20px 24px 80px', display: 'flex', gap: '24px', alignItems: 'flex-start', boxSizing: 'border-box' }}>
        
        {/* Sidebar Lateral de Secciones - Compacta verticalmente sin barras de progreso */}
        <aside
          style={{
            width: '280px',
            flexShrink: 0,
            backgroundColor: '#ffffff',
            borderRadius: '14px',
            border: '1px solid #e2e8f0',
            boxShadow: '0 2px 8px rgba(0,0,0,0.02)',
            padding: '12px 10px',
            position: 'sticky',
            top: '88px',
            display: 'flex',
            flexDirection: 'column',
            gap: '3px',
            maxHeight: 'calc(100vh - 110px)',
            overflowY: 'auto'
          }}
        >
          {categories.map((cat, idx) => {
            const catQuestions = questionnaire.questions.filter((q) => q.category === cat);
            const catTotal = catQuestions.length;
            const catAnswered = catQuestions.filter((q) => {
              const ans = questionnaire.answers?.[String(q.id)];
              if (!ans) return false;
              return (ans.selectedOptionIndex !== undefined && ans.selectedOptionIndex !== null) || !!ans.customText;
            }).length;
            const isCatComplete = catAnswered === catTotal && catTotal > 0;
            const isSelected = selectedCategory === cat;

            return (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setSelectedCategory(cat);
                  setActiveQuestionIndex(0);
                }}
                style={{
                  width: '100%',
                  textAlign: 'left',
                  padding: '7px 10px',
                  borderRadius: '8px',
                  border: '1px solid',
                  borderColor: isSelected ? '#2563eb' : 'transparent',
                  backgroundColor: isSelected ? '#eff6ff' : isCatComplete ? '#f0fdf4' : 'transparent',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '8px',
                  transition: 'all 0.12s ease'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '7px', minWidth: 0, flex: 1 }}>
                  <div
                    style={{
                      width: 18,
                      height: 18,
                      borderRadius: '50%',
                      backgroundColor: isCatComplete ? '#10b981' : isSelected ? '#2563eb' : '#e2e8f0',
                      color: isCatComplete || isSelected ? '#ffffff' : '#64748b',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '0.68rem',
                      fontWeight: 800,
                      flexShrink: 0
                    }}
                  >
                    {isCatComplete ? <Check size={11} strokeWidth={3} /> : idx + 1}
                  </div>
                  <span
                    style={{
                      fontSize: '0.82rem',
                      fontWeight: isSelected ? 800 : 600,
                      color: isSelected ? '#1d4ed8' : isCatComplete ? '#166534' : '#334155',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis'
                    }}
                  >
                    {cat}
                  </span>
                </div>

                <span
                  style={{
                    fontSize: '0.7rem',
                    fontWeight: 700,
                    color: isCatComplete ? '#15803d' : isSelected ? '#2563eb' : '#94a3b8',
                    flexShrink: 0
                  }}
                >
                  {catAnswered}/{catTotal}
                </span>
              </button>
            );
          })}
        </aside>

        {/* Zona Central de Preguntas */}
        <main style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '16px' }}>
          
          {/* Cabecera de la Sección Activa (Limpia y Minimalista) */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '4px 0 8px 0' }}>
            <h1 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
              {selectedCategory || 'Preguntas y Especificaciones'}
            </h1>
            <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#64748b' }}>
              {filteredQuestions.length} {filteredQuestions.length === 1 ? 'pregunta' : 'preguntas'}
            </span>
          </div>

          {/* Lista de Preguntas de la Categoría */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {filteredQuestions.map((q, idx) => {
              const qKey = String(q.id);
              const answer = questionnaire.answers?.[qKey] || {};
              const isAnswered = (answer.selectedOptionIndex !== undefined && answer.selectedOptionIndex !== null) || !!answer.customText;

              return (
                <QuestionCard
                  key={q.id}
                  index={idx + 1}
                  question={q}
                  answer={answer}
                  questionnaireId={questionnaire.id}
                  questionnaireToken={questionnaire.token}
                  isAnswered={isAnswered}
                  isActive={activeQuestionIndex === idx}
                  onFocusCard={() => setActiveQuestionIndex(idx)}
                  onSyncStateChange={setGlobalSyncStatus}
                />
              );
            })}
          </div>

          {/* Navegación al final de la sección hacia la siguiente */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: '10px' }}>
            {prevCategory ? (
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory(prevCategory);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  backgroundColor: '#ffffff',
                  color: '#475569',
                  border: '1px solid #e2e8f0',
                  padding: '10px 16px',
                  borderRadius: '10px',
                  fontWeight: 700,
                  fontSize: '0.85rem',
                  cursor: 'pointer'
                }}
              >
                <ChevronLeft size={16} />
                <span>Anterior: {prevCategory}</span>
              </button>
            ) : <div />}

            {nextCategory ? (
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory(nextCategory);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  backgroundColor: '#2563eb',
                  color: '#ffffff',
                  border: 'none',
                  padding: '10px 20px',
                  borderRadius: '10px',
                  fontWeight: 700,
                  fontSize: '0.88rem',
                  cursor: 'pointer',
                  boxShadow: '0 2px 6px rgba(37,99,235,0.25)'
                }}
              >
                <span>Siguiente: {nextCategory}</span>
                <ChevronRight size={16} />
              </button>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#059669', fontWeight: 700, fontSize: '0.88rem', backgroundColor: '#ecfdf5', padding: '8px 16px', borderRadius: '10px' }}>
                <CheckCircle2 size={16} />
                <span>¡Has llegado al final de todas las secciones!</span>
              </div>
            )}
          </div>
        </main>
      </div>

      {/* Modal Ayuda Atajos de Teclado */}
      {showKeyboardHelp && (
        <div
          onClick={() => setShowKeyboardHelp(false)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.5)',
            backdropFilter: 'blur(3px)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.5rem'
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '16px',
              maxWidth: '480px',
              width: '100%',
              padding: '24px',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)',
              display: 'flex',
              flexDirection: 'column',
              gap: '16px'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid #f1f5f9', paddingBottom: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Keyboard size={20} color="#2563eb" />
                <h3 style={{ fontSize: '1.1rem', fontWeight: 800, margin: 0, color: '#0f172a' }}>
                  Atajos de Teclado
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowKeyboardHelp(false)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8', padding: '4px' }}
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '0.86rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 0', borderBottom: '1px dashed #f1f5f9' }}>
                <span style={{ color: '#475569' }}>Moverse entre preguntas</span>
                <div style={{ display: 'flex', gap: '4px' }}>
                  <kbd style={{ padding: '2px 7px', backgroundColor: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 700 }}>↓</kbd>
                  <kbd style={{ padding: '2px 7px', backgroundColor: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 700 }}>↑</kbd>
                  <span style={{ color: '#94a3b8', fontSize: '0.75rem', margin: '0 2px' }}>o</span>
                  <kbd style={{ padding: '2px 7px', backgroundColor: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 700 }}>J</kbd>
                  <kbd style={{ padding: '2px 7px', backgroundColor: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 700 }}>K</kbd>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 0', borderBottom: '1px dashed #f1f5f9' }}>
                <span style={{ color: '#475569' }}>Seleccionar opción</span>
                <div style={{ display: 'flex', gap: '4px' }}>
                  <kbd style={{ padding: '2px 7px', backgroundColor: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 700 }}>1</kbd>
                  <kbd style={{ padding: '2px 7px', backgroundColor: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 700 }}>2</kbd>
                  <kbd style={{ padding: '2px 7px', backgroundColor: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 700 }}>3</kbd>
                  <span style={{ color: '#94a3b8', fontSize: '0.75rem', margin: '0 2px' }}>...</span>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 0', borderBottom: '1px dashed #f1f5f9' }}>
                <span style={{ color: '#475569' }}>Opción a medida / personalizada</span>
                <kbd style={{ padding: '2px 7px', backgroundColor: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 700 }}>C</kbd>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 0', borderBottom: '1px dashed #f1f5f9' }}>
                <span style={{ color: '#475569' }}>Cambiar de sección (Anterior / Siguiente)</span>
                <div style={{ display: 'flex', gap: '4px' }}>
                  <kbd style={{ padding: '2px 7px', backgroundColor: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 700 }}>Alt</kbd>
                  <span>+</span>
                  <kbd style={{ padding: '2px 7px', backgroundColor: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 700 }}>←</kbd>
                  <kbd style={{ padding: '2px 7px', backgroundColor: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 700 }}>→</kbd>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 0', borderBottom: '1px dashed #f1f5f9' }}>
                <span style={{ color: '#475569' }}>Pegar captura de pantalla</span>
                <div style={{ display: 'flex', gap: '4px' }}>
                  <kbd style={{ padding: '2px 7px', backgroundColor: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 700 }}>Ctrl</kbd>
                  <span>+</span>
                  <kbd style={{ padding: '2px 7px', backgroundColor: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 700 }}>V</kbd>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 0' }}>
                <span style={{ color: '#475569' }}>Abrir / Cerrar esta ayuda</span>
                <kbd style={{ padding: '2px 7px', backgroundColor: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 700 }}>?</kbd>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowKeyboardHelp(false)}
              style={{
                width: '100%',
                padding: '9px 0',
                backgroundColor: '#2563eb',
                color: '#ffffff',
                border: 'none',
                borderRadius: '8px',
                fontWeight: 700,
                fontSize: '0.85rem',
                cursor: 'pointer'
              }}
            >
              Entendido
            </button>
          </div>
        </div>
      )}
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
  isActive: boolean;
  onFocusCard: () => void;
  onSyncStateChange?: (status: 'saved' | 'saving') => void;
}

const QuestionCard: React.FC<QuestionCardProps> = ({
  index,
  question,
  answer,
  questionnaireId,
  questionnaireToken,
  isAnswered,
  isActive,
  onFocusCard,
  onSyncStateChange
}) => {
  const [clarification, setClarification] = useState(answer.clarification || '');
  const [customText, setCustomText] = useState(answer.customText || '');
  const [attachments, setAttachments] = useState<QuestionnaireAttachment[]>(answer.attachments || []);
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isDictatingTarget, setIsDictatingTarget] = useState<'clarification' | 'custom' | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const dragCounterRef = useRef<number>(0);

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

  // Guardar respuesta con debounce (esperar 1.5s de inactividad al escribir)
  const saveTimeoutRef = useRef<any>(null);
  const saveAnswerDebounced = (partial: Partial<QuestionAnswer>) => {
    setIsSaving(true);
    onSyncStateChange?.('saving');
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
      } finally {
        setIsSaving(false);
        onSyncStateChange?.('saved');
      }
    }, 1500);
  };

  const handleSelectOption = async (optionIndex: number | 'custom') => {
    const isDeselecting = answer.selectedOptionIndex === optionIndex;
    const newIndex = isDeselecting ? null : optionIndex;
    setIsSaving(true);
    onSyncStateChange?.('saving');
    try {
      await questionnaireService.saveAnswer(questionnaireId, question.id, {
        selectedOptionIndex: newIndex,
        customText,
        clarification,
        attachments
      });
    } catch (err) {
      console.error('Error seleccionando opción:', err);
    } finally {
      setIsSaving(false);
      onSyncStateChange?.('saved');
    }
  };

  // Subida de archivos
  const handleFileUpload = async (file: File | Blob, originalName?: string) => {
    setIsUploading(true);
    setIsSaving(true);
    onSyncStateChange?.('saving');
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
      setIsSaving(false);
      onSyncStateChange?.('saved');
    }
  };

  // Eliminar adjunto
  const handleRemoveAttachment = async (attId: string) => {
    const newAtts = attachments.filter((a) => a.id !== attId);
    setAttachments(newAtts);
    setIsSaving(true);
    onSyncStateChange?.('saving');
    try {
      await questionnaireService.saveAnswer(questionnaireId, question.id, {
        selectedOptionIndex: answer.selectedOptionIndex,
        customText,
        clarification,
        attachments: newAtts
      });
    } catch (err) {
      console.error('Error eliminando adjunto:', err);
    } finally {
      setIsSaving(false);
      onSyncStateChange?.('saved');
    }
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
          handleFileUpload(file, `captura_${Date.now()}.png`);
          break;
        }
      }
    }
  };

  // Drag & drop sobre la zona de notas / adjuntos (evitar parpadeo con contador de eventos)
  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current += 1;
    if (e.dataTransfer.items && e.dataTransfer.items.length > 0) {
      setIsDragging(true);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current -= 1;
    if (dragCounterRef.current <= 0) {
      dragCounterRef.current = 0;
      setIsDragging(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current = 0;
    setIsDragging(false);
    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      for (let i = 0; i < files.length; i++) {
        handleFileUpload(files[i], files[i].name);
      }
    }
  };

  // Selección por teclado cuando la tarjeta tiene el foco
  const handleKeyDown = (e: React.KeyboardEvent) => {
    const isInputFocused = ['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName);
    if (isInputFocused) return;

    // Números 1..9 para seleccionar opciones
    const num = parseInt(e.key, 10);
    if (!isNaN(num) && num >= 1 && num <= question.options.length) {
      e.preventDefault();
      handleSelectOption(num - 1);
    } else if (e.key === 'c' || e.key === 'C') {
      if (question.allowCustom !== false) {
        e.preventDefault();
        handleSelectOption('custom');
      }
    }
  };

  return (
    <div
      id={`q-card-${question.id}`}
      ref={cardRef}
      onPaste={handlePaste}
      onFocus={onFocusCard}
      onKeyDown={handleKeyDown}
      tabIndex={0}
      style={{
        backgroundColor: '#ffffff',
        borderRadius: '16px',
        border: '1.5px solid',
        borderColor: isActive ? '#3b82f6' : isAnswered ? '#bfdbfe' : '#e2e8f0',
        padding: '24px',
        boxShadow: isActive
          ? '0 6px 20px rgba(37,99,235,0.08), 0 0 0 1px #3b82f6'
          : isAnswered
          ? '0 4px 14px rgba(37,99,235,0.04)'
          : '0 2px 6px rgba(0,0,0,0.02)',
        position: 'relative',
        outline: 'none',
        transition: 'all 0.2s ease'
      }}
    >
      {/* Cabecera de la Pregunta */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px', marginBottom: '16px' }}>
        <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#0f172a', margin: 0, lineHeight: 1.45 }}>
          {index}. {question.question}
        </h3>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
          {isSaving && (
            <span style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.72rem', color: '#b45309', backgroundColor: '#fef3c7', padding: '3px 8px', borderRadius: '999px' }}>
              <Loader2 size={11} className="animate-spin" /> Guardando...
            </span>
          )}

          {isAnswered ? (
            <span style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.75rem', fontWeight: 700, color: '#059669', backgroundColor: '#ecfdf5', padding: '3px 8px', borderRadius: '999px' }}>
              <Check size={14} /> Respondida
            </span>
          ) : (
            <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#94a3b8', backgroundColor: '#f8fafc', padding: '3px 8px', borderRadius: '999px' }}>
              Pendiente
            </span>
          )}
        </div>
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
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span
                    style={{
                      width: 20,
                      height: 20,
                      borderRadius: '6px',
                      backgroundColor: isSelected ? '#2563eb' : '#f1f5f9',
                      color: isSelected ? '#ffffff' : '#64748b',
                      fontSize: '0.72rem',
                      fontWeight: 800,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0
                    }}
                  >
                    {optIdx + 1}
                  </span>
                  <span style={{ fontSize: '0.92rem', fontWeight: 700, color: isSelected ? '#1d4ed8' : '#1e293b' }}>
                    {opt.title}
                  </span>
                </div>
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

      {/* Zona Inferior: Aclaraciones, Notas y Archivos / Capturas con soporte Drag & Drop */}
      <div
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        style={{
          borderTop: '1px solid #f1f5f9',
          paddingTop: '14px',
          display: 'flex',
          flexDirection: 'column',
          gap: '10px',
          borderRadius: '10px',
          backgroundColor: isDragging ? '#eff6ff' : 'transparent',
          outline: isDragging ? '2px dashed #3b82f6' : 'none',
          padding: isDragging ? '12px' : '14px 0 0',
          transition: 'background-color 0.15s, outline 0.15s',
          position: 'relative'
        }}
      >
        {/* Input de Aclaraciones con botones de acción integrados en su interior */}
        <div style={{ position: 'relative', width: '100%' }}>
          <textarea
            rows={2}
            placeholder="Escribe algún matiz o condición especial aquí (o arrastra archivos / pega capturas con Ctrl+V)..."
            value={clarification}
            onChange={(e) => {
              setClarification(e.target.value);
              saveAnswerDebounced({ clarification: e.target.value });
            }}
            style={{
              width: '100%',
              padding: '10px 84px 10px 12px',
              borderRadius: '10px',
              border: '1px solid #cbd5e1',
              fontSize: '0.84rem',
              color: '#1e293b',
              fontFamily: 'inherit',
              boxSizing: 'border-box',
              minHeight: '44px',
              lineHeight: 1.45,
              resize: 'vertical'
            }}
          />

          {/* Botones de acción incrustados a la derecha del textarea */}
          <div
            style={{
              position: 'absolute',
              right: '8px',
              bottom: '10px',
              display: 'flex',
              alignItems: 'center',
              gap: '4px'
            }}
          >
            {isSupported && (
              <button
                type="button"
                onClick={() => toggleVoice('clarification')}
                title={isListening && isDictatingTarget === 'clarification' ? 'Detener dictado' : 'Dictar por voz'}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: '30px',
                  height: '30px',
                  background: isListening && isDictatingTarget === 'clarification' ? '#ef4444' : '#f8fafc',
                  color: isListening && isDictatingTarget === 'clarification' ? '#ffffff' : '#64748b',
                  border: '1px solid #e2e8f0',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  transition: 'all 0.15s'
                }}
              >
                {isListening && isDictatingTarget === 'clarification' ? <MicOff size={14} /> : <Mic size={14} />}
              </button>
            )}

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
              title="Adjuntar o arrastrar archivo / imagen"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '30px',
                height: '30px',
                background: '#f8fafc',
                color: '#64748b',
                border: '1px solid #e2e8f0',
                borderRadius: '6px',
                cursor: isUploading ? 'not-allowed' : 'pointer',
                transition: 'all 0.15s'
              }}
            >
              {isUploading ? <Loader2 size={14} className="animate-spin text-blue-600" /> : <Paperclip size={14} />}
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

        {/* Lista de archivos / capturas adjuntos con Miniaturas (Thumbs) */}
        {attachments.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginTop: '6px' }}>
            {attachments.map((att) => {
              const isImage = att.type?.includes('image') || /\.(png|jpe?g|webp|gif|svg)$/i.test(att.name);

              return (
                <div
                  key={att.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    backgroundColor: '#ffffff',
                    border: '1px solid #e2e8f0',
                    borderRadius: '8px',
                    padding: isImage ? '4px 8px 4px 4px' : '6px 10px',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.03)',
                    maxWidth: '260px',
                    position: 'relative'
                  }}
                >
                  {isImage ? (
                    <a href={att.url} target="_blank" rel="noreferrer" title="Ver imagen completa">
                      <img
                        src={att.url}
                        alt={att.name}
                        style={{
                          width: '42px',
                          height: '42px',
                          objectFit: 'cover',
                          borderRadius: '6px',
                          border: '1px solid #e2e8f0',
                          display: 'block'
                        }}
                      />
                    </a>
                  ) : (
                    <div style={{ width: '32px', height: '32px', borderRadius: '6px', backgroundColor: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <FileText size={16} color="#64748b" />
                    </div>
                  )}

                  <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
                    <a
                      href={att.url}
                      target="_blank"
                      rel="noreferrer"
                      title={att.name}
                      style={{
                        color: '#1e293b',
                        fontSize: '0.78rem',
                        fontWeight: 600,
                        textDecoration: 'none',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      {att.name}
                    </a>
                    {att.size && (
                      <span style={{ fontSize: '0.68rem', color: '#94a3b8' }}>
                        {Math.round(att.size / 1024)} KB
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleRemoveAttachment(att.id)}
                    title="Eliminar adjunto"
                    style={{
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                      padding: '4px',
                      color: '#94a3b8',
                      borderRadius: '4px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}
                  >
                    <X size={14} />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
