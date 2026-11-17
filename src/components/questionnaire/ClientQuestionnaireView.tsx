import React, { useState, useEffect, useRef, useMemo } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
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
  Keyboard,
  Star,
  RotateCcw,
  Send,
  UploadCloud,
  FileQuestion,
  Pencil
} from 'lucide-react';

const MarkdownText: React.FC<{ content: string; inline?: boolean }> = ({ content, inline = false }) => {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      components={{
        p: ({ children }) => (inline ? <>{children}</> : <p style={{ margin: '0 0 4px 0' }}>{children}</p>),
        strong: ({ children }) => <strong style={{ fontWeight: 700 }}>{children}</strong>,
        em: ({ children }) => <em style={{ fontStyle: 'italic' }}>{children}</em>,
        code: ({ children }) => (
          <code
            style={{
              backgroundColor: '#f1f5f9',
              color: '#0f172a',
              padding: '1px 5px',
              borderRadius: '4px',
              fontSize: '0.88em',
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
              border: '1px solid #e2e8f0'
            }}
          >
            {children}
          </code>
        ),
        a: ({ href, children }) => (
          <a href={href} target="_blank" rel="noreferrer" style={{ color: '#1e3a8a', textDecoration: 'underline' }}>
            {children}
          </a>
        ),
        ul: ({ children }) => <ul style={{ margin: '4px 0 6px 18px', padding: 0 }}>{children}</ul>,
        ol: ({ children }) => <ol style={{ margin: '4px 0 6px 18px', padding: 0 }}>{children}</ol>,
        li: ({ children }) => <li style={{ marginBottom: '2px' }}>{children}</li>
      }}
    >
      {content}
    </ReactMarkdown>
  );
};

interface ClientQuestionnaireViewProps {
  token: string;
}

interface PhaseGroup {
  phaseName: string;
  categories: {
    categoryName: string;
    total: number;
    answered: number;
    isComplete: boolean;
  }[];
  total: number;
  answered: number;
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

  // Cargar y suscribir en tiempo real
  useEffect(() => {
    setLoading(true);
    hasInitializedThankYouRef.current = false;
    const unsub = questionnaireService.subscribeByToken(token, (data) => {
      setLoading(false);
      if (!data) {
        setError('No se ha encontrado este cuestionario o el enlace ya no es válido.');
      } else {
        setQuestionnaire(data);
        if (!hasInitializedThankYouRef.current) {
          hasInitializedThankYouRef.current = true;
          if (data.status === 'completed') {
            setShowThankYou(true);
          }
        }
        // Seleccionar automáticamente la primera categoría si aún no hay seleccionada
        if (data.questions && data.questions.length > 0) {
          setSelectedCategory((prev) => {
            if (prev && data.questions.some((q) => q.category === prev)) return prev;
            return data.questions[0].category || 'General';
          });
        }
      }
    });

    return () => unsub();
  }, [token]);

  // Agrupación en Fases y Categorías preservando el orden estricto de las preguntas
  const { phases, allCategories, orderedQuestions } = useMemo(() => {
    if (!questionnaire || !questionnaire.questions) {
      return { phases: [] as PhaseGroup[], allCategories: [] as string[], orderedQuestions: [] as QuestionnaireQuestion[] };
    }

    const hasExplicitPhases = questionnaire.questions.some((q) => !!(q.module || q.phase));

    // 1. Identificar el orden natural de las Fases y Categorías según van apareciendo en las preguntas
    const phaseOrder: string[] = [];
    const phaseToCategoriesMap = new Map<string, string[]>();

    questionnaire.questions.forEach((q) => {
      const cat = q.category || 'General';
      let phase = q.module || q.phase;
      if (!phase) {
        phase = hasExplicitPhases ? 'Otras Secciones' : 'Alcance & Especificación';
      }

      if (!phaseOrder.includes(phase)) {
        phaseOrder.push(phase);
        phaseToCategoriesMap.set(phase, []);
      }

      const catsInPhase = phaseToCategoriesMap.get(phase)!;
      if (!catsInPhase.includes(cat)) {
        catsInPhase.push(cat);
      }
    });

    // 2. Orden canónico de todas las categorías agrupadas por su fase respectiva
    const canonicalCategories: string[] = [];
    phaseOrder.forEach((phase) => {
      const cats = phaseToCategoriesMap.get(phase) || [];
      cats.forEach((cat) => {
        if (!canonicalCategories.includes(cat)) {
          canonicalCategories.push(cat);
        }
      });
    });

    // 3. Reordenar el listado completo de preguntas para que sigan estrictamente la secuencia de Fases y Categorías
    // Así las preguntas de cada categoría son 100% consecutivas y correlativas (ej: 1, 2, 3 en una categoría; 4, 5 en la siguiente...)
    const canonicalQuestions = [...questionnaire.questions].sort((a, b) => {
      const catA = a.category || 'General';
      const catB = b.category || 'General';
      const idxA = canonicalCategories.indexOf(catA);
      const idxB = canonicalCategories.indexOf(catB);
      if (idxA !== idxB) return idxA - idxB;
      return 0;
    });

    // 4. Calcular métricas y estructura de PhaseGroup con el orden canónico
    const phasesList: PhaseGroup[] = phaseOrder.map((phase) => {
      const catsInThisPhase = phaseToCategoriesMap.get(phase) || [];
      const phaseCategories = catsInThisPhase.map((cat) => {
        const catQuestions = canonicalQuestions.filter((q) => (q.category || 'General') === cat);
        const answered = catQuestions.filter((q) => {
          const ans = questionnaire.answers?.[String(q.id)];
          return ans && ((ans.selectedOptionIndex !== undefined && ans.selectedOptionIndex !== null) || !!ans.customText);
        }).length;

        return {
          categoryName: cat,
          total: catQuestions.length,
          answered,
          isComplete: catQuestions.length > 0 && answered === catQuestions.length
        };
      });

      const total = phaseCategories.reduce((acc, c) => acc + c.total, 0);
      const answered = phaseCategories.reduce((acc, c) => acc + c.answered, 0);

      return {
        phaseName: phase,
        categories: phaseCategories,
        total,
        answered
      };
    });

    return {
      phases: phasesList,
      allCategories: canonicalCategories,
      orderedQuestions: canonicalQuestions
    };
  }, [questionnaire]);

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

