import React, { useState, useRef, useEffect } from 'react';
import { Video, Camera, Send, Trash2, AlertTriangle, Ship, Wrench, Package, Utensils } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  Ticket,
  TicketAttachment,
  TicketCategory,
  TicketPriority,
  CATEGORY_CONFIG
} from '../../types/ticket';
import { INITIAL_VESSELS } from '../../types/user';
import { ticketService, MAX_ATTACHMENT_SIZE_BYTES, MAX_ATTACHMENT_SIZE_MB } from '../../services/ticketService';
import { getInitialWaitingFor } from '../../utils/ticketFlow';
import { ImageLightboxModal } from '../common/ImageLightboxModal';
import { AttachedItem } from './types';
import { AttachmentDropzone } from './AttachmentDropzone';
import { VoiceDictationBox } from './VoiceDictationBox';

interface SmartTicketCreatorProps {
  onTicketCreated: (ticket: Ticket) => void;
}

const MAX_VIDEO_DURATION_SEC = 60;

export const SmartTicketCreator: React.FC<SmartTicketCreatorProps> = ({ onTicketCreated }) => {
  const { currentUser, isCaptain } = useAuth();
  const { toast } = useToast();

  const [vessels, setVessels] = useState<string[]>(INITIAL_VESSELS);
  const [selectedVessel, setSelectedVessel] = useState<string>(
    currentUser?.vesselName || INITIAL_VESSELS[0]
  );
  const [category, setCategory] = useState<TicketCategory>('maintenance');
  const [priority, setPriority] = useState<TicketPriority>('normal');
  const [initialTarget, setInitialTarget] = useState<'owner' | 'tech'>('owner');

  const [title, setTitle] = useState('');
  const [inputText, setInputText] = useState('');

  // 60s Video state
  const [videoFile, setVideoFile] = useState<{ file: File; url: string; duration: number } | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);

  // Photos / PDFs
  const [attachments, setAttachments] = useState<AttachedItem[]>([]);
  const [activeImageIndex, setActiveImageIndex] = useState<number | null>(null);
  const noteFileInputRef = useRef<HTMLInputElement | null>(null);

  // Voice Dictation (English default)
  const [voiceAudioBlob, setVoiceAudioBlob] = useState<{ blob: Blob; url: string; duration: number } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    ticketService.getCompanies().then((list) => {
      if (list.length > 0) setVessels(list);
    });
  }, []);

  useEffect(() => {
    if (isCaptain && currentUser?.vesselName) {
      setSelectedVessel(currentUser.vesselName);
    }
  }, [isCaptain, currentUser?.vesselName]);

  useEffect(() => {
    if (category === 'provisions') {
      setInitialTarget('owner');
    }
  }, [category]);

  const handleVideoSelected = (file: File) => {
    if (file.size > MAX_ATTACHMENT_SIZE_BYTES) {
      toast.error(`Video exceeds ${MAX_ATTACHMENT_SIZE_MB} MB limit.`, 'File Too Large');
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const probe = document.createElement('video');
    probe.preload = 'metadata';
    probe.src = objectUrl;
    probe.onloadedmetadata = () => {
      const duration = Math.round(probe.duration || 0);
      if (duration > MAX_VIDEO_DURATION_SEC) {
        URL.revokeObjectURL(objectUrl);
        toast.error(
          `Video is ${duration}s long. Maximum allowed is ${MAX_VIDEO_DURATION_SEC} seconds.`,
          '60s Video Limit'
        );
        return;
      }
      if (videoFile?.url) URL.revokeObjectURL(videoFile.url);
      setVideoFile({ file, url: objectUrl, duration });
      toast.success(`60s vessel video attached (${duration}s).`, 'Video Ready');
    };
    probe.onerror = () => {
      if (videoFile?.url) URL.revokeObjectURL(videoFile.url);
      setVideoFile({ file, url: objectUrl, duration: 0 });
    };
  };

  const handleAddFiles = (files: FileList | File[]) => {
    const fileArray = Array.from(files);
    const newItems: AttachedItem[] = [];

    for (const file of fileArray) {
      if (file.type.startsWith('video/')) {
        handleVideoSelected(file);
        continue;
      }
      if (file.size > MAX_ATTACHMENT_SIZE_BYTES) {
        toast.error(`${file.name} exceeds ${MAX_ATTACHMENT_SIZE_MB} MB.`, 'File Too Large');
        continue;
      }
      const isImage = file.type.startsWith('image/');
      newItems.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        file,
        name: file.name,
        type: file.type,
        size: file.size,
        previewUrl: isImage ? URL.createObjectURL(file) : ''
      });
    }

    if (newItems.length > 0) {
      setAttachments((prev) => [...prev, ...newItems]);
    }
  };

  const handleRemoveAttachment = (id: string) => {
    setAttachments((prev) => {
      const target = prev.find((a) => a.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((a) => a.id !== id);
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;

    const trimmedText = inputText.trim();
    if (!trimmedText && !videoFile && attachments.length === 0 && !voiceAudioBlob) {
      toast.warning('Add a description, 60s video, photo, or voice note.', 'Missing Details');
      return;
    }

    setSubmitting(true);
    try {
      const ticketId = await ticketService.getNextTicketId();
      const now = new Date().toISOString();

      let videoUrl: string | undefined;
      let videoStoragePath: string | undefined;
      if (videoFile) {
        try {
          const uploaded = await ticketService.uploadTicketMedia(ticketId, videoFile.file, videoFile.file.name);
          videoUrl = uploaded.url;
          videoStoragePath = uploaded.storagePath;
        } catch {
          videoUrl = videoFile.url;
        }
      }

      let audioUrl: string | undefined;
      let audioStoragePath: string | undefined;
      if (voiceAudioBlob) {
        try {
          const uploaded = await ticketService.uploadTicketMedia(ticketId, voiceAudioBlob.blob, `voice-${ticketId}.webm`);
          audioUrl = uploaded.url;
          audioStoragePath = uploaded.storagePath;
        } catch {
          audioUrl = voiceAudioBlob.url;
        }
      }

      const uploadedAttachments: TicketAttachment[] = [];
      for (const att of attachments) {
        try {
          const uploaded = await ticketService.uploadTicketMedia(ticketId, att.file, att.name);
          uploadedAttachments.push({
            id: att.id,
            name: att.name,
            url: uploaded.url,
            storagePath: uploaded.storagePath,
            type: att.type,
            size: att.size
          });
        } catch {
          uploadedAttachments.push({
            id: att.id,
            name: att.name,
            url: att.previewUrl || '',
            storagePath: '',
            type: att.type,
            size: att.size
          });
        }
      }

      const firstImage = uploadedAttachments.find((a) => a.type.startsWith('image/'));
      const effectiveTarget = category === 'provisions' ? 'owner' : initialTarget;
      const waitingFor = getInitialWaitingFor(category, effectiveTarget);
      const initialStatus = waitingFor === 'tech' ? 'tech_review' : 'submitted';

      const fallbackTitle =
        title.trim() ||
        (trimmedText
          ? trimmedText.split('\n')[0].slice(0, 68)
          : `${CATEGORY_CONFIG[category].shortLabel} Request — ${selectedVessel}`);

      const newTicket: Ticket = {
        id: ticketId,
        title: fallbackTitle,
        description: trimmedText || 'Submitted with attached media / voice recording.',
        category,
        priority,
        status: initialStatus,
        isUserUrgent: priority === 'urgent',
        vesselName: selectedVessel,
        companyName: selectedVessel,
        initialTarget: effectiveTarget,
        authorId: currentUser.id,
        authorName: currentUser.name,
        authorEmail: currentUser.email,
        videoUrl,
        videoStoragePath,
        clipDuration: videoFile?.duration,
        clipSize: videoFile?.file.size,
        imageUrl: firstImage?.url,
        imageStoragePath: firstImage?.storagePath,
        attachments: uploadedAttachments,
        audioUrl,
        audioStoragePath,
        audioDuration: voiceAudioBlob?.duration,
        rawInputText: trimmedText,
        creationMethod: videoFile ? 'video_upload' : 'note_image_voice',
        waitingFor,
        lastActorRole: currentUser.role,
        lastActorName: currentUser.name,
        lastActorEmail: currentUser.email,
        lastActivityAt: now,
        lastActivityType: 'created',
        createdAt: now,
        updatedAt: now
      };

      await ticketService.createTicket(newTicket);
      ticketService.triggerGeminiHttpProcessing(ticketId, newTicket).catch(() => {});

      // Reset form
      setTitle('');
      setInputText('');
      setVideoFile(null);
      setAttachments([]);
      setVoiceAudioBlob(null);
      setPriority('normal');

      onTicketCreated(newTicket);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to submit vessel request.', 'Submission Error');
    } finally {
      setSubmitting(false);
    }
  };

  const imageAttachments = attachments
    .filter((a) => a.type.startsWith('image/') && a.previewUrl)
    .map((a) => ({ url: a.previewUrl, name: a.name, size: a.size }));

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {/* Vessel & Category Row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.75rem' }}>
        <div>
          <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.75rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
            <Ship size={14} color="#0284c7" /> Vessel / Tugboat
          </label>
          <select
            value={selectedVessel}
            disabled={isCaptain && Boolean(currentUser?.vesselName)}
            onChange={(e) => setSelectedVessel(e.target.value)}
            style={{
              width: '100%',
              padding: '0.55rem 0.65rem',
              borderRadius: '8px',
              border: '1px solid #cbd5e1',
              backgroundColor: isCaptain ? '#f1f5f9' : '#ffffff',
              fontSize: '0.85rem',
              fontWeight: 600,
              color: '#0f172a'
            }}
          >
            {vessels.map((v) => (
              <option key={v} value={v}>{v}</option>
            ))}
          </select>
        </div>

        <div>
          <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
            Category
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.3rem' }}>
            {([
              { id: 'maintenance', label: 'Maint.', icon: <Wrench size={13} /> },
              { id: 'spare_parts', label: 'Parts', icon: <Package size={13} /> },
              { id: 'provisions', label: 'Provis.', icon: <Utensils size={13} /> }
            ] as const).map((cat) => {
              const active = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.25rem',
                    padding: '0.5rem 0.35rem',
                    borderRadius: '8px',
                    border: active ? '1.5px solid #0284c7' : '1px solid #cbd5e1',
                    backgroundColor: active ? '#e0f2fe' : '#ffffff',
                    color: active ? '#0369a1' : '#475569',
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  {cat.icon} {cat.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Priority & Initial Routing Row */}
      <div style={{ display: 'grid', gridTemplateColumns: category === 'provisions' ? '1fr' : 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.75rem' }}>
        <div>
          <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
            Priority
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.3rem' }}>
            {(['normal', 'high', 'urgent'] as TicketPriority[]).map((p) => {
              const active = priority === p;
              const colors = p === 'urgent'
                ? { bg: '#fef2f2', border: '#dc2626', text: '#dc2626' }
                : p === 'high'
                ? { bg: '#fffbeb', border: '#d97706', text: '#b45309' }
                : { bg: '#f0f9ff', border: '#0284c7', text: '#0369a1' };
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPriority(p)}
                  style={{
                    padding: '0.45rem 0.4rem',
                    borderRadius: '8px',
                    border: active ? `1.5px solid ${colors.border}` : '1px solid #cbd5e1',
                    backgroundColor: active ? colors.bg : '#ffffff',
                    color: active ? colors.text : '#475569',
                    fontSize: '0.76rem',
                    fontWeight: 700,
                    textTransform: 'capitalize',
                    cursor: 'pointer'
                  }}
                >
                  {p === 'urgent' ? '🔥 Urgent' : p}
                </button>
              );
            })}
          </div>
        </div>

        {category !== 'provisions' && (
          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
              Route To
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.3rem' }}>
              <button
                type="button"
                onClick={() => setInitialTarget('owner')}
                style={{
                  padding: '0.45rem 0.5rem',
                  borderRadius: '8px',
                  border: initialTarget === 'owner' ? '1.5px solid #0284c7' : '1px solid #cbd5e1',
                  backgroundColor: initialTarget === 'owner' ? '#e0f2fe' : '#ffffff',
                  color: initialTarget === 'owner' ? '#0369a1' : '#475569',
                  fontSize: '0.74rem',
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                Owner (Standard)
              </button>
              <button
                type="button"
                onClick={() => setInitialTarget('tech')}
                style={{
                  padding: '0.45rem 0.5rem',
                  borderRadius: '8px',
                  border: initialTarget === 'tech' ? '1.5px solid #7c3aed' : '1px solid #cbd5e1',
                  backgroundColor: initialTarget === 'tech' ? '#f5f3ff' : '#ffffff',
                  color: initialTarget === 'tech' ? '#6d28d9' : '#475569',
                  fontSize: '0.74rem',
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                Tech Dept (Direct)
              </button>
            </div>
          </div>
        )}
      </div>

      {priority === 'urgent' && (
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
          padding: '0.55rem 0.75rem',
          borderRadius: '8px',
          backgroundColor: '#fef2f2',
          border: '1px solid #fecaca',
          color: '#991b1b',
          fontSize: '0.76rem',
          fontWeight: 600
        }}>
          <AlertTriangle size={15} />
          Urgent: Vessel immobilized or STS window at risk. Highlighted across fleet board.
        </div>
      )}

      {/* 60s Video Upload / Mobile Camera Capture */}
      <div style={{
        border: '1px solid #bae6fd',
        backgroundColor: '#f0f9ff',
        borderRadius: '10px',
        padding: '0.85rem'
      }}>
        <input
          ref={videoInputRef}
          type="file"
          accept="video/*"
          capture="environment"
          style={{ display: 'none' }}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleVideoSelected(file);
            e.target.value = '';
          }}
        />

        {!videoFile ? (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
            <div>
              <div style={{ fontSize: '0.84rem', fontWeight: 800, color: '#0c4a6e', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Video size={16} color="#0284c7" /> 60-Second Vessel Video (Mobile / PC)
              </div>
              <div style={{ fontSize: '0.72rem', color: '#0369a1' }}>
                Record from deck/engine room or upload a clip (max 60s). Gemini AI transcribes & summarizes automatically.
              </div>
            </div>
            <button
              type="button"
              onClick={() => videoInputRef.current?.click()}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
                padding: '0.5rem 0.9rem',
                borderRadius: '8px',
                border: 'none',
                backgroundColor: '#0284c7',
                color: '#ffffff',
                fontSize: '0.78rem',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              <Camera size={15} /> Record / Upload Video
            </button>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#0369a1' }}>
                Attached Video ({videoFile.duration}s / {MAX_VIDEO_DURATION_SEC}s max)
              </span>
              <button
                type="button"
                onClick={() => {
                  URL.revokeObjectURL(videoFile.url);
                  setVideoFile(null);
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.25rem',
                  background: 'none',
                  border: 'none',
                  color: '#dc2626',
                  fontSize: '0.74rem',
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                <Trash2 size={14} /> Remove
              </button>
            </div>
            <video
              src={videoFile.url}
              controls
              style={{ width: '100%', maxHeight: '220px', borderRadius: '8px', backgroundColor: '#0f172a' }}
            />
          </div>
        )}
      </div>

      {/* Title & Description */}
      <div>
        <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
          Request Title <span style={{ fontWeight: 500, color: '#64748b' }}>(Optional — AI generates if left blank)</span>
        </label>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g., Starboard winch hydraulic hose leak"
          style={{
            width: '100%',
            padding: '0.55rem 0.75rem',
            borderRadius: '8px',
            border: '1px solid #cbd5e1',
            fontSize: '0.85rem'
          }}
        />
      </div>

      <div>
        <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
          Technical Details / Notes
        </label>
        <textarea
          rows={3}
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          placeholder="Describe the issue, part serial number, or provisions needed..."
          style={{
            width: '100%',
            padding: '0.6rem 0.75rem',
            borderRadius: '8px',
            border: '1px solid #cbd5e1',
            fontSize: '0.85rem',
            resize: 'vertical'
          }}
        />
      </div>

      {/* English Voice Dictation */}
      <VoiceDictationBox
        dictationLang="en"
        setDictationLang={() => {}}
        onTranscriptChange={(textOrUpdater) => {
          if (typeof textOrUpdater === 'function') {
            setInputText(textOrUpdater);
          } else {
            setInputText((prev) => (prev ? `${prev} ${textOrUpdater}` : textOrUpdater));
          }
        }}
        voiceAudioBlob={voiceAudioBlob}
        setVoiceAudioBlob={setVoiceAudioBlob}
      />

      {/* Photos & PDFs */}
      <AttachmentDropzone
        attachments={attachments}
        fileInputRef={noteFileInputRef}
        onAddFiles={handleAddFiles}
        onRemoveAttachment={handleRemoveAttachment}
        onOpenLightbox={(idx) => setActiveImageIndex(idx)}
      />

      {/* Submit */}
      <button
        type="submit"
        disabled={submitting}
        className="btn-primary"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '0.5rem',
          padding: '0.75rem 1.25rem',
          borderRadius: '10px',
          fontWeight: 800,
          fontSize: '0.9rem',
          cursor: submitting ? 'not-allowed' : 'pointer',
          opacity: submitting ? 0.7 : 1
        }}
      >
        <Send size={16} />
        {submitting
          ? 'Submitting Request...'
          : `Submit to ${category === 'provisions' || initialTarget === 'owner' ? 'Owner' : 'Tech Dept'}`}
      </button>

      {activeImageIndex !== null && imageAttachments.length > 0 && (
        <ImageLightboxModal
          images={imageAttachments}
          currentIndex={activeImageIndex}
          onClose={() => setActiveImageIndex(null)}
          onNavigate={setActiveImageIndex}
        />
      )}
    </form>
  );
};
