import React from 'react';
import { VoiceDictationBox } from './VoiceDictationBox';
import { TicketNoteEditor } from './TicketNoteEditor';
import { AttachmentDropzone } from './AttachmentDropzone';
import { Sparkles } from 'lucide-react';
import { AttachedItem, DictationLang } from './types';

interface NoteTabProps {
  dictationLang: DictationLang;
  setDictationLang: (lang: DictationLang) => void;
  voiceAudioBlob: { blob: Blob; url: string; duration: number } | null;
  setVoiceAudioBlob: React.Dispatch<React.SetStateAction<{ blob: Blob; url: string; duration: number } | null>>;
  inputText: string;
  setInputText: (text: string | ((prev: string) => string)) => void;
  onExpandModal: () => void;
  onSubmit: (e?: React.FormEvent | React.KeyboardEvent) => void;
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
  submitting: boolean;
  projectsLoading: boolean;
}

export const NoteTab: React.FC<NoteTabProps> = ({
  dictationLang,
  setDictationLang,
  voiceAudioBlob,
  setVoiceAudioBlob,
  inputText,
  setInputText,
  onExpandModal,
  onSubmit,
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
  submitting,
  projectsLoading
}) => {
  const isSubmitDisabled = submitting || projectsLoading || (!inputText.trim() && attachments.length === 0 && !voiceAudioBlob);

  return (
    <form onSubmit={onSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
      {/* Voice Dictation Box */}
      <VoiceDictationBox
        dictationLang={dictationLang}
        setDictationLang={setDictationLang}
        voiceAudioBlob={voiceAudioBlob}
        setVoiceAudioBlob={setVoiceAudioBlob}
        onTranscriptChange={setInputText}
      />

      {/* Text Area & Controls */}
      <TicketNoteEditor
        inputText={inputText}
        setInputText={setInputText}
        onExpandModal={onExpandModal}
        onSubmit={onSubmit}
        isDev={isDev}
        isUrgent={isUrgent}
        setIsUrgent={setIsUrgent}
        isBacklog={isBacklog}
        setIsBacklog={setIsBacklog}
        disabledSubmit={isSubmitDisabled}
      />

      {/* Dropzone */}
      <AttachmentDropzone
        attachments={attachments}
        fileInputRef={fileInputRef}
        onAddFiles={onAddFiles}
        onRemoveAttachment={onRemoveAttachment}
        onOpenLightbox={onOpenLightbox}
      />

      {/* Submit Button */}
      <button
        type="submit"
        className="btn btn-primary"
        disabled={isSubmitDisabled}
        style={{
          padding: '0.85rem',
          fontSize: '0.95rem',
          fontWeight: 800,
          background: isUrgent
            ? 'linear-gradient(135deg, #dc2626 0%, #b91c1c 100%)'
            : 'linear-gradient(135deg, #0284c7 0%, #4f46e5 100%)',
          boxShadow: isUrgent
            ? '0 4px 12px rgba(220, 38, 38, 0.3)'
            : '0 4px 12px rgba(2, 132, 199, 0.25)',
          marginTop: '0.5rem',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '6px'
        }}
      >
        <Sparkles size={16} />
        {submitting
          ? 'Processing with AI...'
          : `${isUrgent ? 'Create Urgent Ticket' : 'Create Smart Ticket'} (${attachments.length} attachment${attachments.length === 1 ? '' : 's'})`}
      </button>
    </form>
  );
};

