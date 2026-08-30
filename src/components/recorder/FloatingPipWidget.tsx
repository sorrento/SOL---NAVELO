import React from 'react';
import ReactDOM from 'react-dom';
import { Play, Square, Mic, CheckCircle2, RotateCcw, Sparkles, Video, User } from 'lucide-react';

import { useAuth } from '../../context/AuthContext';
import { RecorderResult } from '../../hooks/useScreenRecorder';

interface FloatingPipWidgetProps {
  pipWindow: Window;
  recorderState: 'idle' | 'recording' | 'paused' | 'stopped';
  elapsed: number;
  remaining: number;
  progress: number;
  volume: number;
  recordedResult: RecorderResult | null;
  hasStream: boolean;
  streamTrackLabel?: string;
  onSelectScreen?: () => Promise<boolean>;
  onStartRecord: () => void;
  onStopRecord: () => void;
  onResetRecord: () => void;
  onQuickSave: () => Promise<void>;
}

export const FloatingPipWidget: React.FC<FloatingPipWidgetProps> = ({
  pipWindow,
  recorderState,
  remaining,
  progress,
  volume,
  recordedResult,
  hasStream,
  streamTrackLabel,
  onSelectScreen,
  onStartRecord,
  onStopRecord,
  onResetRecord,
  onQuickSave
}) => {
  const { currentUser } = useAuth();
  const [saving, setSaving] = React.useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      await onQuickSave();
      onResetRecord();
    } finally {
      setSaving(false);
    }
  };

  return ReactDOM.createPortal(
    <div style={{
      padding: '12px',
      backgroundColor: '#0f172a',
      color: '#f8fafc',
      fontFamily: 'system-ui, -apple-system, sans-serif',
      height: '100vh',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'space-between',
      boxSizing: 'border-box'
    }}>
      {/* Header flotante */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
          <h4 style={{ margin: 0, fontSize: '0.85rem', fontWeight: 800, color: 'white', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <Video size={14} color="#38bdf8" /> Control Flotante
          </h4>
          <span style={{
            fontSize: '0.65rem',
            fontWeight: 700,
            color: recorderState === 'recording' ? '#dc2626' : hasStream ? '#16a34a' : '#64748b'
          }}>
            {recorderState === 'recording' ? 'GRABANDO' : hasStream ? 'VINCULADO' : 'LISTO'}
          </span>

        </div>

        {/* Indicador de Estado */}
        <div style={{
          backgroundColor: '#1e293b',
          borderRadius: '6px',
          padding: '0.4rem',
          fontSize: '0.7rem',
          color: '#94a3b8',
          display: 'flex',
          alignItems: 'center',
          gap: '0.35rem',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap'
        }}>
          {hasStream ? <CheckCircle2 size={12} color="#16a34a" /> : <Video size={12} color="#64748b" />}
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {hasStream && streamTrackLabel ? `🖥️ ${streamTrackLabel}` : hasStream ? 'Pantalla lista para capturar (10s max)' : 'Grabará pantalla con audio'}
          </span>
        </div>

      {/* Contenido según estado */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '8px 0' }}>
        {recorderState === 'idle' && (
          <div style={{ textAlign: 'center' }}>
            {!hasStream ? (
              <div>
                <button
                  onClick={onSelectScreen}
                  style={{
                    width: '100%',
                    padding: '11px',
                    backgroundColor: '#0284c7',
                    color: 'white',
                    border: 'none',
                    borderRadius: '8px',
                    fontWeight: 800,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px',
                    fontSize: '13px',
                    boxShadow: '0 4px 12px rgba(2, 132, 199, 0.35)'
                  }}
                >
                  <Video size={16} /> 1️⃣ Seleccionar Pantalla
                </button>
                <div style={{ fontSize: '10px', color: '#94a3b8', marginTop: '6px' }}>
                  Elige la pestaña donde ocurre el error
                </div>
              </div>
            ) : (
              <div>
                <button
                  onClick={onStartRecord}
                  style={{
                    width: '100%',
                    padding: '11px',
                    backgroundColor: '#ef4444',
                    color: 'white',
                    border: 'none',
                    borderRadius: '8px',
                    fontWeight: 800,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px',
                    fontSize: '13px',
                    boxShadow: '0 4px 12px rgba(239, 68, 68, 0.35)'
                  }}
                >
                  <Play size={15} fill="white" /> 2️⃣ Empezar Grabación (10s)
                </button>
                <div style={{ fontSize: '10px', color: '#94a3b8', marginTop: '6px' }}>
                  Pulsa cuando estés en el punto exacto del error
                </div>
              </div>
            )}
          </div>
        )}

        {recorderState === 'recording' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
              <span style={{ fontSize: '12px', color: '#ef4444', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '4px' }}>
                <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#ef4444', display: 'inline-block' }}></span>
                GRABANDO
              </span>
              <span style={{ fontSize: '14px', fontWeight: 'bold', color: '#f8fafc' }}>
                {remaining.toFixed(1)}s
              </span>
            </div>

            <div style={{ width: '100%', height: '6px', backgroundColor: '#334155', borderRadius: '3px', overflow: 'hidden', marginBottom: '6px' }}>
              <div style={{ width: `${progress}%`, height: '100%', backgroundColor: '#ef4444', transition: 'width 0.1s linear' }}></div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '4px', marginBottom: '10px' }}>
              <Mic size={12} color="#94a3b8" />
              <div style={{ flex: 1, height: '4px', backgroundColor: '#334155', borderRadius: '2px', overflow: 'hidden' }}>
                <div style={{ width: `${volume}%`, height: '100%', backgroundColor: '#10b981' }}></div>
              </div>
            </div>

            <button
              onClick={onStopRecord}
              style={{
                width: '100%',
                padding: '8px',
                backgroundColor: '#dc2626',
                color: 'white',
                border: 'none',
                borderRadius: '6px',
                fontWeight: 'bold',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                fontSize: '12px'
              }}
            >
              <Square size={14} fill="white" /> Parar y Guardar Clip
            </button>
          </div>
        )}

        {recorderState === 'stopped' && recordedResult && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '11px', color: '#10b981' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <CheckCircle2 size={12} /> Clip listo ({recordedResult.duration.toFixed(1)}s)
              </span>
              <button
                type="button"
                onClick={onResetRecord}
                style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', fontSize: '11px', display: 'flex', alignItems: 'center', gap: '2px' }}
              >
                <RotateCcw size={10} /> Repetir
              </button>
            </div>

            <button
              onClick={handleSave}
              disabled={saving}
              style={{
                width: '100%',
                padding: '10px',
                background: 'linear-gradient(135deg, #0284c7 0%, #4f46e5 100%)',
                color: 'white',
                border: 'none',
                borderRadius: '8px',
                fontWeight: 800,
                cursor: 'pointer',
                fontSize: '13px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                boxShadow: '0 4px 12px rgba(2, 132, 199, 0.35)'
              }}
            >
              <Sparkles size={15} />
              🚀 Guardar y Grabar Otro
            </button>
            <div style={{ fontSize: '10px', color: '#94a3b8', textAlign: 'center' }}>
              Se procesa en segundo plano para no interrumpirte
            </div>
          </div>
        )}
      </div>

      <div style={{ fontSize: '9px', color: '#64748b', textAlign: 'center' }}>
        Ventana flotante Always-on-Top activa
      </div>
    </div>,
    pipWindow.document.body
  );
};
