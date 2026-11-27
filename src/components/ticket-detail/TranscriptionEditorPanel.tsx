import React from 'react';
import { FileCode, FileText } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { formatMarkdownArrows } from '../../utils/markdownUtils';

interface TranscriptionEditorPanelProps {
  text: string;
  showPreview: boolean;
  textareaRef: React.RefObject<HTMLTextAreaElement>;
  onChangeText: (value: string) => void;
  onTogglePreview: () => void;
}

export const TranscriptionEditorPanel: React.FC<TranscriptionEditorPanelProps> = ({
  text,
  showPreview,
  textareaRef,
  onChangeText,
  onTogglePreview
}) => (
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
        onClick={onTogglePreview}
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
          onChange={(e) => onChangeText(e.target.value)}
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
);
