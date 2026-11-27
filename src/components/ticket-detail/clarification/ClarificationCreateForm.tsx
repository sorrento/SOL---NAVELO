import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Edit3, Eye, FileText, HelpCircle, ListPlus, Plus, Send, Trash2, Undo2 } from 'lucide-react';
import { formatMarkdownArrows } from '../../../utils/markdownUtils';

interface ClarificationCreateFormProps {
  understanding: string;
  setUnderstanding: (val: string) => void;
  questions: string[];
  activeTab: 'write' | 'preview';
  setActiveTab: (tab: 'write' | 'preview') => void;
  submitting: boolean;
  hasExtractionBackup: boolean;
  onUndoExtraction: () => void;
  onExtractQuestions: () => void;
  onAddQuestion: () => void;
  onRemoveQuestion: (index: number) => void;
  onQuestionChange: (index: number, val: string) => void;
  onSubmit: (e: React.FormEvent) => void;
}

export const ClarificationCreateForm: React.FC<ClarificationCreateFormProps> = ({
  understanding,
  setUnderstanding,
  questions,
  activeTab,
  setActiveTab,
  submitting,
  hasExtractionBackup,
  onUndoExtraction,
  onExtractQuestions,
  onAddQuestion,
  onRemoveQuestion,
  onQuestionChange,
  onSubmit
}) => {
  return (
    <form
      onSubmit={onSubmit}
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

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            {hasExtractionBackup && (
              <button
                type="button"
                onClick={onUndoExtraction}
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
              onClick={onExtractQuestions}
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
            onClick={onAddQuestion}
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
                <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#d97706' }}>
                  Pregunta #{idx + 1}
                </span>

                {questions.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onRemoveQuestion(idx)}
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
                onChange={(e) => onQuestionChange(idx, e.target.value)}
                placeholder="Ej: ¿El caso solo aplica para LNG Seattle o también para otros suppliers?"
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
  );
};
