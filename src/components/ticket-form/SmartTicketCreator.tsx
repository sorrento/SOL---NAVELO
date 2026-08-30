import React, { useState, useRef, useEffect } from 'react';
import { Video, Image, Mic, MicOff, Sparkles, Send, Trash2, CheckCircle2, FileText, Paperclip, Plus, Download } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { RecorderResult } from '../../hooks/useScreenRecorder';
import { Ticket, TicketAttachment } from '../../types/ticket';
import { ticketService } from '../../services/ticketService';
import { RecorderBox } from '../recorder/RecorderBox';
import { ImageLightboxModal, LightboxImage } from '../common/ImageLightboxModal';

interface AttachedItem {
  id: string;
  file: File | Blob;
  name: string;
  type: string;
  size: number;
  previewUrl: string;
}

interface SmartTicketCreatorProps {
  recorderState: 'idle' | 'recording' | 'paused' | 'stopped';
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
  onTicketCreated: (ticket: Ticket) => void;
}

export const SmartTicketCreator: React.FC<SmartTicketCreatorProps> = ({
  recorderState,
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
  isPipOpen,
  onTicketCreated
}) => {

  const { currentUser } = useAuth();
  const [activeTab, setActiveTab] = useState<'screen' | 'note'>('screen');

  // Estado común
  const [inputText, setInputText] = useState('');
  const [attachments, setAttachments] = useState<AttachedItem[]>([]);
  const [activeImageIndex, setActiveImageIndex] = useState<number | null>(null);
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [voiceAudioBlob, setVoiceAudioBlob] = useState<{ blob: Blob; url: string; duration: number } | null>(null);
  const [voiceSeconds, setVoiceSeconds] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [isDraggingOver, setIsDraggingOver] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const voiceChunksRef = useRef<Blob[]>([]);
  const voiceTimerRef = useRef<number | null>(null);
  const recognitionRef = useRef<any>(null);

  // Soporte para Dictado por Voz en Navegador (Web Speech API sin duplicaciones)
  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = 'es-ES';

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
        setInputText(fullText.trim());
      };

      recognition.onerror = (err: any) => {
        console.warn('Speech recognition error:', err);
      };

      recognitionRef.current = recognition;
    }
  }, []);

  // Añadir archivos a la lista de adjuntos
  const addFilesToAttachments = (files: FileList | File[]) => {
    const newItems: AttachedItem[] = [];
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const previewUrl = file.type.startsWith('image/') ? URL.createObjectURL(file) : '';
      newItems.push({
        id: `att_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
        file,
        name: file.name || `Captura_${new Date().toLocaleTimeString().replace(/:/g, '-')}.png`,
        type: file.type || 'application/octet-stream',
        size: file.size,
        previewUrl
      });
    }
    setAttachments((prev) => [...prev, ...newItems]);
  };

  // Manejo de eventos de Pegar Captura (Ctrl+V) desde el Portapapeles
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;

      const pastedFiles: File[] = [];
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.indexOf('image') !== -1) {
          const file = items[i].getAsFile();
          if (file) {
            pastedFiles.push(file);
          }
        }
      }

      if (pastedFiles.length > 0) {
        addFilesToAttachments(pastedFiles);
        e.preventDefault();
      }
    };

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, []);

  const removeAttachment = (id: string) => {
    setAttachments((prev) => {
      const item = prev.find((a) => a.id === id);
      if (item?.previewUrl) URL.revokeObjectURL(item.previewUrl);
      return prev.filter((a) => a.id !== id);
    });
  };

  // Iniciar / Detener grabación de Dictado de Voz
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
        } catch (e) {}
        try {
          recognitionRef.current.start();
        } catch (e) {}
      }

      voiceTimerRef.current = window.setInterval(() => {
        setVoiceSeconds((prev) => prev + 1);
      }, 1000);
    } catch (err) {
      console.error('Error accediendo al micrófono:', err);
      alert('No se pudo acceder al micrófono para dictar.');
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
      } catch (e) {}
    }
  };

  const removeVoiceAudio = () => {
    if (voiceAudioBlob?.url) URL.revokeObjectURL(voiceAudioBlob.url);
    setVoiceAudioBlob(null);
    setVoiceSeconds(0);
  };

  // Subir todos los adjuntos acumulados
  const uploadAllAttachments = async (ticketId: string): Promise<TicketAttachment[]> => {
    const uploaded: TicketAttachment[] = [];
    for (const item of attachments) {
      const res = await ticketService.uploadAttachment(ticketId, item.file, item.name);
      uploaded.push({
        id: item.id,
        name: item.name,
        url: res.url,
        storagePath: res.storagePath,
        type: item.type,
        size: item.size
      });
    }
    return uploaded;
  };

  // Enviar ticket desde Grabación de Pantalla (10s)
  const handleSubmitScreenClip = async () => {
    if (!recordedResult) return;
    setSubmitting(true);

    try {
      const ticketId = await ticketService.getNextTicketId();
      const uploadRes = await ticketService.uploadVideo(ticketId, recordedResult.blob);
      let uploadedAttachments = await uploadAllAttachments(ticketId);

      let thumbnailUrl: string | undefined = undefined;
      let thumbnailStoragePath: string | undefined = undefined;

      // Si se extrajo un frame del vídeo, subirlo y añadirlo a adjuntos / imageUrl
      if (recordedResult.thumbnailBlob) {
        try {
          const thumbRes = await ticketService.uploadAttachment(ticketId, recordedResult.thumbnailBlob, `clip_frame_${Date.now()}.jpg`);
          thumbnailUrl = thumbRes.url;
          thumbnailStoragePath = thumbRes.storagePath;

          uploadedAttachments = [
            {
              id: `att_frame_${Date.now()}`,
              name: 'Captura de pantalla (vídeo)',
              url: thumbRes.url,
              storagePath: thumbRes.storagePath,
              type: 'image/jpeg',
              size: recordedResult.thumbnailBlob.size
            },
            ...uploadedAttachments
          ];
        } catch (thumbErr) {
          console.warn('No se pudo subir thumbnail del clip:', thumbErr);
        }
      }

      const newTicket: Ticket = {
        id: ticketId,
        title: 'Analizando clip con IA...',
        description: recordedResult.transcription || 'Incidencia grabada en vídeo para revisión del equipo.',
        transcription: recordedResult.transcription,
        category: 'bug',
        priority: 'normal',
        status: 'abierto',
        authorId: currentUser.id,
        authorName: currentUser.name,
        authorEmail: currentUser.email,
        videoUrl: uploadRes.videoUrl,
        videoStoragePath: uploadRes.storagePath,
        imageUrl: thumbnailUrl,
        imageStoragePath: thumbnailStoragePath,
        attachments: uploadedAttachments,
        clipDuration: recordedResult.duration,
        clipSize: recordedResult.size,
        creationMethod: 'screen_recording',
        aiProcessed: false,
        commentCount: 0,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      await ticketService.createTicket(newTicket);
      onTicketCreated(newTicket);
      onResetRecord();
      setAttachments([]);
    } catch (err) {
      console.error('Error creando ticket desde clip:', err);
      alert('Hubo un error al enviar el clip.');
    } finally {
      setSubmitting(false);
    }
  };

  // Enviar ticket desde Nota / Captura / Dictado
  const handleSubmitNoteMode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() && attachments.length === 0 && !voiceAudioBlob) {
      alert('Por favor dicta algo, escribe una nota o adjunta capturas/archivos para generar el ticket.');
      return;
    }

    setSubmitting(true);

    try {
      const ticketId = await ticketService.getNextTicketId();
      const uploadedAttachments = await uploadAllAttachments(ticketId);

      let audioUrl: string | undefined;
      let audioStoragePath: string | undefined;

      if (voiceAudioBlob) {
        const audRes = await ticketService.uploadAudio(ticketId, voiceAudioBlob.blob);
        audioUrl = audRes.audioUrl;
        audioStoragePath = audRes.storagePath;
      }

      const newTicket: Ticket = {
        id: ticketId,
        title: 'Analizando nota con Gemini...',
        description: 'Procesando texto, capturas y voz con Gemini en backend...',
        rawInputText: inputText.trim(),
        transcription: inputText.trim(),
        category: 'bug',
        priority: 'normal',
        status: 'abierto',
        authorId: currentUser.id,
        authorName: currentUser.name,
        authorEmail: currentUser.email,
        attachments: uploadedAttachments,
        audioUrl,
        audioStoragePath,
        audioDuration: voiceAudioBlob?.duration,
        creationMethod: 'note_image_voice',
        aiProcessed: false,
        commentCount: 0,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      await ticketService.createTicket(newTicket);
      onTicketCreated(newTicket);

      setInputText('');
      setAttachments([]);
      removeVoiceAudio();
    } catch (err) {
      console.error('Error creando ticket inteligente:', err);
      alert('Hubo un error al procesar el ticket.');
    } finally {
      setSubmitting(false);
    }
  };




  // Componente Dropzone Reutilizable Robusto con Drag & Drop nativo y explorador
  const renderDropzone = () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
      <input
        type="file"
        ref={fileInputRef}
        multiple
        style={{ display: 'none' }}
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            addFilesToAttachments(e.target.files);
          }
        }}
      />

      <div
        onDragOver={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setIsDraggingOver(true);
        }}
        onDragEnter={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setIsDraggingOver(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setIsDraggingOver(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setIsDraggingOver(false);
          if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
            addFilesToAttachments(e.dataTransfer.files);
          }
        }}
        onClick={() => fileInputRef.current?.click()}
        style={{
          border: '2px dashed #94a3b8',
          borderRadius: '10px',
          padding: '0.9rem',
          textAlign: 'center',
          backgroundColor: isDraggingOver ? '#e0f2fe' : '#f8fafc',
          borderColor: isDraggingOver ? 'var(--primary)' : '#cbd5e1',
          cursor: 'pointer',
          transition: 'all 0.15s ease',
          userSelect: 'none'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem', color: 'var(--primary)', fontWeight: 700, fontSize: '0.85rem' }}>
          <Paperclip size={16} /> Arrastra aquí archivos / capturas o haz clic
        </div>
        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
          Admite múltiples imágenes, pantallazos con <kbd style={{ background: '#e2e8f0', padding: '0.1rem 0.35rem', borderRadius: '4px', fontSize: '0.7rem' }}>Ctrl+V</kbd>, PDFs o logs
        </div>
      </div>

      {/* Lista de adjuntos en cuadrícula */}
      {attachments.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))', gap: '0.5rem', marginTop: '0.25rem' }}>
          {attachments.map((att) => {
            const isImage = att.type.startsWith('image/') || !!att.previewUrl;
            const imgAttachments = attachments
              .filter(a => a.type.startsWith('image/') || !!a.previewUrl)
              .map(a => ({ url: a.previewUrl, name: a.name, size: a.size }));
            const imgIndex = isImage ? imgAttachments.findIndex(a => a.url === att.previewUrl) : -1;

            if (isImage) {
              return (
                <div
                  key={att.id}
                  onClick={() => {
                    if (imgIndex !== -1) setActiveImageIndex(imgIndex);
                  }}
                  style={{
                    position: 'relative',
                    width: '100%',
                    aspectRatio: '1 / 1',
                    borderRadius: '8px',
                    overflow: 'hidden',
                    cursor: 'pointer',
                    border: '1px solid var(--border)',
                    backgroundColor: '#0f172a'
                  }}
                >
                  <img
                    src={att.previewUrl}
                    alt={att.name}
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'cover',
                      display: 'block',
                      transition: 'transform 0.25s ease'
                    }}
                  />

                  {/* Botón eliminar siempre accesible */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      removeAttachment(att.id);
                    }}
                    title="Eliminar archivo"
                    style={{
                      position: 'absolute',
                      top: '4px',
                      right: '4px',
                      backgroundColor: 'rgba(239, 68, 68, 0.9)',
                      color: 'white',
                      border: 'none',
                      borderRadius: '50%',
                      width: '20px',
                      height: '20px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      zIndex: 3,
                      fontSize: '11px',
                      lineHeight: 1
                    }}
                  >
                    ✕
                  </button>

                  {/* Overlay en Hover */}
                  <div
                    style={{
                      position: 'absolute',
                      inset: 0,
                      backgroundColor: 'rgba(15, 23, 42, 0.7)',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      padding: '0.4rem',
                      opacity: 0,
                      transition: 'opacity 0.2s ease',
                      color: 'white',
                      zIndex: 2
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.opacity = '1';
                      const img = e.currentTarget.previousElementSibling?.previousElementSibling as HTMLElement;
                      if (img) img.style.transform = 'scale(1.05)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.opacity = '0';
                      const img = e.currentTarget.previousElementSibling?.previousElementSibling as HTMLElement;
                      if (img) img.style.transform = 'scale(1)';
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
                      <a
                        href={att.previewUrl}
                        download={att.name}
                        target="_blank"
                        rel="noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        title="Descargar imagen"
                        style={{
                          backgroundColor: 'rgba(255, 255, 255, 0.25)',
                          color: 'white',
                          padding: '3px',
                          borderRadius: '4px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          transition: 'background-color 0.15s'
                        }}
                        onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.45)')}
                        onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.25)')}
                      >
                        <Download size={12} />
                      </a>
                    </div>

                    <div style={{
                      fontSize: '0.65rem',
                      fontWeight: 600,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                      textShadow: '0 1px 2px rgba(0,0,0,0.8)'
                    }}>
                      {att.name}
                    </div>
                  </div>
                </div>
              );
            }

            return (
              <div
                key={att.id}
                style={{
                  position: 'relative',
                  backgroundColor: '#f8fafc',
                  border: '1px solid var(--border)',
                  borderRadius: '8px',
                  padding: '0.4rem',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  aspectRatio: '1 / 1',
                  boxShadow: '0 1px 2px rgba(0,0,0,0.05)'
                }}
              >
                <FileText size={26} color="#64748b" style={{ marginBottom: '0.2rem' }} />
                <span style={{ fontSize: '0.65rem', color: 'var(--text-main)', fontWeight: 600, width: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textAlign: 'center' }}>
                  {att.name}
                </span>
                <span style={{ fontSize: '0.6rem', color: '#94a3b8' }}>
                  {(att.size / 1024).toFixed(0)} KB
                </span>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    removeAttachment(att.id);
                  }}
                  title="Eliminar archivo"
                  style={{
                    position: 'absolute',
                    top: '3px',
                    right: '3px',
                    backgroundColor: 'rgba(239, 68, 68, 0.9)',
                    color: 'white',
                    border: 'none',
                    borderRadius: '50%',
                    width: '18px',
                    height: '18px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    fontSize: '10px'
                  }}
                >
                  ✕
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {/* Selector de pestañas */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', backgroundColor: '#f1f5f9', padding: '0.25rem', borderRadius: '10px' }}>
        <button
          type="button"
          onClick={() => setActiveTab('screen')}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.4rem',
            padding: '0.6rem 0.5rem',
            fontSize: '0.85rem',
            fontWeight: 700,
            border: 'none',
            borderRadius: '8px',
            cursor: 'pointer',
            backgroundColor: activeTab === 'screen' ? 'white' : 'transparent',
            color: activeTab === 'screen' ? 'var(--primary)' : 'var(--text-muted)',
            boxShadow: activeTab === 'screen' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none'
          }}
        >
          <Video size={16} /> Clip Pantalla (10s)
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('note')}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.4rem',
            padding: '0.6rem 0.5rem',
            fontSize: '0.85rem',
            fontWeight: 700,
            border: 'none',
            borderRadius: '8px',
            cursor: 'pointer',
            backgroundColor: activeTab === 'note' ? 'white' : 'transparent',
            color: activeTab === 'note' ? 'var(--primary)' : 'var(--text-muted)',
            boxShadow: activeTab === 'note' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none'
          }}
        >
          <Image size={16} /> Nota / Capturas / Voz
        </button>
      </div>

      {/* PESTAÑA 1: GRABADOR DE PANTALLA 10S */}
      {activeTab === 'screen' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          <RecorderBox
            state={recorderState}
            remaining={remaining}
            progress={progress}
            volume={volume}
            hasStream={hasStream}
            streamTrackLabel={streamTrackLabel}
            recordedResult={recordedResult}
            onSelectScreen={onSelectScreen}
            onStartRecord={onStartRecord}
            onStopRecord={onStopRecord}
            onResetRecord={onResetRecord}
            onOpenPip={onOpenPip}
            isPipOpen={isPipOpen}
          />


          {/* Zona de adjuntos múltiples complementarios al vídeo */}
          {renderDropzone()}

          {recordedResult && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleSubmitScreenClip}
              disabled={submitting}
              style={{
                width: '100%',
                padding: '0.85rem',
                fontSize: '1rem',
                fontWeight: 800,
                background: 'linear-gradient(135deg, #0284c7 0%, #4f46e5 100%)',
                boxShadow: '0 4px 12px rgba(2, 132, 199, 0.25)'
              }}
            >
              <Sparkles size={18} />
              {submitting ? 'Procesando con Gemini...' : '🚀 Crear Ticket con IA'}
            </button>
          )}
        </div>
      )}

      {/* PESTAÑA 2: NOTA + MÚLTIPLES CAPTURAS/ARCHIVOS + DICTADO DE VOZ */}
      {activeTab === 'note' && (
        <form onSubmit={handleSubmitNoteMode} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          {/* Zona de Dictado por Voz */}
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
                title={isRecordingVoice ? 'Parar dictado' : 'Iniciar dictado por voz'}
              >
                {isRecordingVoice ? <MicOff size={18} /> : <Mic size={18} />}
              </button>
              <div>
                <div style={{ fontSize: '0.85rem', fontWeight: 700, color: isRecordingVoice ? '#dc2626' : 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <Mic size={14} color={isRecordingVoice ? '#dc2626' : 'var(--primary)'} />
                  {isRecordingVoice ? `Escuchando... (${voiceSeconds}s)` : 'Dictar explicación con voz'}
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  {isRecordingVoice ? 'Habla con claridad, se transcribirá automáticamente' : 'Pulsa el micro para hablar'}
                </div>
              </div>
            </div>

            {voiceAudioBlob && !isRecordingVoice && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.75rem', color: '#16a34a' }}>
                <CheckCircle2 size={14} /> Audio listo ({voiceAudioBlob.duration}s)
                <button type="button" onClick={removeVoiceAudio} style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}>
                  <Trash2 size={12} />
                </button>
              </div>
            )}
          </div>

          {/* Área de Texto / Dictado */}
          <div style={{ position: 'relative' }}>
            <textarea
              className="form-textarea"
              rows={3}
              placeholder="Explica qué sucede o usa el dictado por voz arriba. Gemini inferirá el título, categoría y prioridad..."
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              style={{ width: '100%', resize: 'vertical', minHeight: '80px', paddingRight: '2rem' }}
            />

            {inputText && (
              <button
                type="button"
                onClick={() => setInputText('')}
                title="Limpiar texto"
                style={{
                  position: 'absolute',
                  top: '8px',
                  right: '8px',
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

          {/* Dropzone Múltiple y Robusta */}
          {renderDropzone()}

          {/* Botón de Envío Inteligente */}
          <button
            type="submit"
            className="btn btn-primary"
            disabled={submitting || (!inputText.trim() && attachments.length === 0 && !voiceAudioBlob)}
            style={{
              padding: '0.85rem',
              fontSize: '0.95rem',
              fontWeight: 800,
              background: 'linear-gradient(135deg, #0284c7 0%, #4f46e5 100%)',
              boxShadow: '0 4px 12px rgba(2, 132, 199, 0.25)',
              marginTop: '0.5rem',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px'
            }}
          >
            <Sparkles size={16} />
            {submitting ? 'Procesando con Gemini 3.5...' : `Crear Ticket Inteligente (${attachments.length} adjuntos)`}
          </button>
        </form>
      )}

      {/* Modal Visor de Imagen Grande (Lightbox) con navegación y teclado */}
      {activeImageIndex !== null && (
        <ImageLightboxModal
          images={attachments
            .filter((a) => a.type.startsWith('image/') || !!a.previewUrl)
            .map((a) => ({ url: a.previewUrl, name: a.name, size: a.size }))
          }
          currentIndex={activeImageIndex}
          onClose={() => setActiveImageIndex(null)}
          onNavigate={(newIdx) => setActiveImageIndex(newIdx)}
        />
      )}
    </div>
  );
};
