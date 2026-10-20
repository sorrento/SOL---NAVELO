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
  maxDurationSeconds?: number;
  hasStream: boolean;
  streamTrackLabel?: string;
  onSelectScreen?: () => Promise<boolean>;
  onStartRecord: () => void;
  onStopRecord: () => void;
  onResetRecord: () => void;
  onQuickSave: () => Promise<void>;
  onClosePip?: () => void;
}

export const FloatingPipWidget: React.FC<FloatingPipWidgetProps> = ({
  pipWindow,
  recorderState,
  remaining,
  progress,
  volume,
  recordedResult,
  maxDurationSeconds = 120,
  hasStream,
  streamTrackLabel,
  onSelectScreen,
  onStartRecord,
  onStopRecord,
  onResetRecord,
  onQuickSave,
  onClosePip
}) => {
  const { currentUser } = useAuth();
  const [savingAction, setSavingAction] = React.useState<'send' | 'another' | null>(null);

  const handleSendAndClose = async () => {
    setSavingAction('send');
    try {
      await onQuickSave();
      onResetRecord();
      if (onClosePip) {
        onClosePip();
      } else {
        pipWindow.close();
      }
    } finally {
      setSavingAction(null);
    }
  };

  const handleSaveAndRecordAnother = async () => {
    setSavingAction('another');
    try {
      await onQuickSave();
      onResetRecord();
    } finally {
      setSavingAction(null);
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
      {/* Floating Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
        <h4 style={{ margin: 0, fontSize: '0.85rem', fontWeight: 800, color: 'white', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
          <Video size={14} color="#38bdf8" /> Floating Control
        </h4>
        <span style={{
          fontSize: '0.65rem',
          fontWeight: 700,
          color: recorderState === 'recording' ? '#dc2626' : hasStream ? '#16a34a' : '#64748b'
        }}>
          {recorderState === 'recording' ? 'RECORDING' : hasStream ? 'LINKED' : 'READY'}
        </span>
      </div>

      {/* Status Indicator */}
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
          {hasStream && streamTrackLabel ? `🖥️ ${streamTrackLabel}` : hasStream ? `Screen ready to capture (${maxDurationSeconds}s max)` : 'Records screen with audio'}
        </span>
      </div>

      {/* Content depending on state */}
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
                  <Video size={16} /> 1️⃣ Select Screen
                </button>
                <div style={{ fontSize: '10px', color: '#94a3b8', marginTop: '6px' }}>
                  Choose the tab/window where the issue happens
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
                  <Play size={15} fill="white" /> 2️⃣ Start Recording ({maxDurationSeconds}s)
                </button>
                <div style={{ fontSize: '10px', color: '#94a3b8', marginTop: '6px' }}>
                  Click when you are ready to show the error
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
                RECORDING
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
              <Square size={14} fill="white" /> Stop & Save Clip
            </button>
          </div>
        )}

        {recorderState === 'stopped' && recordedResult && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '11px', color: '#10b981' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: '4px', fontWeight: 600 }}>
                <CheckCircle2 size={13} /> Clip ready ({recordedResult.duration.toFixed(1)}s)
              </span>
              <button
                type="button"
                onClick={onResetRecord}
                style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer', fontSize: '11px', display: 'flex', alignItems: 'center', gap: '2px', padding: '2px 4px' }}
              >
                <RotateCcw size={10} /> Retake
              </button>
            </div>

            {/* Primary Action: Send and Close */}
            <button
              onClick={handleSendAndClose}
              disabled={Boolean(savingAction)}
              style={{
                width: '100%',
                padding: '9px 12px',
                background: 'linear-gradient(135deg, #0284c7 0%, #4f46e5 100%)',
                color: 'white',
                border: 'none',
                borderRadius: '8px',
                fontWeight: 800,
                cursor: savingAction ? 'not-allowed' : 'pointer',
                fontSize: '12.5px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                boxShadow: '0 4px 12px rgba(2, 132, 199, 0.35)',
                opacity: savingAction === 'another' ? 0.6 : 1,
                transition: 'all 0.15s ease'
              }}
            >
              <Sparkles size={14} />
              {savingAction === 'send' ? 'Sending...' : '🚀 Send & Close'}
            </button>

            {/* Secondary Action: Save and Record Another */}
            <button
              onClick={handleSaveAndRecordAnother}
              disabled={Boolean(savingAction)}
              style={{
                width: '100%',
                padding: '8px 12px',
                backgroundColor: '#1e293b',
                color: '#38bdf8',
                border: '1px solid #334155',
                borderRadius: '8px',
                fontWeight: 700,
                cursor: savingAction ? 'not-allowed' : 'pointer',
                fontSize: '12px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                opacity: savingAction === 'send' ? 0.6 : 1,
                transition: 'all 0.15s ease'
              }}
            >
              <Video size={13} />
              {savingAction === 'another' ? 'Saving...' : '✨ Save & Record Another'}
            </button>

            <div style={{ fontSize: '9.5px', color: '#94a3b8', textAlign: 'center' }}>
              Processed in the background so you can keep working
            </div>
          </div>
        )}
      </div>

      <div style={{ fontSize: '9px', color: '#64748b', textAlign: 'center' }}>
        Always-on-Top floating window active
      </div>
    </div>,
    pipWindow.document.body
  );
};
