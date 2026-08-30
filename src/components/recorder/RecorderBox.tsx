import React, { useState } from 'react';
import { Play, Square, RotateCcw, Trash2, Download, Mic, Video, CheckCircle2 } from 'lucide-react';
import { RecorderResult } from '../../hooks/useScreenRecorder';

interface RecorderBoxProps {
  state: 'idle' | 'recording' | 'paused' | 'stopped';
  remaining: number;
  progress: number;
  volume: number;
  hasStream: boolean;
  streamTrackLabel?: string;
  recordedResult: RecorderResult | null;
  onSelectScreen?: () => Promise<boolean>;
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
  streamTrackLabel,
  recordedResult,
  onSelectScreen,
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
          <div style={{ display: 'inline-flex', padding: '0.75rem', borderRadius: '50%', backgroundColor: hasStream ? '#ecfdf5' : '#e0f2fe', color: hasStream ? '#059669' : 'var(--primary)', marginBottom: '0.75rem' }}>
            <Video size={28} />
          </div>
          <h4 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: '0.25rem' }}>
            {hasStream ? '🟢 Pantalla lista para capturar' : 'Grabación con Control Flotante (10s)'}
          </h4>
          {hasStream && streamTrackLabel && (
            <div style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              backgroundColor: '#ecfdf5',
              border: '1px solid #a7f3d0',
              color: '#065f46',
              padding: '0.25rem 0.65rem',
              borderRadius: '20px',
              fontSize: '0.75rem',
              fontWeight: 600,
              marginBottom: '0.75rem',
              maxWidth: '90%',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap'
            }}>
              🖥️ {streamTrackLabel}
            </div>
          )}
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '1.25rem' }}>
            {hasStream 
              ? 'Pestaña vinculada. Abre la mini-ventana que se queda fija sobre ella para grabar en el momento exacto.'
              : 'Paso 1: Selecciona la pestaña donde ocurre la incidencia para vincularla.'}
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', maxWidth: '320px', margin: '0 auto' }}>
            {!hasStream ? (
              <button
                type="button"
                className="btn btn-primary"
                onClick={onSelectScreen}
                style={{
                  padding: '0.75rem 1.25rem',
                  fontSize: '0.95rem',
                  fontWeight: 800,
                  width: '100%',
                  background: 'linear-gradient(135deg, #0284c7 0%, #2563eb 100%)',
                  boxShadow: '0 4px 12px rgba(2, 132, 199, 0.25)'
                }}
              >
                <span>🖥️</span> Vincular Pantalla y Abrir Flotante
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className="btn btn-pip"
                  onClick={onOpenPip}
                  style={{
                    padding: '0.75rem 1.25rem',
                    fontSize: '0.95rem',
                    fontWeight: 800,
                    width: '100%',
                    boxShadow: '0 4px 12px rgba(124, 58, 237, 0.25)'
                  }}
                >
                  <span>🪟</span> {isPipOpen ? 'Control Flotante Abierto' : '2️⃣ Abrir Control Flotante'}
                </button>
                <button
                  type="button"
                  onClick={onSelectScreen}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--text-muted)',
                    fontSize: '0.75rem',
                    cursor: 'pointer',
                    textDecoration: 'underline',
                    padding: '4px'
                  }}
                >
                  Cambiar de pestaña vinculada
                </button>
              </>
            )}
          </div>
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
