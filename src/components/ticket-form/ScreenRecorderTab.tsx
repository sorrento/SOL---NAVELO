import React from 'react';
import { RecorderBox } from '../recorder/RecorderBox';
import { AttachmentDropzone } from './AttachmentDropzone';
import { PriorityBacklogSwitches } from './PriorityBacklogSwitches';
import { Sparkles } from 'lucide-react';
import { AttachedItem } from './types';
import { RecorderResult } from '../../hooks/useScreenRecorder';

interface ScreenRecorderTabProps {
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
  attachments: AttachedItem[];
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  onAddFiles: (files: FileList | File[]) => void;
  onRemoveAttachment: (id: string) => void;
  onOpenLightbox: (index: number) => void;
  isDev: boolean;
  isUrgent: boolean;
  setIsUrgent: (urgent: boolean | ((prev: boolean) => boolean)) => void;
  isBacklog: boolean;
  setIsBacklog: (backlog: boolean | ((prev: boolean) => boolean)) => void;
  onSubmit: () => void;
  submitting: boolean;
  projectsLoading: boolean;
}

export const ScreenRecorderTab: React.FC<ScreenRecorderTabProps> = ({
  recorderState,
  remaining,
  progress,
  volume,
  hasStream,
  streamTrackLabel,
  recordedResult,
  maxDurationSeconds = 120,
  onSelectScreen,
  onStartRecord,
  onStopRecord,
  onResetRecord,
  onOpenPip,
  isPipOpen,
  attachments,
  fileInputRef,
  onAddFiles,
  onRemoveAttachment,
  onOpenLightbox,
  isDev,
  isUrgent,
  setIsUrgent,
  isBacklog,
  setIsBacklog,
  onSubmit,
  submitting,
  projectsLoading
}) => {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
      <RecorderBox
        state={recorderState}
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
      />

      <AttachmentDropzone
        attachments={attachments}
        fileInputRef={fileInputRef}
        onAddFiles={onAddFiles}
        onRemoveAttachment={onRemoveAttachment}
        onOpenLightbox={onOpenLightbox}
      />

      {recordedResult && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginTop: '0.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: '1rem' }}>
            <PriorityBacklogSwitches
              isDev={isDev}
              isUrgent={isUrgent}
              setIsUrgent={setIsUrgent}
              isBacklog={isBacklog}
              setIsBacklog={setIsBacklog}
            />
          </div>

          <button
            type="button"
            className="btn btn-primary"
            onClick={onSubmit}
            disabled={submitting || projectsLoading}
            style={{
              width: '100%',
              padding: '0.85rem',
              fontSize: '1rem',
              fontWeight: 800,
              background: isUrgent
                ? 'linear-gradient(135deg, #dc2626 0%, #b91c1c 100%)'
                : 'linear-gradient(135deg, #0284c7 0%, #4f46e5 100%)',
              boxShadow: isUrgent
                ? '0 4px 12px rgba(220, 38, 38, 0.3)'
                : '0 4px 12px rgba(2, 132, 199, 0.25)'
            }}
          >
            <Sparkles size={18} />
            {submitting ? 'Processing with AI...' : isUrgent ? 'Create Urgent Ticket with AI' : '🚀 Create Ticket with AI'}
          </button>
        </div>
      )}
    </div>
  );
};

