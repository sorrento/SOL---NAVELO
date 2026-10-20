import React from 'react';
import { X, Sparkles } from 'lucide-react';
import { SmartTicketCreator } from '../ticket-form/SmartTicketCreator';
import { Ticket } from '../../types/ticket';
import { RecorderResult } from '../../hooks/useScreenRecorder';

interface CreateTicketModalProps {
  isOpen: boolean;
  onClose: () => void;
  recorderState: 'idle' | 'recording' | 'paused' | 'stopped';
  remaining: number;
  progress: number;
  volume: number;
  hasStream: boolean;
  streamTrackLabel?: string;
  recordedResult: RecorderResult | null;
  maxDurationSeconds?: number;
  onSelectScreen?: () => Promise<boolean>;
  onStartRecord: (withMic: boolean) => void;
  onStopRecord: () => void;
  onResetRecord: () => void;
  onOpenPip: () => void;
  isPipOpen: boolean;
  onTicketCreated: (ticket: Ticket) => void;
}

export const CreateTicketModal: React.FC<CreateTicketModalProps> = ({
  isOpen,
  onClose,
  recorderState,
  remaining,
  progress,
  volume,
  hasStream,
  streamTrackLabel,
  recordedResult,
  maxDurationSeconds,
  onSelectScreen,
  onStartRecord,
  onStopRecord,
  onResetRecord,
  onOpenPip,
  isPipOpen,
  onTicketCreated
}) => {
  if (!isOpen) return null;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.75)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000,
        padding: '1rem'
      }}
      onClick={onClose}
    >
      <div
        className="card"
        style={{
          width: '100%',
          maxWidth: '560px',
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
          backgroundColor: '#ffffff',
          borderRadius: '16px',
          boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.2), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
          overflow: 'hidden'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div style={{
          padding: '1rem 1.25rem',
          borderBottom: '1px solid var(--border)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          backgroundColor: '#f8fafc'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <div style={{
              width: '32px',
              height: '32px',
              borderRadius: '8px',
              backgroundColor: '#e0f2fe',
              color: '#0284c7',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}>
              <Sparkles size={18} />
            </div>
            <div>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-main)', margin: 0 }}>
                Crear Ticket
              </h3>
              <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', margin: 0 }}>
                Graba pantalla o añade capturas, notas y audio a nombre de un usuario
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            style={{
              background: 'none',
              border: 'none',
              color: '#94a3b8',
              cursor: 'pointer',
              padding: '0.25rem',
              borderRadius: '6px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
            onMouseEnter={(e) => (e.currentTarget.style.color = '#ef4444')}
            onMouseLeave={(e) => (e.currentTarget.style.color = '#94a3b8')}
          >
            <X size={20} />
          </button>
        </div>

        {/* Modal Body */}
        <div style={{ padding: '1.25rem', overflowY: 'auto' }}>
          <SmartTicketCreator
            recorderState={recorderState}
            remaining={remaining}
            progress={progress}
            volume={volume}
            hasStream={hasStream}
            streamTrackLabel={streamTrackLabel}
            recordedResult={recordedResult}
            maxDurationSeconds={maxDurationSeconds}
            onSelectScreen={onSelectScreen}
            onStartRecord={onStartRecord}
            onStopRecord={onStopRecord}
            onResetRecord={onResetRecord}
            onOpenPip={onOpenPip}
            isPipOpen={isPipOpen}
            onTicketCreated={(t) => {
              onTicketCreated(t);
              onClose();
            }}
          />
        </div>
      </div>
    </div>
  );
};
