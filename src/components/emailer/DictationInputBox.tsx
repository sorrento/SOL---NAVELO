import React from 'react';
import { Mic, MicOff, Sparkles, Trash2, Volume2, FileText, ArrowRight } from 'lucide-react';
import { useVoiceDictation } from '../../hooks/useVoiceDictation';

interface DictationInputBoxProps {
  value: string;
  onChange: (val: string) => void;
  onGenerateAI: () => void;
  generating: boolean;
  onClear: () => void;
  hasPreviousReport?: boolean;
  onLoadPreviousReport?: () => void;
}

export const DictationInputBox: React.FC<DictationInputBoxProps> = ({
  value,
  onChange,
  onGenerateAI,
  generating,
  onClear,
  hasPreviousReport,
  onLoadPreviousReport
}) => {
  const { isListening, toggleDictation, isSupported } = useVoiceDictation({
    lang: 'es-CL',
    onTranscriptUpdate: (text) => {
      onChange(text);
    }
  });

  return (
    <div style={{
      backgroundColor: '#ffffff',
      borderRadius: '12px',
      border: '1px solid #e2e8f0',
      padding: '1.25rem',
      boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.05)',
      display: 'flex',
      flexDirection: 'column',
      gap: '0.85rem'
    }}>
      {/* Header Bar */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <div style={{
            width: '28px',
            height: '28px',
            borderRadius: '6px',
            backgroundColor: '#e0f2fe',
            color: '#0284c7',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}>
            <FileText size={16} />
          </div>
          <div>
            <span style={{ fontSize: '0.9rem', fontWeight: 800, color: '#0f172a' }}>
              Notas / Dictado para el Reporte
            </span>
            <span style={{ fontSize: '0.72rem', color: '#64748b', display: 'block' }}>
              Habla o escribe apuntes rápidos. La IA estructurará las 8 secciones oficiales.
            </span>
          </div>
        </div>

        {/* Action Controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          {hasPreviousReport && onLoadPreviousReport && (
            <button
              type="button"
              onClick={onLoadPreviousReport}
              title="Cargar contexto del último reporte"
              style={{
                fontSize: '0.75rem',
                fontWeight: 700,
                color: '#475569',
                backgroundColor: '#f1f5f9',
                border: '1px solid #cbd5e1',
                padding: '0.35rem 0.65rem',
                borderRadius: '6px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '4px'
              }}
            >
              🔄 Cargar Anterior
            </button>
          )}

          {/* Voice Dictation Button */}
          {isSupported && (
            <button
              type="button"
              onClick={() => toggleDictation(value)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
                padding: '0.4rem 0.85rem',
                borderRadius: '8px',
                border: 'none',
                fontWeight: 700,
                fontSize: '0.8rem',
                cursor: 'pointer',
                backgroundColor: isListening ? '#fee2e2' : '#f0fdf4',
                color: isListening ? '#b91c1c' : '#166534',
                borderWidth: '1px',
                borderStyle: 'solid',
                borderColor: isListening ? '#fca5a5' : '#bbf7d0',
                transition: 'all 0.2s'
              }}
            >
              {isListening ? (
                <>
                  <span style={{
                    width: '8px',
                    height: '8px',
                    borderRadius: '50%',
                    backgroundColor: '#dc2626',
                    animation: 'pulse 1s infinite'
                  }} />
                  <MicOff size={15} /> Detener Dictado
                </>
              ) : (
                <>
                  <Mic size={15} /> Iniciar Dictado por Voz
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Text Area */}
      <div style={{ position: 'relative' }}>
        <textarea
          rows={5}
          placeholder="Dicta o escribe aquí: avances de la semana, compromisos con el cliente, si hay algún bloqueo técnico o retraso, próximos pasos..."
          value={value}
          onChange={(e) => onChange(e.target.value)}
          style={{
            width: '100%',
            padding: '0.85rem',
            borderRadius: '10px',
            border: isListening ? '2px solid #ef4444' : '1px solid #cbd5e1',
            fontSize: '0.875rem',
            lineHeight: 1.6,
            color: '#1e293b',
            outline: 'none',
            resize: 'vertical',
            backgroundColor: isListening ? '#fffafa' : '#ffffff',
            transition: 'border 0.2s, background 0.2s'
          }}
        />

        {value.length > 0 && (
          <button
            type="button"
            onClick={onClear}
            title="Limpiar texto"
            style={{
              position: 'absolute',
              top: '8px',
              right: '8px',
              background: 'rgba(241, 245, 249, 0.85)',
              border: '1px solid #e2e8f0',
              borderRadius: '6px',
              padding: '3px 6px',
              color: '#64748b',
              cursor: 'pointer',
              fontSize: '0.72rem',
              display: 'flex',
              alignItems: 'center',
              gap: '3px'
            }}
          >
            <Trash2 size={12} /> Limpiar
          </button>
        )}
      </div>

      {/* Generate AI Button */}
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <button
          type="button"
          disabled={generating || !value.trim()}
          onClick={onGenerateAI}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            padding: '0.65rem 1.4rem',
            borderRadius: '8px',
            border: 'none',
            fontWeight: 800,
            fontSize: '0.88rem',
            color: '#ffffff',
            background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
            boxShadow: '0 4px 6px -1px rgba(2, 132, 199, 0.3)',
            cursor: value.trim() && !generating ? 'pointer' : 'not-allowed',
            opacity: value.trim() && !generating ? 1 : 0.6,
            transition: 'all 0.15s ease'
          }}
        >
          <Sparkles size={16} />
          {generating ? 'Estructurando con IA...' : 'Generar Reporte con IA'}
          <ArrowRight size={16} />
        </button>
      </div>

      <style>{`
        @keyframes pulse {
          0% { transform: scale(0.95); opacity: 0.8; }
          50% { transform: scale(1.15); opacity: 1; }
          100% { transform: scale(0.95); opacity: 0.8; }
        }
      `}</style>
    </div>
  );
};
