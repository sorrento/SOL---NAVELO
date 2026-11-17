import React, { useState } from 'react';
import { Questionnaire } from '../../types/questionnaire';
import { questionnaireService } from '../../services/questionnaireService';
import {
  X,
  Copy,
  ExternalLink,
  Check,
  Bot,
  FileText,
  Clock,
  Calendar,
  Layers,
  Paperclip,
  CheckCircle2
} from 'lucide-react';
import { useToast } from '../../context/ToastContext';

interface QuestionnaireDetailModalProps {
  questionnaire: Questionnaire | null;
  onClose: () => void;
}

export const QuestionnaireDetailModal: React.FC<QuestionnaireDetailModalProps> = ({
  questionnaire,
  onClose
}) => {
  const { toast } = useToast();
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedAi, setCopiedAi] = useState(false);

  if (!questionnaire) return null;

  const publicUrl = `${window.location.origin}${window.location.pathname}?dudas=${questionnaire.token}`;

  const handleCopyLink = () => {
    navigator.clipboard.writeText(publicUrl);
    setCopiedLink(true);
    toast.success('Enlace para el cliente copiado al portapapeles');
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleCopyForAi = () => {
    const md = questionnaireService.exportAnswersToMarkdown(questionnaire);
    navigator.clipboard.writeText(md);
    setCopiedAi(true);
    toast.ai('Respuestas en formato Markdown copiadas para la IA', 'Copiado para IA');
    setTimeout(() => setCopiedAi(false), 2000);
  };

  const totalQuestions = questionnaire.questions.length;
  const answeredCount = questionnaire.questions.filter((q) => {
    const ans = questionnaire.answers?.[String(q.id)];
    if (!ans) return false;
    return ans.selectedOptionIndex !== undefined && ans.selectedOptionIndex !== null || !!ans.customText;
  }).length;
  const progressPercent = Math.round((answeredCount / (totalQuestions || 1)) * 100);

  // Agrupadas por categoría
  const categories = Array.from(new Set(questionnaire.questions.map((q) => q.category)));

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.65)',
        backdropFilter: 'blur(4px)',
        zIndex: 9999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1.5rem'
      }}
    >
      <div
        style={{
          backgroundColor: '#ffffff',
          borderRadius: '16px',
          width: '100%',
          maxWidth: '900px',
          maxHeight: '92vh',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
          overflow: 'hidden'
        }}
      >
        {/* Cabecera */}
        <div
          style={{
            padding: '1.25rem 1.5rem',
            borderBottom: '1px solid #e2e8f0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: '#ffffff'
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '0.8rem', fontWeight: 800, color: '#2563eb', backgroundColor: '#eff6ff', padding: '2px 8px', borderRadius: '6px' }}>
                {questionnaire.company}
              </span>
              <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                {questionnaire.title}
              </h2>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginTop: '6px', fontSize: '0.8rem', color: '#64748b' }}>
              <span>Progreso: <strong>{answeredCount}/{totalQuestions}</strong> ({progressPercent}%)</span>
              <span>Actualizado: {new Date(questionnaire.updatedAt).toLocaleString()}</span>
              {questionnaire.status === 'completed' && (
                <span style={{ display: 'flex', alignItems: 'center', gap: '4px', color: '#059669', fontWeight: 700 }}>
                  <CheckCircle2 size={14} /> Completado por el cliente
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b', padding: '4px' }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Acciones Rápidas (Copiar enlace y Copiar para IA) */}
        <div
          style={{
            padding: '0.75rem 1.5rem',
            backgroundColor: '#f8fafc',
            borderBottom: '1px solid #e2e8f0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            flexWrap: 'wrap'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: '300px', flex: 1 }}>
            <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#475569' }}>Enlace público:</span>
            <input
              type="text"
              readOnly
              value={publicUrl}
              style={{
                flex: 1,
                fontSize: '0.78rem',
                padding: '4px 8px',
                borderRadius: '6px',
                border: '1px solid #cbd5e1',
                backgroundColor: '#ffffff',
                color: '#334155'
              }}
            />
            <button
              type="button"
              onClick={handleCopyLink}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
                padding: '5px 10px',
                borderRadius: '6px',
                border: '1px solid #cbd5e1',
                backgroundColor: '#ffffff',
                fontSize: '0.78rem',
                fontWeight: 600,
                color: '#1e293b',
                cursor: 'pointer'
              }}
            >
              {copiedLink ? <Check size={14} color="#059669" /> : <Copy size={14} />}
              {copiedLink ? 'Copiado' : 'Copiar enlace'}
            </button>
            <a
              href={publicUrl}
              target="_blank"
              rel="noreferrer"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
                padding: '5px 10px',
                borderRadius: '6px',
                border: '1px solid #cbd5e1',
                backgroundColor: '#ffffff',
                fontSize: '0.78rem',
                fontWeight: 600,
                color: '#2563eb',
                textDecoration: 'none'
              }}
            >
              <ExternalLink size={14} /> Abrir
            </a>
          </div>

          <button
            type="button"
            onClick={handleCopyForAi}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '6px 14px',
              borderRadius: '8px',
              border: 'none',
              backgroundColor: '#10b981',
              color: '#ffffff',
              fontSize: '0.82rem',
              fontWeight: 700,
              cursor: 'pointer',
              boxShadow: '0 2px 4px rgba(16,185,129,0.2)'
            }}
          >
            {copiedAi ? <Check size={15} /> : <Bot size={15} />}
            {copiedAi ? 'Copiado al portapapeles' : 'Copiar Respuestas para IA'}
          </button>
        </div>

        {/* Lista de Respuestas */}
        <div style={{ padding: '1.5rem', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '24px' }}>
          {categories.map((cat) => {
            const catQuestions = questionnaire.questions.filter((q) => q.category === cat);
            return (
              <div key={cat} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <h3 style={{ fontSize: '0.95rem', fontWeight: 800, color: '#334155', borderBottom: '2px solid #e2e8f0', paddingBottom: '4px' }}>
                  {cat}
                </h3>

                {catQuestions.map((q) => {
                  const qKey = String(q.id);
                  const ans = questionnaire.answers?.[qKey];
                  const hasAnswer = ans && (ans.selectedOptionIndex !== undefined && ans.selectedOptionIndex !== null || !!ans.customText);
                  const globalIdx = questionnaire.questions.indexOf(q) + 1;

                  let selectedTitle = 'Sin respuesta';
                  let selectedDesc = '';

                  const multiIndices =
                    ans?.selectedOptionIndices && ans.selectedOptionIndices.length > 0
                      ? ans.selectedOptionIndices
                      : typeof ans?.selectedOptionIndex === 'number'
                      ? [ans.selectedOptionIndex]
                      : [];
                  const multiOpts = multiIndices.map((idx) => q.options[idx]).filter(Boolean);

                  if (multiOpts.length > 0) {
                    selectedTitle = multiOpts.map((o) => o.title).join(' + ');
                    selectedDesc = multiOpts
                      .map((o) => o.description)
                      .filter(Boolean)
                      .join('\n\n');
                    if (ans?.selectedOptionIndex === 'custom' || (ans?.customText && ans.customText.trim())) {
                      selectedTitle += ` + [Personalizada] ${ans.customText || ''}`;
                    }
                  } else if (ans?.selectedOptionIndex === 'custom') {
                    selectedTitle = `[Personalizada] ${ans.customText || 'Sin detalle'}`;
                  }

                  return (
                    <div
                      key={q.id}
                      style={{
                        borderRadius: '10px',
                        border: '1px solid #e2e8f0',
                        backgroundColor: hasAnswer ? '#ffffff' : '#f8fafc',
                        padding: '14px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '6px'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '8px' }}>
                        <span style={{ fontSize: '0.9rem', fontWeight: 700, color: '#0f172a' }}>
                          [{globalIdx}/{totalQuestions}] {q.question}
                        </span>
                        {hasAnswer ? (
                          <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#059669', backgroundColor: '#ecfdf5', padding: '2px 6px', borderRadius: '4px' }}>
                            Respondida
                          </span>
                        ) : (
                          <span style={{ fontSize: '0.72rem', color: '#94a3b8', backgroundColor: '#f1f5f9', padding: '2px 6px', borderRadius: '4px' }}>
                            Pendiente
                          </span>
                        )}
                      </div>

                      {/* Opción elegida */}
                      {hasAnswer ? (
                        <div style={{ backgroundColor: '#eff6ff', borderRadius: '8px', padding: '8px 12px', border: '1px solid #bfdbfe' }}>
                          <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#1d4ed8' }}>
                            {selectedTitle}
                          </div>
                          {selectedDesc && (
                            <div style={{ fontSize: '0.78rem', color: '#475569', marginTop: '2px' }}>
                              {selectedDesc}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div style={{ fontSize: '0.82rem', color: '#94a3b8', fontStyle: 'italic' }}>
                          El cliente todavía no ha contestado esta pregunta.
                        </div>
                      )}

                      {/* Aclaración adicional */}
                      {ans?.clarification && (
                        <div style={{ marginTop: '4px', fontSize: '0.82rem', color: '#334155', backgroundColor: '#f8fafc', padding: '6px 10px', borderRadius: '6px', borderLeft: '3px solid #2563eb' }}>
                          <strong>Aclaración / Notas:</strong> {ans.clarification}
                        </div>
                      )}

                      {/* Adjuntos */}
                      {ans?.attachments && ans.attachments.length > 0 && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginTop: '4px' }}>
                          {ans.attachments.map((att) => (
                            <a
                              key={att.id}
                              href={att.url}
                              target="_blank"
                              rel="noreferrer"
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '4px',
                                fontSize: '0.75rem',
                                color: '#2563eb',
                                backgroundColor: '#ffffff',
                                border: '1px solid #cbd5e1',
                                padding: '3px 8px',
                                borderRadius: '6px',
                                textDecoration: 'none'
                              }}
                            >
                              <Paperclip size={12} />
                              <span>{att.name}</span>
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

