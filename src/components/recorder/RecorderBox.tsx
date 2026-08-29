import React, { useState } from 'react';
import { Play, Square, RotateCcw, Trash2, Download, Mic, Video, CheckCircle2 } from 'lucide-react';
import { RecorderResult } from '../../hooks/useScreenRecorder';

interface RecorderBoxProps {
  state: 'idle' | 'recording' | 'paused' | 'stopped';
  remaining: number;
  progress: number;
  volume: number;
  hasStream: boolean;
  recordedResult: RecorderResult | null;
  onStartRecord: (withMic: boolean) => void;
  onStopRecord: () => void;
  onResetRecord: () => void;
  onOpenPip: () => void;
  isPipOpen: boolean;
}

export const RecorderBox: React.FC<RecorderBoxProps> = ({
  state,
  remaining,
  progress,
  volume,
  hasStream,
  recordedResult,
  onStartRecord,
  onStopRecord,
  onResetRecord,
  onOpenPip,
  isPipOpen
}) => {
  const [useMic, setUseMic] = useState(true);

  return (
    <div style={{
      border: '2px dashed var(--border)',
      borderRadius: 'var(--radius)',
      padding: '1.25rem',
      backgroundColor: state === 'recording' ? '#fff1f2' : '#f8fafc',
      borderColor: state === 'recording' ? 'var(--danger)' : 'var(--border)',
      transition: 'all 0.2s ease',
      marginBottom: '1.25rem'
    }}>
      {/* Estado Idle */}
      {state === 'idle' && (
        <div style={{ textAlign: 'center' }}>
          <div style={{ display: 'inline-flex', padding: '0.75rem', borderRadius: '50%', backgroundColor: '#e0f2fe', color: 'var(--primary)', marginBottom: '0.75rem' }}>
            <Video size={28} />
          </div>
          <h4 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: '0.25rem' }}>
            {hasStream ? '🟢 Pantalla vinculada lista' : 'Grabación con Control Flotante (10s)'}
          </h4>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '1rem' }}>
            Abre la mini-ventana que se queda fija sobre cualquier programa o pestaña para grabar la pantalla.
          </p>

          <button
            type="button"
            className="btn btn-pip"
            onClick={onOpenPip}
            style={{
              padding: '0.75rem 1.5rem',
              fontSize: '0.95rem',
              fontWeight: 800,
              width: '100%',
              maxWidth: '320px',
              margin: '0 auto',
              boxShadow: '0 4px 12px rgba(124, 58, 237, 0.25)'
            }}
          >
            <span>🪟</span> {isPipOpen ? 'Control Flotante Abierto' : 'Abrir Control Flotante'}
          </button>
        </div>
      )}


      {/* Estado Recording */}
      {state === 'recording' && (
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--danger)', fontWeight: 700, fontSize: '0.9rem' }}>
              <span style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: 'var(--danger)', display: 'inline-block', animation: 'pulse 1s infinite' }}></span>
              GRABANDO EVIDENCIA
            </div>
            <div style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--text-main)' }}>
              {remaining.toFixed(1)}s
            </div>
          </div>

          {/* Barra de progreso */}
          <div style={{ width: '100%', height: '8px', backgroundColor: '#e2e8f0', borderRadius: '4px', overflow: 'hidden', marginBottom: '0.75rem' }}>
            <div style={{ width: `${progress}%`, height: '100%', backgroundColor: 'var(--danger)', transition: 'width 0.1s linear' }}></div>
          </div>

          {/* Vúmetro */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
            <Mic size={14} color="var(--text-muted)" />
            <div style={{ flex: 1, height: '6px', backgroundColor: '#e2e8f0', borderRadius: '3px', overflow: 'hidden' }}>
              <div style={{ width: `${volume}%`, height: '100%', backgroundColor: 'var(--success)' }}></div>
            </div>
          </div>

          <button
            type="button"
            className="btn btn-danger"
            onClick={onStopRecord}
            style={{ width: '100%', padding: '0.65rem' }}
          >
            <Square size={16} fill="white" /> Parar y Guardar Clip
          </button>
        </div>
      )}

      {/* Estado Stopped / Preview */}
      {state === 'stopped' && recordedResult && (
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--success)', fontWeight: 700, fontSize: '0.9rem' }}>
              <CheckCircle2 size={16} /> Clip de evidencia listo ({recordedResult.duration.toFixed(1)}s - {(recordedResult.size / 1024).toFixed(0)} KB)
            </div>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={onResetRecord}
                style={{ padding: '0.35rem 0.65rem', fontSize: '0.75rem' }}
                title="Volver a grabar"
              >
                <RotateCcw size={12} /> Repetir
              </button>
            </div>
          </div>

          <video
            src={recordedResult.url}
            controls
            style={{
              width: '100%',
              maxHeight: '220px',
              backgroundColor: '#000',
              borderRadius: '8px',
              marginBottom: '0.75rem'
            }}
          />
        </div>
      )}
    </div>
  );
};
