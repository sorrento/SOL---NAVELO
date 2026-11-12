import React, { useRef, useEffect } from 'react';
import { Maximize2, Trash2 } from 'lucide-react';
import { PriorityBacklogSwitches } from './PriorityBacklogSwitches';

interface TicketNoteEditorProps {
  inputText: string;
  setInputText: (text: string | ((prev: string) => string)) => void;
  onExpandModal: () => void;
  onSubmit: (e?: React.FormEvent | React.KeyboardEvent) => void;
  isDev: boolean;
  isUrgent: boolean;
  setIsUrgent: (urgent: boolean | ((prev: boolean) => boolean)) => void;
  isBacklog: boolean;
  setIsBacklog: (backlog: boolean | ((prev: boolean) => boolean)) => void;
  disabledSubmit: boolean;
}

export const TicketNoteEditor: React.FC<TicketNoteEditorProps> = ({
  inputText,
  setInputText,
  onExpandModal,
  onSubmit,
  isDev,
  isUrgent,
  setIsUrgent,
  isBacklog,
  setIsBacklog,
  disabledSubmit
}) => {
  const noteTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Auto-ajustar altura del textarea de nota
  useEffect(() => {
    if (noteTextareaRef.current) {
      noteTextareaRef.current.style.height = 'auto';
      const scrollHeight = noteTextareaRef.current.scrollHeight;
      noteTextareaRef.current.style.height = `${Math.min(Math.max(scrollHeight, 80), 320)}px`;
    }
  }, [inputText]);

  return (
    <>
      {/* Text Area */}
      <div style={{ position: 'relative' }}>
        <textarea
          ref={noteTextareaRef}
          className="form-textarea"
          rows={3}
          placeholder="Describe what is happening or use the voice dictation above. AI will infer the title, category, and priority..."
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          onPaste={(e) => {
            if (e.clipboardData) {
              const pastedText = e.clipboardData.getData('text');
              if (pastedText) {
                const lineCount = (pastedText.match(/\n/g) || []).length + 1;
                if (pastedText.length > 500 || lineCount > 6) {
                  onExpandModal();
                }
              }
            }
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
              e.preventDefault();
              if (!disabledSubmit) {
                onSubmit(e);
              }
            }
          }}
          style={{ width: '100%', resize: 'none', minHeight: '80px', maxHeight: '320px', overflowY: 'auto', paddingRight: '4.5rem' }}
        />

        <div style={{ position: 'absolute', top: '8px', right: '8px', display: 'flex', alignItems: 'center', gap: '4px' }}>
          <button
            type="button"
            onClick={onExpandModal}
            title="Expandir a pantalla completa"
            style={{
              background: 'none',
              border: 'none',
              color: '#94a3b8',
              cursor: 'pointer',
              padding: '4px',
              borderRadius: '4px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'color 0.15s'
            }}
            onMouseEnter={(e) => (e.currentTarget.style.color = '#0284c7')}
            onMouseLeave={(e) => (e.currentTarget.style.color = '#94a3b8')}
          >
            <Maximize2 size={15} />
          </button>

          {inputText && (
            <button
              type="button"
              onClick={() => setInputText('')}
              title="Clear text"
              style={{
                background: 'none',
                border: 'none',
                color: '#94a3b8',
                cursor: 'pointer',
                padding: '4px',
                borderRadius: '4px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'color 0.15s'
              }}
              onMouseEnter={(e) => (e.currentTarget.style.color = '#ef4444')}
              onMouseLeave={(e) => (e.currentTarget.style.color = '#94a3b8')}
            >
              <Trash2 size={14} />
            </button>
          )}
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '-0.35rem', marginBottom: '0.1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
        <PriorityBacklogSwitches
          isDev={isDev}
          isUrgent={isUrgent}
          setIsUrgent={setIsUrgent}
          isBacklog={isBacklog}
          setIsBacklog={setIsBacklog}
        />

        <span style={{ fontSize: '0.68rem', color: '#94a3b8', userSelect: 'none', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
          Press <kbd style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '3px', padding: '0px 4px', fontSize: '0.65rem', color: '#94a3b8', fontFamily: 'inherit' }}>Ctrl</kbd> + <kbd style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '3px', padding: '0px 4px', fontSize: '0.65rem', color: '#94a3b8', fontFamily: 'inherit' }}>Enter</kbd> to submit
        </span>
      </div>
    </>
  );
};