  // Fase actual
  const currentPhase = phases.find((p) => p.categories.some((c) => c.categoryName === selectedCategory));

  // Navegación por teclado global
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
            style={{
              padding: '10px 24px',
              backgroundColor: '#00236f',
              color: '#ffffff',
              borderRadius: '8px',
              border: 'none',
              fontWeight: 700,
              fontSize: '0.9rem',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px'
            }}
          >
            ← Volver a revisar especificaciones
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#f8f9ff', color: '#0d1c2f', display: 'flex', flexDirection: 'column', fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }}>
      
      {/* Top Header Barra Fija con Backdrop Blur */}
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
        {/* Marca / Proyecto */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '8px',
              backgroundColor: '#1e3a8a',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#ffffff',
              fontWeight: 800,
              fontSize: '1rem',
              boxShadow: '0 2px 6px rgba(30,58,138,0.25)'
            }}
          >
            {questionnaire.company ? questionnaire.company.charAt(0).toUpperCase() : 'T'}
          </div>
          <div>
            <div style={{ fontSize: '1rem', fontWeight: 800, color: '#00236f', lineHeight: 1.2, letterSpacing: '-0.01em' }}>
              {questionnaire.company}
            </div>
            <div style={{ fontSize: '0.74rem', color: '#444651', fontWeight: 500 }}>
              {questionnaire.title}
            </div>
          </div>
        </div>

        {/* Indicadores de Progreso y Acciones */}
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
              border: '1px solid #dde9ff',
              backgroundColor: '#e6eeff',
              color: '#0d1c2f',
              fontSize: '0.78rem',
              fontWeight: 600,
              cursor: 'pointer',
              transition: 'all 0.15s'
            }}
          >
            <Keyboard size={14} color="#444651" />
            <span style={{ display: 'none' }} className="sm:inline">Atajos</span>
            <kbd style={{ padding: '1px 5px', backgroundColor: '#ffffff', border: '1px solid #c5c5d3', borderRadius: '4px', fontSize: '0.68rem', fontWeight: 700 }}>?</kbd>
          </button>

          {/* Progreso Global en Header */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '3px' }}>
              <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#00236f' }}>
                {answeredCount} de {totalQuestions} resueltas ({progressPercent}%)
              </span>
              <div style={{ width: '130px', height: '6px', backgroundColor: '#dde9ff', borderRadius: '999px', overflow: 'hidden' }}>
                <div
                  style={{
                    width: `${progressPercent}%`,
                    height: '100%',
                    backgroundColor: progressPercent === 100 ? '#1b6b51' : '#1e3a8a',
                    borderRadius: '999px',
                    transition: 'width 0.4s cubic-bezier(0.4, 0, 0.2, 1)'
                  }}
                />
              </div>
            </div>

            {/* Botón Finalizar / Guardar si ha completado */}
            {progressPercent === 100 && (
              <button
                type="button"
                onClick={handleFinish}
                disabled={submitting}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  backgroundColor: '#1b6b51',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '8px',
                  padding: '7px 14px',
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  cursor: submitting ? 'wait' : 'pointer',
                  boxShadow: '0 2px 6px rgba(27,107,81,0.25)'
                }}
              >
                {submitting ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} strokeWidth={3} />}
                <span>Finalizar</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Layout Principal: Sidebar Izquierda Fija + Contenido Central (Executive Precision) */}
      <div style={{ width: '100%', maxWidth: '100%', margin: '0 auto', padding: '20px 24px 80px', display: 'flex', gap: '24px', alignItems: 'flex-start', boxSizing: 'border-box' }}>
        
        {/* Sidebar Lateral de Fases y Secciones */}
        <aside
          style={{
            width: '320px',
            flexShrink: 0,
            backgroundColor: '#ffffff',
            borderRadius: '16px',
            border: '1px solid #dde9ff',
            boxShadow: '0 1px 8px rgba(13,28,47,0.03)',
            padding: '16px',
            position: 'sticky',
            top: '88px',
            display: 'flex',
            flexDirection: 'column',
            gap: '16px',
            maxHeight: 'calc(100vh - 110px)',
            overflowY: 'auto'
          }}
        >
          {/* Título de navegación */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: '8px', borderBottom: '1px solid #eff4ff' }}>
            <span style={{ fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.06em', fontWeight: 800, color: '#444651' }}>
              Estructura de Auditoría
            </span>
            <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#1e3a8a', backgroundColor: '#e6eeff', padding: '2px 8px', borderRadius: '999px' }}>
              {phases.length} {phases.length === 1 ? 'Módulo' : 'Módulos'}
            </span>
          </div>

          {/* Lista de Fases y Sub-categorías */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {phases.map((phase) => {
              // Comprobar si esta fase contiene la categoría actualmente seleccionada
              const isCurrentPhase = phase.categories.some((c) => c.categoryName === selectedCategory);

              return (
                <div
                  key={phase.phaseName}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    borderRadius: '10px',
                    backgroundColor: isCurrentPhase ? '#f8faff' : 'transparent',
                    border: isCurrentPhase ? '1px solid #dde9ff' : '1px solid transparent',
                    overflow: 'hidden',
                    transition: 'all 0.2s ease'
                  }}
                >
                  {/* Cabecera de Fase (Clicable para expandir/navegar a su primera categoría si está contraída) */}
                  <div
                    onClick={() => {
                      if (!isCurrentPhase && phase.categories.length > 0) {
                        setSelectedCategory(phase.categories[0].categoryName);
                        setActiveQuestionIndex(0);
                      }
                    }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '8px 10px',
                      cursor: isCurrentPhase ? 'default' : 'pointer',
                      borderRadius: '8px'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
                      <ChevronRight
                        size={14}
                        color={isCurrentPhase ? '#1e3a8a' : '#757682'}
                        style={{
                          transform: isCurrentPhase ? 'rotate(90deg)' : 'none',
                          transition: 'transform 0.2s ease',
                          flexShrink: 0
                        }}
                      />
                      <span
                        title={phase.phaseName}
                        style={{
                          fontSize: '0.73rem',
                          fontWeight: 800,
                          textTransform: 'uppercase',
                          letterSpacing: '0.04em',
                          color: isCurrentPhase ? '#00236f' : '#444651',
                          overflow: 'hidden',
                          display: '-webkit-box',
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: 'vertical',
                          wordBreak: 'break-word',
                          lineHeight: 1.3
                        }}
                      >
                        {phase.phaseName}
                      </span>
                    </div>

                    <span
                      style={{
                        fontSize: '0.68rem',
                        fontWeight: 700,
                        padding: '1px 6px',
                        borderRadius: '999px',
                        backgroundColor: phase.answered === phase.total && phase.total > 0 ? '#a6f2d1' : '#e6eeff',
                        color: phase.answered === phase.total && phase.total > 0 ? '#1b6b51' : '#444651',
                        flexShrink: 0
                      }}
                    >
                      {phase.answered}/{phase.total}
                    </span>
                  </div>

                  {/* Sub-categorías: Se muestran ÚNICAMENTE para la fase activa */}
                  {isCurrentPhase && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', padding: '0 6px 8px 6px' }}>
                      {phase.categories.map((catItem) => {
                        const isSelected = selectedCategory === catItem.categoryName;
                        return (
                          <button
                            key={catItem.categoryName}
                            type="button"
                            onClick={() => {
                              setSelectedCategory(catItem.categoryName);
                              setActiveQuestionIndex(0);
                            }}
                            style={{
                              width: '100%',
                              textAlign: 'left',
                              padding: '8px 10px',
                              borderRadius: '8px',
                              border: isSelected ? '1px solid #1e3a8a' : '1px solid transparent',
                              borderLeft: isSelected ? '3px solid #1e3a8a' : '1px solid transparent',
                              backgroundColor: isSelected ? '#dde9ff' : catItem.isComplete ? '#f4fbf7' : 'transparent',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: '8px',
                              transition: 'all 0.15s ease'
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, flex: 1 }}>
                              {catItem.isComplete ? (
                                <CheckCircle2 size={16} color="#1b6b51" style={{ flexShrink: 0 }} />
                              ) : (
                                <Circle size={15} color={isSelected ? '#1e3a8a' : '#c5c5d3'} style={{ flexShrink: 0 }} />
                              )}
                              <span
                                title={catItem.categoryName}
                                style={{
                                  fontSize: '0.82rem',
                                  fontWeight: isSelected ? 800 : 600,
                                  color: isSelected ? '#00236f' : catItem.isComplete ? '#1b6b51' : '#444651',
                                  overflow: 'hidden',
                                  display: '-webkit-box',
                                  WebkitLineClamp: 2,
                                  WebkitBoxOrient: 'vertical',
                                  wordBreak: 'break-word',
                                  lineHeight: 1.3
                                }}
                              >
                                {catItem.categoryName}
                              </span>
                            </div>

                            <span
                              style={{
                                fontSize: '0.68rem',
                                fontWeight: 700,
                                padding: '1px 6px',
                                borderRadius: '999px',
                                backgroundColor: catItem.isComplete ? '#a6f2d1' : '#eff4ff',
                                color: catItem.isComplete ? '#1b6b51' : '#444651',
                                flexShrink: 0
                              }}
                            >
                              {catItem.answered}/{catItem.total}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Estado de sincronización discreto al pie de la barra lateral */}
          <div style={{ marginTop: 'auto', paddingTop: '8px', borderTop: '1px solid #eff4ff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {globalSyncStatus === 'saving' ? (
              <span style={{ fontSize: '0.72rem', color: '#b45309', display: 'flex', alignItems: 'center', gap: '4px' }}>
                <Loader2 size={11} className="animate-spin" /> Guardando cambios...
              </span>
            ) : (
              <span style={{ fontSize: '0.72rem', color: '#1b6b51', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}>
                ✓ Respuestas sincronizadas
              </span>
            )}
          </div>
        </aside>

        {/* Zona Central de Preguntas (Todas las de la sección juntas) */}
        <main style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '20px' }}>
          
          {/* Breadcrumb & Cabecera de la Sección Activa */}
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

          {/* Lista de Preguntas de la Categoría */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            {filteredQuestions.map((q) => {
              const qKey = String(q.id);
              const answer = questionnaire.answers?.[qKey] || {};
              const isAnswered = (answer.selectedOptionIndex !== undefined && answer.selectedOptionIndex !== null) || !!answer.customText;
              // Número absoluto de pregunta en relación al orden canónico del cuestionario (consecutivo dentro de su sección)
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

          {/* Navegación al final de la sección hacia la siguiente */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: '16px', borderTop: '1px solid #dde9ff' }}>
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
                  gap: '8px',
                  backgroundColor: '#ffffff',
                  color: '#444651',
                  border: '1px solid #dde9ff',
                  padding: '10px 18px',
                  borderRadius: '10px',
                  fontWeight: 700,
                  fontSize: '0.85rem',
                  cursor: 'pointer',
                  boxShadow: '0 1px 3px rgba(13,28,47,0.02)'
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
                  gap: '8px',
                  backgroundColor: '#00236f',
                  color: '#ffffff',
                  border: 'none',
                  padding: '10px 22px',
                  borderRadius: '10px',
                  fontWeight: 700,
                  fontSize: '0.88rem',
                  cursor: 'pointer',
                  boxShadow: '0 3px 8px rgba(0,35,111,0.25)',
                  transition: 'background-color 0.15s'
                }}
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

      {/* Modal Ayuda Atajos de Teclado */}
      {showKeyboardHelp && (
        <div
          onClick={() => setShowKeyboardHelp(false)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(13, 28, 47, 0.45)',
            backdropFilter: 'blur(4px)',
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
              boxShadow: '0 20px 30px -5px rgba(13, 28, 47, 0.15)',
              display: 'flex',
              flexDirection: 'column',
              gap: '16px',
              border: '1px solid #dde9ff'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid #eff4ff', paddingBottom: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Keyboard size={20} color="#1e3a8a" />
                <h3 style={{ fontSize: '1.1rem', fontWeight: 800, margin: 0, color: '#0d1c2f' }}>
                  Atajos de Teclado
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowKeyboardHelp(false)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#757682', padding: '4px' }}
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '0.86rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 0', borderBottom: '1px dashed #eff4ff' }}>
                <span style={{ color: '#444651' }}>Moverse entre preguntas</span>
                <div style={{ display: 'flex', gap: '4px' }}>
                  <kbd style={{ padding: '2px 7px', backgroundColor: '#eff4ff', border: '1px solid #c5c5d3', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 700 }}>↓</kbd>
                  <kbd style={{ padding: '2px 7px', backgroundColor: '#eff4ff', border: '1px solid #c5c5d3', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 700 }}>↑</kbd>
                  <span style={{ color: '#757682', fontSize: '0.75rem', margin: '0 2px' }}>o</span>
                  <kbd style={{ padding: '2px 7px', backgroundColor: '#eff4ff', border: '1px solid #c5c5d3', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 700 }}>J</kbd>
                  <kbd style={{ padding: '2px 7px', backgroundColor: '#eff4ff', border: '1px solid #c5c5d3', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 700 }}>K</kbd>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 0', borderBottom: '1px dashed #eff4ff' }}>
                <span style={{ color: '#444651' }}>Seleccionar opción</span>
                <div style={{ display: 'flex', gap: '4px' }}>
                  <kbd style={{ padding: '2px 7px', backgroundColor: '#eff4ff', border: '1px solid #c5c5d3', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 700 }}>1</kbd>
                  <kbd style={{ padding: '2px 7px', backgroundColor: '#eff4ff', border: '1px solid #c5c5d3', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 700 }}>2</kbd>
                  <kbd style={{ padding: '2px 7px', backgroundColor: '#eff4ff', border: '1px solid #c5c5d3', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 700 }}>3</kbd>
                  <span style={{ color: '#757682', fontSize: '0.75rem', margin: '0 2px' }}>...</span>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 0', borderBottom: '1px dashed #eff4ff' }}>
                <span style={{ color: '#444651' }}>Opción a medida / personalizada</span>
                <kbd style={{ padding: '2px 7px', backgroundColor: '#eff4ff', border: '1px solid #c5c5d3', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 700 }}>C</kbd>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 0', borderBottom: '1px dashed #eff4ff' }}>
                <span style={{ color: '#444651' }}>Cambiar de sección (Anterior / Siguiente)</span>
                <div style={{ display: 'flex', gap: '4px' }}>
                  <kbd style={{ padding: '2px 7px', backgroundColor: '#eff4ff', border: '1px solid #c5c5d3', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 700 }}>Alt</kbd>
                  <span>+</span>
                  <kbd style={{ padding: '2px 7px', backgroundColor: '#eff4ff', border: '1px solid #c5c5d3', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 700 }}>←</kbd>
                  <kbd style={{ padding: '2px 7px', backgroundColor: '#eff4ff', border: '1px solid #c5c5d3', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 700 }}>→</kbd>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 0', borderBottom: '1px dashed #eff4ff' }}>
                <span style={{ color: '#444651' }}>Pegar captura de pantalla</span>
                <div style={{ display: 'flex', gap: '4px' }}>
                  <kbd style={{ padding: '2px 7px', backgroundColor: '#eff4ff', border: '1px solid #c5c5d3', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 700 }}>Ctrl</kbd>
                  <span>+</span>
                  <kbd style={{ padding: '2px 7px', backgroundColor: '#eff4ff', border: '1px solid #c5c5d3', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 700 }}>V</kbd>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 0' }}>
                <span style={{ color: '#444651' }}>Abrir / Cerrar esta ayuda</span>
                <kbd style={{ padding: '2px 7px', backgroundColor: '#eff4ff', border: '1px solid #c5c5d3', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 700 }}>?</kbd>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowKeyboardHelp(false)}
              style={{
                width: '100%',
                padding: '10px 0',
                backgroundColor: '#1e3a8a',
                color: '#ffffff',
                border: 'none',
                borderRadius: '8px',
                fontWeight: 700,
                fontSize: '0.88rem',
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

// Componente Individual para cada Pregunta con Diseño Executive Precision y Requisito #3
interface ExecutiveQuestionCardProps {
  questionNumber: number;
  totalQuestions: number;
  question: QuestionnaireQuestion;
  answer: QuestionAnswer;
  questionnaireId: string;
  questionnaireToken: string;
  isAnswered: boolean;
  isActive: boolean;
  onFocusCard: () => void;
  onSyncStateChange?: (status: 'saved' | 'saving') => void;
}

const ExecutiveQuestionCard: React.FC<ExecutiveQuestionCardProps> = ({
  questionNumber,
  totalQuestions,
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
  const [isEditing, setIsEditing] = useState(false);
  const [isMultiSelect, setIsMultiSelect] = useState<boolean>(
    () => (answer.selectedOptionIndices?.length ?? 0) > 1
  );
  const [draftSelectedIndices, setDraftSelectedIndices] = useState<number[]>(() =>
    answer.selectedOptionIndices && answer.selectedOptionIndices.length > 0
      ? answer.selectedOptionIndices
      : typeof answer.selectedOptionIndex === 'number'
      ? [answer.selectedOptionIndex]
      : []
  );

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const dragCounterRef = useRef<number>(0);
  const dictatingTargetRef = useRef<'clarification' | 'custom' | null>(null);

  // Sincronizar estado local si cambia Firestore externamente (solo fuera de edición activa)
  useEffect(() => {
    if (!isEditing) {
      setClarification(answer.clarification || '');
      setCustomText(answer.customText || '');
      setAttachments(answer.attachments || []);
      const syncedIndices =
        answer.selectedOptionIndices && answer.selectedOptionIndices.length > 0
          ? answer.selectedOptionIndices
          : typeof answer.selectedOptionIndex === 'number'
          ? [answer.selectedOptionIndex]
          : [];
      setDraftSelectedIndices(syncedIndices);
      if (syncedIndices.length > 1) {
        setIsMultiSelect(true);
      }
    }
  }, [answer.clarification, answer.customText, answer.attachments, answer.selectedOptionIndex, answer.selectedOptionIndices, isEditing]);

  // Dictado por voz
  const { isListening, isSupported, startDictation, stopDictation } = useVoiceDictation({
    lang: 'es-ES',
    onTranscriptUpdate: (text) => {
      const target = dictatingTargetRef.current;
      if (target === 'clarification') {
        setClarification(text);
      } else if (target === 'custom') {
        setCustomText(text);
      }
    }
  });

  useEffect(() => {
    if (!isListening) {
      dictatingTargetRef.current = null;
      setIsDictatingTarget(null);
    }
  }, [isListening]);

  const toggleVoice = (target: 'clarification' | 'custom') => {
    if (isListening) {
      stopDictation();
      dictatingTargetRef.current = null;
      setIsDictatingTarget(null);
    } else {
      dictatingTargetRef.current = target;
      setIsDictatingTarget(target);
      startDictation(target === 'clarification' ? clarification : customText);
    }
  };

  // Guardar cambios de texto y cerrar modo edición
  const handleSaveEdit = async () => {
    if (isListening) {
      stopDictation();
      dictatingTargetRef.current = null;
      setIsDictatingTarget(null);
    }
    setIsSaving(true);
    onSyncStateChange?.('saving');
    try {
      await questionnaireService.saveAnswer(questionnaireId, question.id, {
        selectedOptionIndex: answer.selectedOptionIndex,
        selectedOptionIndices: answer.selectedOptionIndices,
        customText,
        clarification,
        attachments
      });
      setIsEditing(false);
    } catch (err) {
      console.error('Error guardando respuesta:', err);
    } finally {
      setIsSaving(false);
      onSyncStateChange?.('saved');
    }
  };

  const handleSelectOption = async (optionIndex: number | 'custom') => {
    setIsSaving(true);
    setIsEditing(true);
    onSyncStateChange?.('saving');
    try {
      await questionnaireService.saveAnswer(questionnaireId, question.id, {
        selectedOptionIndex: optionIndex,
        selectedOptionIndices: typeof optionIndex === 'number' ? [optionIndex] : [],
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

  const toggleDraftIndex = (idx: number) => {
    setDraftSelectedIndices((prev) =>
      prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx].sort((a, b) => a - b)
    );
  };

  const handleConfirmMultiSelect = async () => {
    if (draftSelectedIndices.length === 0) return;
    setIsSaving(true);
    setIsEditing(true);
    onSyncStateChange?.('saving');
    try {
      await questionnaireService.saveAnswer(questionnaireId, question.id, {
        selectedOptionIndex: draftSelectedIndices[0],
        selectedOptionIndices: draftSelectedIndices,
        customText,
        clarification,
        attachments
      });
    } catch (err) {
      console.error('Error guardando selección múltiple:', err);
    } finally {
      setIsSaving(false);
      onSyncStateChange?.('saved');
    }
  };

  const handleResetSelection = async () => {
    setIsSaving(true);
    onSyncStateChange?.('saving');
    try {
      await questionnaireService.saveAnswer(questionnaireId, question.id, {
        selectedOptionIndex: null,
        selectedOptionIndices: [],
        customText,
        clarification,
        attachments
      });
    } catch (err) {
      console.error('Error reseteando opción:', err);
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

  // Pegar capturas (Ctrl+V)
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

  // Drag & drop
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

    const num = parseInt(e.key, 10);
    if (!isNaN(num) && num >= 1 && num <= question.options.length) {
      e.preventDefault();
      if (!hasSelectedOption && isMultiSelect) {
        toggleDraftIndex(num - 1);
      } else {
        handleSelectOption(num - 1);
      }
    } else if (e.key === 'c' || e.key === 'C') {
      if (question.allowCustom !== false) {
        e.preventDefault();
        handleSelectOption('custom');
      }
    }
  };

  // Determinar si hay una opción seleccionada
  const hasSelectedOption = answer.selectedOptionIndex !== undefined && answer.selectedOptionIndex !== null;
  const isCustomSelected = answer.selectedOptionIndex === 'custom';
  const selectedIndices: number[] =
    answer.selectedOptionIndices && answer.selectedOptionIndices.length > 0
      ? answer.selectedOptionIndices
      : typeof answer.selectedOptionIndex === 'number'
      ? [answer.selectedOptionIndex]
      : [];
  const selectedOptionsList = selectedIndices.map((idx) => question.options[idx]).filter(Boolean);

  return (
    <div
      id={`q-card-${question.id}`}
      ref={cardRef}
      onPaste={handlePaste}
      onFocus={onFocusCard}
      onKeyDown={handleKeyDown}
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      tabIndex={0}
      style={{
        backgroundColor: '#ffffff',
        borderRadius: '16px',
        border: '1px solid',
        borderColor: isActive ? '#1e3a8a' : isAnswered ? '#ccdbf4' : '#dde9ff',
        padding: '24px',
        boxShadow: isActive
          ? '0 0 0 1px #1e3a8a, 0 8px 24px -4px rgba(30, 58, 138, 0.12)'
          : isAnswered
          ? '0 2px 10px rgba(13,28,47,0.04)'
          : '0 1px 4px rgba(13,28,47,0.02)',
        position: 'relative',
        outline: 'none',
        transition: 'all 0.2s ease'
      }}
    >
      {/* Cabecera de la Pregunta */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '16px', marginBottom: '16px' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px', minWidth: 0 }}>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '4px 10px',
              minWidth: 32,
              borderRadius: '999px',
              backgroundColor: '#dce1ff',
              color: '#00164e',
              fontSize: '0.8rem',
              fontWeight: 800,
              letterSpacing: '-0.01em',
              flexShrink: 0,
              marginTop: '3px'
            }}
          >
            {questionNumber} / {totalQuestions}
          </span>

          <h3 style={{ fontSize: '1.12rem', fontWeight: 500, color: '#0d1c2f', margin: 0, lineHeight: 1.5, letterSpacing: '-0.01em' }}>
            <MarkdownText content={question.question} inline />
          </h3>
        </div>

        {/* Status Pill y Switch/Botones de la Pregunta */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
          {isSaving && (
            <span style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.72rem', color: '#b45309', backgroundColor: '#fef3c7', padding: '3px 8px', borderRadius: '999px' }}>
              <Loader2 size={11} className="animate-spin" /> Guardando...
            </span>
          )}

          {!hasSelectedOption && (
            <button
              type="button"
              role="switch"
              aria-checked={isMultiSelect}
              onClick={() => {
                setIsMultiSelect((prev) => {
                  const next = !prev;
                  if (!next) setDraftSelectedIndices([]);
                  return next;
                });
              }}
              title="Activa para combinar más de una opción"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                padding: '4px 10px 4px 8px',
                borderRadius: '999px',
                border: '1px solid',
                borderColor: isMultiSelect ? '#93c5fd' : '#e2e8f0',
                backgroundColor: isMultiSelect ? '#eff4ff' : '#f8fafc',
                color: isMultiSelect ? '#1e3a8a' : '#475569',
                fontSize: '0.76rem',
                fontWeight: 600,
                cursor: 'pointer',
                transition: 'all 0.15s'
              }}
            >
              <span
                style={{
                  position: 'relative',
                  width: 28,
                  height: 16,
                  borderRadius: '999px',
                  backgroundColor: isMultiSelect ? '#1e3a8a' : '#cbd5e1',
                  transition: 'background-color 0.15s',
                  display: 'inline-block',
                  flexShrink: 0
                }}
              >
                <span
                  style={{
                    position: 'absolute',
                    top: 2,
                    left: isMultiSelect ? 14 : 2,
                    width: 12,
                    height: 12,
                    borderRadius: '50%',
                    backgroundColor: '#ffffff',
                    transition: 'left 0.15s',
                    boxShadow: '0 1px 2px rgba(0,0,0,0.15)'
                  }}
                />
              </span>
              <span>Seleccionar varias</span>
            </button>
          )}

          {hasSelectedOption && (
            <>
              <button
                type="button"
                onClick={handleResetSelection}
                title="Cambiar por otra opción"
                aria-label="Cambiar por otra opción"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: 30,
                  height: 30,
                  padding: 0,
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  backgroundColor: '#ffffff',
                  color: '#475569',
                  cursor: 'pointer',
                  boxShadow: '0 1px 2px rgba(13,28,47,0.03)',
                  transition: 'all 0.15s'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = '#eff4ff';
                  e.currentTarget.style.borderColor = '#93c5fd';
                  e.currentTarget.style.color = '#1e3a8a';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = '#ffffff';
                  e.currentTarget.style.borderColor = '#cbd5e1';
                  e.currentTarget.style.color = '#475569';
                }}
              >
                <RotateCcw size={14} />
              </button>

              {!isEditing && (
                <button
                  type="button"
                  onClick={() => setIsEditing(true)}
                  title="Editar respuesta, notas o adjuntos"
                  aria-label="Editar respuesta, notas o adjuntos"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: 30,
                    height: 30,
                    padding: 0,
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    backgroundColor: '#ffffff',
                    color: '#475569',
                    cursor: 'pointer',
                    boxShadow: '0 1px 2px rgba(13,28,47,0.03)',
                    transition: 'all 0.15s'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = '#eff4ff';
                    e.currentTarget.style.borderColor = '#93c5fd';
                    e.currentTarget.style.color = '#1e3a8a';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = '#ffffff';
                    e.currentTarget.style.borderColor = '#cbd5e1';
                    e.currentTarget.style.color = '#475569';
                  }}
                >
                  <Pencil size={14} />
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* 
          ESTADO 1: NO SELECCIONADA o EN RE-SELECCIÓN DE OPCIÓN
          Se muestra la cuadrícula con las alternativas para elegir
      */}
      {!hasSelectedOption ? (
        /* Cuadrícula para seleccionar */
        <>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
              gap: '14px',
              marginTop: '12px'
            }}
          >
            {question.options.map((opt, optIdx) => {
              const isChecked = isMultiSelect && draftSelectedIndices.includes(optIdx);
              return (
                <div
                  key={optIdx}
                  onClick={() => {
                    if (isMultiSelect) {
                      toggleDraftIndex(optIdx);
                    } else {
                      handleSelectOption(optIdx);
                    }
                  }}
                  style={{
                    borderRadius: '12px',
                    border: isChecked ? '2px solid #1e3a8a' : '1px solid #dde9ff',
                    backgroundColor: isChecked ? '#f0f5ff' : '#ffffff',
                    padding: isChecked ? '17px' : '18px',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: '10px',
                    position: 'relative',
                    boxShadow: isChecked ? '0 4px 12px rgba(30,58,138,0.08)' : '0 1px 3px rgba(13,28,47,0.03)',
                    transition: 'all 0.15s ease'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = '#1e3a8a';
                    e.currentTarget.style.transform = 'translateY(-1px)';
                    e.currentTarget.style.boxShadow = '0 4px 12px rgba(30,58,138,0.08)';
                  }}
                  onMouseLeave={(e) => {
                    if (!isChecked) {
                      e.currentTarget.style.borderColor = '#dde9ff';
                      e.currentTarget.style.boxShadow = '0 1px 3px rgba(13,28,47,0.03)';
                    }
                    e.currentTarget.style.transform = 'none';
                  }}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: opt.recommended ? 'space-between' : 'flex-end', gap: '8px', minHeight: 22 }}>
                      {opt.recommended && (
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            padding: '2px 8px',
                            borderRadius: '999px',
                            backgroundColor: '#a6f2d1',
                            color: '#00513b',
                            fontSize: '0.72rem',
                            fontWeight: 700
                          }}
                        >
                          <Star size={11} fill="#1b6b51" color="#1b6b51" />
                          Recomendado
                        </span>
                      )}

                      {/* Radio o Checkbox táctil */}
                      <div
                        style={{
                          width: 20,
                          height: 20,
                          borderRadius: isMultiSelect ? '6px' : '50%',
                          border: isChecked ? '2px solid #1e3a8a' : '2px solid #c5c5d3',
                          backgroundColor: isChecked ? '#1e3a8a' : 'transparent',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                          transition: 'all 0.15s'
                        }}
                      >
                        {isChecked && <Check size={12} color="#ffffff" strokeWidth={3} />}
                      </div>
                    </div>

                    <h4 style={{ fontSize: '1.02rem', fontWeight: 600, color: '#0d1c2f', margin: 0, lineHeight: 1.45 }}>
                      <MarkdownText content={opt.title} inline />
                    </h4>

                    {opt.description && (
                      <div style={{ fontSize: '0.92rem', color: '#334155', margin: 0, lineHeight: 1.55 }}>
                        <MarkdownText content={opt.description} />
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {/* Opción abierta / personalizada si está permitida */}
            {question.allowCustom !== false && (
              <div
                onClick={() => {
                  if (isMultiSelect && draftSelectedIndices.length > 0) {
                    handleConfirmMultiSelect();
                  } else {
                    handleSelectOption('custom');
                  }
                }}
                style={{
                  borderRadius: '12px',
                  border: '1px solid #dde9ff',
                  backgroundColor: '#ffffff',
                  padding: '20px',
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: '10px',
                  position: 'relative',
                  boxShadow: '0 1px 3px rgba(13,28,47,0.03)',
                  transition: 'all 0.15s ease'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = '#1e3a8a';
                  e.currentTarget.style.transform = 'translateY(-1px)';
                  e.currentTarget.style.boxShadow = '0 4px 12px rgba(30,58,138,0.08)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = '#dde9ff';
                  e.currentTarget.style.transform = 'none';
                  e.currentTarget.style.boxShadow = '0 1px 3px rgba(13,28,47,0.03)';
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', minHeight: 22 }}>
                    <div
                      style={{
                        width: 20,
                        height: 20,
                        borderRadius: '50%',
                        border: '2px solid #c5c5d3',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0
                      }}
                    />
                  </div>

                  <h4 style={{ fontSize: '1.02rem', fontWeight: 600, color: '#0d1c2f', margin: 0, lineHeight: 1.45 }}>
                    Otra opción diferente
                  </h4>

                  <p style={{ fontSize: '0.92rem', color: '#334155', margin: 0, lineHeight: 1.55 }}>
                    Describe tu respuesta.
                  </p>
                </div>
              </div>
            )}
          </div>

          {isMultiSelect && draftSelectedIndices.length > 0 && (
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '14px' }}>
              <button
                type="button"
                onClick={handleConfirmMultiSelect}
                disabled={isSaving}
                style={{
                  padding: '9px 18px',
                  backgroundColor: '#1e3a8a',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '10px',
                  fontWeight: 700,
                  fontSize: '0.84rem',
                  cursor: isSaving ? 'wait' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  boxShadow: '0 2px 6px rgba(30,58,138,0.2)'
                }}
              >
                {isSaving ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} strokeWidth={3} />}
                <span>
                  Continuar ({draftSelectedIndices.length}{' '}
                  {draftSelectedIndices.length === 1 ? 'seleccionada' : 'seleccionadas'})
                </span>
              </button>
            </div>
          )}
        </>
      ) : !isEditing ? (
        /* 
          ESTADO 2: VISTA CONSOLIDADA (100% fluida, sin cajas artificiales, texto integrado en un único cuerpo)
        */
        <div style={{ marginTop: '4px', display: 'flex', flexDirection: 'column', gap: '8px', paddingLeft: '4px' }}>
          {isCustomSelected ? (
            <h4 style={{ fontSize: '1.04rem', fontWeight: 600, color: '#1e3a8a', margin: 0, lineHeight: 1.4 }}>
              <MarkdownText content={customText ? customText : 'Definición Personalizada'} inline />
            </h4>
          ) : (
            selectedOptionsList.map((opt, idx) => (
              <div key={idx} style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <h4 style={{ fontSize: '1.04rem', fontWeight: 600, color: '#1e3a8a', margin: 0, lineHeight: 1.4 }}>
                  <MarkdownText content={opt.title} inline />
                </h4>
                {opt.description && (
                  <div style={{ fontSize: '0.94rem', color: '#334155', margin: 0, lineHeight: 1.55 }}>
                    <MarkdownText content={opt.description} />
                  </div>
                )}
              </div>
            ))
          )}

          {/* Comentario / matiz del usuario a continuación como parte del mismo texto fluido */}
          {clarification && clarification.trim() && (
            <div style={{ fontSize: '0.94rem', color: '#334155', margin: 0, lineHeight: 1.55, whiteSpace: 'pre-wrap' }}>
              <MarkdownText content={clarification.trim()} />
            </div>
          )}

          {/* Adjuntos integrados si existen */}
          {attachments.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginTop: '2px' }}>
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
                      border: '1px solid #dde9ff',
                      borderRadius: '8px',
                      padding: isImage ? '4px 8px 4px 4px' : '6px 10px',
                      boxShadow: '0 1px 3px rgba(13,28,47,0.03)',
                      maxWidth: '280px'
                    }}
                  >
                    {isImage ? (
                      <a href={att.url} target="_blank" rel="noreferrer" title="Ver imagen completa">
                        <img
                          src={att.url}
                          alt={att.name}
                          style={{
                            width: '40px',
                            height: '40px',
                            objectFit: 'cover',
                            borderRadius: '6px',
                            border: '1px solid #dde9ff',
                            display: 'block'
                          }}
                        />
                      </a>
                    ) : (
                      <div style={{ width: '32px', height: '32px', borderRadius: '6px', backgroundColor: '#e6eeff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <FileText size={16} color="#1e3a8a" />
                      </div>
                    )}
                    <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
                      <a
                        href={att.url}
                        target="_blank"
                        rel="noreferrer"
                        title={att.name}
                        style={{
                          color: '#0d1c2f',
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
                        <span style={{ fontSize: '0.68rem', color: '#757682' }}>
                          {Math.round(att.size / 1024)} KB
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* 
          ESTADO 3: MODO EDICIÓN ACTIVO (Se muestra al pulsar el lápiz para escribir, dictar, adjuntar o cambiar opción)
        */
        <div
          style={{
            marginTop: '12px',
            borderRadius: '12px',
            border: '1px solid #e2e8f0',
            backgroundColor: '#f8fafc',
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column'
          }}
        >
          {/* Título y descripción de la(s) opción(es) elegida(s) */}
          {!isCustomSelected && selectedOptionsList.length > 0 && (
            <div
              style={{
                padding: '16px 20px 12px 20px',
                backgroundColor: '#ffffff',
                borderBottom: '1px solid #eef2f6',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px'
              }}
            >
              {selectedOptionsList.map((opt, idx) => (
                <div key={idx} style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <h4 style={{ fontSize: '1.04rem', fontWeight: 600, color: '#1e3a8a', margin: 0, lineHeight: 1.4 }}>
                    <MarkdownText content={opt.title} inline />
                  </h4>
                  {opt.description && (
                    <div style={{ fontSize: '0.94rem', color: '#475569', margin: 0, lineHeight: 1.55 }}>
                      <MarkdownText content={opt.description} />
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Cuerpo de edición: Textarea único + botón Listo al lado, Mic, Adjuntos */}
          <div style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '14px', backgroundColor: '#f8fafc' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div style={{ position: 'relative', flex: 1, minWidth: 0 }}>
                <textarea
                  rows={isCustomSelected ? 3 : 2}
                  placeholder={
                    isCustomSelected
                      ? 'Describe tu respuesta aquí... (o arrastra archivos y pega capturas con Ctrl+V)'
                      : 'Escribe aclaración técnica, matiz o condición aquí... (o arrastra archivos y pega capturas con Ctrl+V)'
                  }
                  value={isCustomSelected ? customText : clarification}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (isCustomSelected) {
                      setCustomText(val);
                    } else {
                      setClarification(val);
                    }
                  }}
                  onKeyDown={(e) => {
                    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                      e.preventDefault();
                      e.stopPropagation();
                      handleSaveEdit();
                    }
                  }}
                  style={{
                    width: '100%',
                    padding: '12px 84px 12px 14px',
                    borderRadius: '10px',
                    border: '1px solid #c5c5d3',
                    fontSize: '0.88rem',
                    color: '#0d1c2f',
                    fontFamily: 'inherit',
                    boxSizing: 'border-box',
                    backgroundColor: '#ffffff',
                    minHeight: isCustomSelected ? '84px' : '64px',
                    lineHeight: 1.5,
                    resize: 'vertical',
                    outline: 'none',
                    transition: 'border-color 0.15s'
                  }}
                  onFocus={(e) => (e.target.style.borderColor = '#1e3a8a')}
                  onBlur={(e) => (e.target.style.borderColor = '#c5c5d3')}
                />

                {/* Botones integrados a la derecha del textarea: Micrófono y Adjuntar */}
                <div
                  style={{
                    position: 'absolute',
                    right: '10px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    backgroundColor: '#f1f5f9',
                    padding: '3px',
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0'
                  }}
                >
                  {isSupported && (
                    <button
                      type="button"
                      onClick={() => toggleVoice(isCustomSelected ? 'custom' : 'clarification')}
                      title={
                        isListening && isDictatingTarget === (isCustomSelected ? 'custom' : 'clarification')
                          ? 'Detener dictado'
                          : 'Dictar por voz'
                      }
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        width: '28px',
                        height: '28px',
                        background:
                          isListening && isDictatingTarget === (isCustomSelected ? 'custom' : 'clarification')
                            ? '#ba1a1a'
                            : '#ffffff',
                        color:
                          isListening && isDictatingTarget === (isCustomSelected ? 'custom' : 'clarification')
                            ? '#ffffff'
                            : '#1e3a8a',
                        border: '1px solid #cbd5e1',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        transition: 'all 0.15s'
                      }}
                      onMouseEnter={(e) => {
                        if (!(isListening && isDictatingTarget === (isCustomSelected ? 'custom' : 'clarification'))) {
                          e.currentTarget.style.backgroundColor = '#e2e8f0';
                        }
                      }}
                      onMouseLeave={(e) => {
                        if (!(isListening && isDictatingTarget === (isCustomSelected ? 'custom' : 'clarification'))) {
                          e.currentTarget.style.backgroundColor = '#ffffff';
                        }
                      }}
                    >
                      {isListening && isDictatingTarget === (isCustomSelected ? 'custom' : 'clarification') ? <MicOff size={14} /> : <Mic size={14} />}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploading}
                    title="Adjuntar documento o captura (.png, .pdf, .docx)"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      width: '28px',
                      height: '28px',
                      background: '#ffffff',
                      color: '#1e3a8a',
                      border: '1px solid #cbd5e1',
                      borderRadius: '6px',
                      cursor: isUploading ? 'not-allowed' : 'pointer',
                      transition: 'all 0.15s'
                    }}
                    onMouseEnter={(e) => {
                      if (!isUploading) e.currentTarget.style.backgroundColor = '#e2e8f0';
                    }}
                    onMouseLeave={(e) => {
                      if (!isUploading) e.currentTarget.style.backgroundColor = '#ffffff';
                    }}
                  >
                    {isUploading ? <Loader2 size={14} className="animate-spin text-blue-900" /> : <Paperclip size={14} />}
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

              <button
                type="button"
                onClick={handleSaveEdit}
                disabled={isSaving}
                title="Guardar y terminar edición (Ctrl + Enter)"
                style={{
                  padding: '10px 16px',
                  backgroundColor: '#1e3a8a',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '10px',
                  fontWeight: 700,
                  fontSize: '0.82rem',
                  cursor: isSaving ? 'wait' : 'pointer',
                  opacity: isSaving ? 0.8 : 1,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  flexShrink: 0,
                  boxShadow: '0 2px 6px rgba(30,58,138,0.2)',
                  transition: 'all 0.15s'
                }}
              >
                {isSaving ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} strokeWidth={3} />}
                <span>{isSaving ? 'Guardando...' : 'Listo'}</span>
              </button>
            </div>

            {/* Drag & drop helper indicator cuando se arrastra sobre la tarjeta */}
            {isDragging && (
              <div
                style={{
                  padding: '12px',
                  borderRadius: '8px',
                  border: '2px dashed #1e3a8a',
                  backgroundColor: '#dde9ff',
                  textAlign: 'center',
                  fontSize: '0.82rem',
                  color: '#00236f',
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px'
                }}
              >
                <UploadCloud size={18} />
                <span>Suelta aquí los archivos para adjuntarlos a esta respuesta</span>
              </div>
            )}

            {/* Lista de archivos / capturas adjuntos con Miniaturas */}
            {attachments.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginTop: '2px' }}>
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
                        border: '1px solid #dde9ff',
                        borderRadius: '8px',
                        padding: isImage ? '4px 8px 4px 4px' : '6px 10px',
                        boxShadow: '0 1px 3px rgba(13,28,47,0.03)',
                        maxWidth: '280px',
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
                              border: '1px solid #dde9ff',
                              display: 'block'
                            }}
                          />
                        </a>
                      ) : (
                        <div style={{ width: '32px', height: '32px', borderRadius: '6px', backgroundColor: '#e6eeff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <FileText size={16} color="#1e3a8a" />
                        </div>
                      )}

                      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
                        <a
                          href={att.url}
                          target="_blank"
                          rel="noreferrer"
                          title={att.name}
                          style={{
                            color: '#0d1c2f',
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
                          <span style={{ fontSize: '0.68rem', color: '#757682' }}>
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
                          color: '#757682',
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
      )}
    </div>
  );
};
