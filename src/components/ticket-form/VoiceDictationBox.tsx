import React, { useRef, useEffect } from 'react';
import { Mic, MicOff, CheckCircle2, Trash2 } from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import { DictationLang } from './types';

interface VoiceDictationBoxProps {
  dictationLang: DictationLang;
  setDictationLang: (lang: DictationLang) => void;
  voiceAudioBlob: { blob: Blob; url: string; duration: number } | null;
  setVoiceAudioBlob: React.Dispatch<React.SetStateAction<{ blob: Blob; url: string; duration: number } | null>>;
  onTranscriptChange: (textOrUpdater: string | ((prev: string) => string)) => void;
}

export const VoiceDictationBox: React.FC<VoiceDictationBoxProps> = ({
  dictationLang,
  setDictationLang,
  voiceAudioBlob,
  setVoiceAudioBlob,
  onTranscriptChange
}) => {
  const { toast } = useToast();
  const [isRecordingVoice, setIsRecordingVoice] = React.useState(false);
  const [voiceSeconds, setVoiceSeconds] = React.useState(0);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const voiceChunksRef = useRef<Blob[]>([]);
  const voiceTimerRef = useRef<number | null>(null);
  const recognitionRef = useRef<any>(null);

  // Browser Voice Dictation Support (Web Speech API)
  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = dictationLang === 'es' ? 'es-ES' : 'en-US';

      let finalTranscriptAccumulator = '';

      recognition.onresult = (event: any) => {
        let interimTranscript = '';
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          const transcriptPiece = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            finalTranscriptAccumulator += (finalTranscriptAccumulator ? ' ' : '') + transcriptPiece.trim();
          } else {
            interimTranscript += transcriptPiece;
          }
        }

        const fullText = finalTranscriptAccumulator + (interimTranscript ? ' ' + interimTranscript : '');
        onTranscriptChange(fullText.trim());
      };

      recognition.onerror = (err: any) => {
        console.warn('Speech recognition error:', err);
      };

      recognitionRef.current = recognition;
    }

    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch (e) { }
      }
    };
  }, [dictationLang, onTranscriptChange]);

  const startVoiceDictation = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      voiceChunksRef.current = [];
      const recorder = new MediaRecorder(stream);

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          voiceChunksRef.current.push(e.data);
        }
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(voiceChunksRef.current, { type: 'audio/webm' });
        const url = URL.createObjectURL(blob);
        setVoiceAudioBlob({ blob, url, duration: voiceSeconds });
        setIsRecordingVoice(false);
      };

      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setIsRecordingVoice(true);
      setVoiceSeconds(0);

      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch (e) { }
        try {
          recognitionRef.current.start();
        } catch (e) { }
      }

      voiceTimerRef.current = window.setInterval(() => {
        setVoiceSeconds((prev) => prev + 1);
      }, 1000);
    } catch (err) {
      console.error('Error accessing microphone:', err);
      toast.error('Could not access microphone for voice dictation.', 'Microphone Permission');
    }
  };

  const stopVoiceDictation = () => {
    if (voiceTimerRef.current) clearInterval(voiceTimerRef.current);
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (e) { }
    }
  };

  const removeVoiceAudio = () => {
    if (voiceAudioBlob?.url) URL.revokeObjectURL(voiceAudioBlob.url);
    setVoiceAudioBlob(null);
    setVoiceSeconds(0);
  };

  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '0.75rem 1rem',
      backgroundColor: isRecordingVoice ? '#fef2f2' : '#f8fafc',
      border: `1px solid ${isRecordingVoice ? '#f87171' : 'var(--border)'}`,
      borderRadius: '8px'
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
        <button
          type="button"
          onClick={isRecordingVoice ? stopVoiceDictation : startVoiceDictation}
          style={{
            width: '36px',
            height: '36px',
            borderRadius: '50%',
            backgroundColor: isRecordingVoice ? '#ef4444' : '#0284c7',
            color: 'white',
            border: 'none',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            boxShadow: isRecordingVoice ? '0 0 0 4px rgba(239, 68, 68, 0.2)' : 'none'
          }}
          title={isRecordingVoice ? 'Stop dictation' : 'Start voice dictation'}
        >
          {isRecordingVoice ? <MicOff size={18} /> : <Mic size={18} />}
        </button>
        <div>
          <div style={{ fontSize: '0.85rem', fontWeight: 700, color: isRecordingVoice ? '#dc2626' : 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '4px' }}>
            <Mic size={14} color={isRecordingVoice ? '#dc2626' : 'var(--primary)'} />
            {isRecordingVoice ? `Listening... (${voiceSeconds}s)` : 'Dictate explanation with voice'}
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            {isRecordingVoice ? 'Speak clearly, it will be automatically transcribed' : 'Click the microphone to speak'}
          </div>
        </div>
      </div>

      {voiceAudioBlob && !isRecordingVoice && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.75rem', color: '#16a34a' }}>
          <CheckCircle2 size={14} /> Audio ready ({voiceAudioBlob.duration}s)
          <button type="button" onClick={removeVoiceAudio} style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}>
            <Trash2 size={12} />
          </button>
        </div>
      )}

      {/* Selector de Idioma ES / EN para Dictado */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', backgroundColor: '#e2e8f0', borderRadius: '6px', padding: '2px' }}>
        <button
          type="button"
          onClick={() => {
            setDictationLang('es');
            localStorage.setItem('ticketator_dictation_lang', 'es');
          }}
          disabled={isRecordingVoice}
          title="Dictar en Español (es-ES)"
          style={{
            border: 'none',
            backgroundColor: dictationLang === 'es' ? '#ffffff' : 'transparent',
            color: dictationLang === 'es' ? '#0f172a' : '#64748b',
            fontWeight: dictationLang === 'es' ? 800 : 600,
            fontSize: '0.72rem',
            padding: '2px 8px',
            borderRadius: '4px',
            cursor: isRecordingVoice ? 'not-allowed' : 'pointer',
            boxShadow: dictationLang === 'es' ? '0 1px 2px rgba(0,0,0,0.1)' : 'none',
            transition: 'all 0.15s ease'
          }}
        >
          ES
        </button>
        <button
          type="button"
          onClick={() => {
            setDictationLang('en');
            localStorage.setItem('ticketator_dictation_lang', 'en');
          }}
          disabled={isRecordingVoice}
          title="Dictate in English (en-US)"
          style={{
            border: 'none',
            backgroundColor: dictationLang === 'en' ? '#ffffff' : 'transparent',
            color: dictationLang === 'en' ? '#0f172a' : '#64748b',
            fontWeight: dictationLang === 'en' ? 800 : 600,
            fontSize: '0.72rem',
            padding: '2px 8px',
            borderRadius: '4px',
            cursor: isRecordingVoice ? 'not-allowed' : 'pointer',
            boxShadow: dictationLang === 'en' ? '0 1px 2px rgba(0,0,0,0.1)' : 'none',
            transition: 'all 0.15s ease'
          }}
        >
          EN
        </button>
      </div>
    </div>
  );
};

