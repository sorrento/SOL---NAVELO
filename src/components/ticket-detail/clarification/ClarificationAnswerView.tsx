import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { CheckCircle2, Clock, FileText, HelpCircle, Terminal } from 'lucide-react';
import { ClarificationRequest } from '../../../types/ticket';
import { formatMarkdownArrows } from '../../../utils/markdownUtils';

interface ClarificationAnswerViewProps {
  activeClarification: ClarificationRequest;
  currentMode: 'answer' | 'view';
  answers: Record<string, string>;
  setAnswers: (val: Record<string, string>) => void;
  userGeneralNote: string;
  setUserGeneralNote: (val: string) => void;
  submitting: boolean;
  onSubmit: (e: React.FormEvent) => void;
}

export const ClarificationAnswerView: React.FC<ClarificationAnswerViewProps> = ({
  activeClarification,
  currentMode,
  answers,
  setAnswers,
  userGeneralNote,
  setUserGeneralNote,
  submitting,
  onSubmit
}) => {
  return (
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
                {activeClarification.devName}{' '}
                {activeClarification.devEmail && (
                  <span style={{ fontWeight: 400, color: '#64748b' }}>({activeClarification.devEmail})</span>
                )}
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
          onSubmit={onSubmit}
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
                  onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })}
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
  );
};
