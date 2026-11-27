import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Questionnaire } from '../../types/questionnaire';
import { questionnaireService } from '../../services/questionnaireService';
import { Check, CheckCircle2, ChevronLeft, ChevronRight, HelpCircle, Keyboard, Loader2 } from 'lucide-react';
import { groupQuestionnairePhases } from './questionnaireGrouping';
import { QuestionnaireSidebar } from './QuestionnaireSidebar';
import { KeyboardShortcutsModal } from './KeyboardShortcutsModal';
import { ExecutiveQuestionCard } from './ExecutiveQuestionCard';

interface ClientQuestionnaireViewProps {
  token: string;
}

export const ClientQuestionnaireView: React.FC<ClientQuestionnaireViewProps> = ({ token }) => {
  const [questionnaire, setQuestionnaire] = useState<Questionnaire | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [activeQuestionIndex, setActiveQuestionIndex] = useState<number>(0);
  const [globalSyncStatus, setGlobalSyncStatus] = useState<'saved' | 'saving'>('saved');
  const [submitting, setSubmitting] = useState(false);
  const [showThankYou, setShowThankYou] = useState(false);
  const [showKeyboardHelp, setShowKeyboardHelp] = useState(false);
  const hasInitializedThankYouRef = useRef(false);

  useEffect(() => {
    setLoading(true);
    hasInitializedThankYouRef.current = false;
    const unsub = questionnaireService.subscribeByToken(
      token,
      (data) => {
        setLoading(false);
        if (!data) {
          setError('No se ha encontrado este cuestionario o el enlace ya no es válido.');
        } else {
          setError(null);
          setQuestionnaire(data);
          if (!hasInitializedThankYouRef.current) {
            hasInitializedThankYouRef.current = true;
            if (data.status === 'completed') setShowThankYou(true);
          }
          if (data.questions && data.questions.length > 0) {
            setSelectedCategory((prev) => {
              if (prev && data.questions.some((q) => q.category === prev)) return prev;
              return data.questions[0].category || 'General';
            });
          }
        }
      },
      (err) => {
        setLoading(false);
        setError(`Error de conexión al cargar el cuestionario: ${err.message}`);
      }
    );

    return () => unsub();
  }, [token]);

  const { phases, allCategories, orderedQuestions } = useMemo(
    () => groupQuestionnairePhases(questionnaire),
    [questionnaire]
  );

  const totalQuestions = orderedQuestions.length;
  const answeredCount = orderedQuestions.filter((q) => {
    const ans = questionnaire?.answers?.[String(q.id)];
    if (!ans) return false;
    return (ans.selectedOptionIndex !== undefined && ans.selectedOptionIndex !== null) || !!ans.customText;
  }).length;
  const progressPercent = Math.round((answeredCount / (totalQuestions || 1)) * 100);

  const filteredQuestions = orderedQuestions.filter((q) => (q.category || 'General') === selectedCategory);
  const currentCategoryIndex = allCategories.indexOf(selectedCategory);
  const prevCategory = currentCategoryIndex > 0 ? allCategories[currentCategoryIndex - 1] : null;
  const nextCategory = currentCategoryIndex < allCategories.length - 1 ? allCategories[currentCategoryIndex + 1] : null;
  const currentPhase = phases.find((p) => p.categories.some((c) => c.categoryName === selectedCategory));

  useEffect(() => {
    if (!questionnaire) return;

    const handleKeyDown = (e: KeyboardEvent) => {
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
  }, [questionnaire, allCategories, currentCategoryIndex, nextCategory, prevCategory, filteredQuestions]);

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#f8f9ff', flexDirection: 'column', gap: '1rem', fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }}>
        <Loader2 size={36} className="animate-spin" color="#1e3a8a" />
        <p style={{ color: '#444651', fontSize: '0.95rem', fontWeight: 600 }}>Cargando plataforma de auditoría y cuestionario...</p>
      </div>
    );
  }

  if (error || !questionnaire) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#f8f9ff', padding: '1.5rem', fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }}>
        <div style={{ maxWidth: '480px', backgroundColor: '#ffffff', borderRadius: '16px', padding: '2.5rem', textAlign: 'center', border: '1px solid #c5c5d3', boxShadow: '0 4px 20px rgba(13,28,47,0.06)' }}>
          <div style={{ width: 56, height: 56, borderRadius: '50%', backgroundColor: '#ffdad6', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.25rem' }}>
            <HelpCircle size={32} color="#ba1a1a" />
          </div>
          <h2 style={{ fontSize: '1.35rem', fontWeight: 700, color: '#0d1c2f', marginBottom: '0.5rem' }}>Enlace no encontrado</h2>
          <p style={{ color: '#444651', fontSize: '0.92rem', lineHeight: 1.5 }}>{error || 'El cuestionario solicitado no existe o fue deshabilitado.'}</p>
        </div>
      </div>
    );
  }

  const handleFinish = async () => {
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
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#f8f9ff', padding: '1.5rem', fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }}>
        <div style={{ maxWidth: '540px', backgroundColor: '#ffffff', borderRadius: '20px', padding: '2.5rem', textAlign: 'center', border: '1px solid #c5c5d3', boxShadow: '0 10px 30px rgba(13,28,47,0.08)' }}>
          <div style={{ width: 68, height: 68, borderRadius: '50%', backgroundColor: '#a6f2d1', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.5rem', border: '2px solid #1b6b51' }}>
            <CheckCircle2 size={40} color="#1b6b51" />
          </div>
          <span style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#1b6b51', backgroundColor: '#eff4ff', padding: '4px 10px', borderRadius: '999px' }}>
            Auditoría Completada
          </span>
          <h2 style={{ fontSize: '1.6rem', fontWeight: 800, color: '#0d1c2f', margin: '1rem 0 0.75rem' }}>¡Definición Registrada!</h2>
          <p style={{ color: '#444651', fontSize: '0.96rem', lineHeight: 1.6, marginBottom: '1.5rem' }}>
            Hemos recibido y consolidado todas tus especificaciones para <strong>{questionnaire.title}</strong> ({questionnaire.company}). El equipo técnico dispone de todos los requerimientos validados para su desarrollo.
          </p>
          <div style={{ padding: '1rem', backgroundColor: '#f8f9ff', borderRadius: '12px', border: '1px solid #dde9ff', fontSize: '0.85rem', color: '#444651', marginBottom: '1.5rem' }}>
            Este enlace se mantiene permanentemente accesible por si requieres consultar las definiciones o agregar matices adicionales en cualquier momento.
          </div>
          <button
            type="button"
            onClick={() => setShowThankYou(false)}
            style={{ padding: '10px 24px', backgroundColor: '#00236f', color: '#ffffff', borderRadius: '8px', border: 'none', fontWeight: 700, fontSize: '0.9rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '8px' }}
          >
            ← Volver a revisar especificaciones
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#f8f9ff', color: '#0d1c2f', display: 'flex', flexDirection: 'column', fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }}>
      <header
        style={{
          height: '64px',
          padding: '0 28px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottom: '1px solid #dde9ff',
          backgroundColor: 'rgba(255, 255, 255, 0.92)',
          backdropFilter: 'blur(12px)',
          position: 'sticky',
          top: 0,
          zIndex: 40,
          boxShadow: '0 1px 4px rgba(13,28,47,0.03)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div style={{ width: '36px', height: '36px', borderRadius: '8px', backgroundColor: '#1e3a8a', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#ffffff', fontWeight: 800, fontSize: '1rem', boxShadow: '0 2px 6px rgba(30,58,138,0.25)' }}>
            {questionnaire.company ? questionnaire.company.charAt(0).toUpperCase() : 'T'}
          </div>
          <div>
            <div style={{ fontSize: '1rem', fontWeight: 800, color: '#00236f', lineHeight: 1.2, letterSpacing: '-0.01em' }}>{questionnaire.company}</div>
            <div style={{ fontSize: '0.74rem', color: '#444651', fontWeight: 500 }}>{questionnaire.title}</div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <button
            type="button"
            onClick={() => setShowKeyboardHelp(true)}
            title="Ver atajos de teclado (?)"
            style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '6px 12px', borderRadius: '8px', border: '1px solid #dde9ff', backgroundColor: '#e6eeff', color: '#0d1c2f', fontSize: '0.78rem', fontWeight: 600, cursor: 'pointer' }}
          >
            <Keyboard size={14} color="#444651" />
            <span style={{ display: 'none' }} className="sm:inline">Atajos</span>
            <kbd style={{ padding: '1px 5px', backgroundColor: '#ffffff', border: '1px solid #c5c5d3', borderRadius: '4px', fontSize: '0.68rem', fontWeight: 700 }}>?</kbd>
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '3px' }}>
              <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#00236f' }}>
                {answeredCount} de {totalQuestions} resueltas ({progressPercent}%)
              </span>
              <div style={{ width: '130px', height: '6px', backgroundColor: '#dde9ff', borderRadius: '999px', overflow: 'hidden' }}>
                <div style={{ width: `${progressPercent}%`, height: '100%', backgroundColor: progressPercent === 100 ? '#1b6b51' : '#1e3a8a', borderRadius: '999px', transition: 'width 0.4s cubic-bezier(0.4, 0, 0.2, 1)' }} />
              </div>
            </div>

            {progressPercent === 100 && (
              <button
                type="button"
                onClick={handleFinish}
                disabled={submitting}
                style={{ display: 'flex', alignItems: 'center', gap: '6px', backgroundColor: '#1b6b51', color: '#ffffff', border: 'none', borderRadius: '8px', padding: '7px 14px', fontSize: '0.8rem', fontWeight: 700, cursor: submitting ? 'wait' : 'pointer', boxShadow: '0 2px 6px rgba(27,107,81,0.25)' }}
              >
                {submitting ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} strokeWidth={3} />}
                <span>Finalizar</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <div style={{ width: '100%', maxWidth: '100%', margin: '0 auto', padding: '20px 24px 80px', display: 'flex', gap: '24px', alignItems: 'flex-start', boxSizing: 'border-box' }}>
        <QuestionnaireSidebar
          phases={phases}
          selectedCategory={selectedCategory}
          globalSyncStatus={globalSyncStatus}
          onSelectCategory={(cat) => {
            setSelectedCategory(cat);
            setActiveQuestionIndex(0);
          }}
        />

        <main style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', paddingBottom: '4px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#444651' }}>
                {currentPhase?.phaseName || 'Cuestionario de Requisitos'}
              </span>
              <span style={{ color: '#c5c5d3', fontSize: '0.75rem' }}>/</span>
              <h1 style={{ fontSize: '1.35rem', fontWeight: 800, color: '#00236f', margin: 0, letterSpacing: '-0.02em' }}>
                {selectedCategory || 'Preguntas y Especificaciones'}
              </h1>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            {filteredQuestions.map((q) => {
              const qKey = String(q.id);
              const answer = questionnaire.answers?.[qKey] || {};
              const isAnswered = (answer.selectedOptionIndex !== undefined && answer.selectedOptionIndex !== null) || !!answer.customText;
              const absoluteQuestionIndex = orderedQuestions.findIndex((item) => String(item.id) === qKey) + 1;

              return (
                <ExecutiveQuestionCard
                  key={q.id}
                  questionNumber={absoluteQuestionIndex > 0 ? absoluteQuestionIndex : 1}
                  totalQuestions={totalQuestions}
                  question={q}
                  answer={answer}
                  questionnaireId={questionnaire.id}
                  questionnaireToken={questionnaire.token}
                  isAnswered={isAnswered}
                  isActive={activeQuestionIndex === filteredQuestions.indexOf(q)}
                  onFocusCard={() => setActiveQuestionIndex(filteredQuestions.indexOf(q))}
                  onSyncStateChange={setGlobalSyncStatus}
                />
              );
            })}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: '16px', borderTop: '1px solid #dde9ff' }}>
            {prevCategory ? (
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory(prevCategory);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                style={{ display: 'flex', alignItems: 'center', gap: '8px', backgroundColor: '#ffffff', color: '#444651', border: '1px solid #dde9ff', padding: '10px 18px', borderRadius: '10px', fontWeight: 700, fontSize: '0.85rem', cursor: 'pointer', boxShadow: '0 1px 3px rgba(13,28,47,0.02)' }}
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
                style={{ display: 'flex', alignItems: 'center', gap: '8px', backgroundColor: '#00236f', color: '#ffffff', border: 'none', padding: '10px 22px', borderRadius: '10px', fontWeight: 700, fontSize: '0.88rem', cursor: 'pointer', boxShadow: '0 3px 8px rgba(0,35,111,0.25)' }}
              >
                <span>Siguiente: {nextCategory}</span>
                <ChevronRight size={16} />
              </button>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#1b6b51', fontWeight: 700, fontSize: '0.88rem', backgroundColor: '#a6f2d1', padding: '10px 18px', borderRadius: '10px' }}>
                <CheckCircle2 size={18} />
                <span>¡Has llegado al final de todas las secciones!</span>
              </div>
            )}
          </div>
        </main>
      </div>

      {showKeyboardHelp && <KeyboardShortcutsModal onClose={() => setShowKeyboardHelp(false)} />}
    </div>
  );
};
