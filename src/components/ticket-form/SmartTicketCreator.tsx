import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Video, Image, Mic, MicOff, Sparkles, Send, Trash2, CheckCircle2, FileText, Paperclip, Plus, Download, User, Building2, Layers, ChevronDown, Check, AlertTriangle, Maximize2, Minimize2, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { RecorderResult } from '../../hooks/useScreenRecorder';
import { Ticket, TicketAttachment } from '../../types/ticket';
import { UserProfile, isSystemAdminEmail } from '../../types/user';
import { ticketService } from '../../services/ticketService';
import { userService } from '../../services/userService';
import { RecorderBox } from '../recorder/RecorderBox';
import { ImageLightboxModal, LightboxImage } from '../common/ImageLightboxModal';
import { UserAvatar } from '../common/UserAvatar';
import { getFileTypeInfo } from '../../utils/fileUtils';
import { uniqueCompanyNames } from '../../utils/companyUtils';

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
  maxDurationSeconds?: number;
  onSelectScreen?: () => Promise<boolean>;
  onStartRecord: (withMic: boolean) => void;
  onStopRecord: () => void;
  onResetRecord: () => void;
  onOpenPip: () => void;
  isPipOpen: boolean;
  onTicketCreated: (ticket: Ticket) => void;
}

const getDefaultProject = (user: UserProfile | null): string => {
  if (!user || isSystemAdminEmail(user.email)) return '';
  const project = (user.companyName || '').trim();
  const normalizedProject = project.toLowerCase();
  return ['npr', 'npr core', 'ticketator dev'].includes(normalizedProject) ? '' : project;
};

export const SmartTicketCreator: React.FC<SmartTicketCreatorProps> = ({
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
  onTicketCreated
}) => {
  const { currentUser, isDev } = useAuth();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<'screen' | 'note'>('note');
  const [isUrgent, setIsUrgent] = useState<boolean>(false);
  const [isBacklog, setIsBacklog] = useState<boolean>(false);

  // Dev user selection state
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(currentUser);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [userSearchTerm, setUserSearchTerm] = useState('');
  const [highlightedUserIndex, setHighlightedUserIndex] = useState<number>(0);
  const userItemRefs = useRef<(HTMLDivElement | null)[]>([]);
  const userDropdownRef = useRef<HTMLDivElement | null>(null);
  const [recentProjects, setRecentProjects] = useState<string[]>([]);
  const [projectOptions, setProjectOptions] = useState<string[]>([]);
  const [selectedProject, setSelectedProject] = useState('');
  const [showNewProjectInput, setShowNewProjectInput] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [projectsLoading, setProjectsLoading] = useState(true);

  // Subsections state
  const [subSectionOptions, setSubSectionOptions] = useState<string[]>([]);
  const [selectedSubSection, setSelectedSubSection] = useState('');
  const [showNewSubSectionInput, setShowNewSubSectionInput] = useState(false);
  const [newSubSectionName, setNewSubSectionName] = useState('');
  const [subSectionsLoading, setSubSectionsLoading] = useState(false);

  const effectiveAuthor = (isDev && selectedUser) ? selectedUser : currentUser;

  // Fetch all users if dev
  useEffect(() => {
    if (!isDev) return;
    const unsub = userService.subscribeAllUsers((users) => {
      // Filter approved users primarily or all
      const approved = users.filter((u) => u.status === 'approved');
      setAllUsers(approved.length > 0 ? approved : users);
    });
    return () => unsub();
  }, [isDev]);

  useEffect(() => {
    if (currentUser && !selectedUser) {
      setSelectedUser(currentUser);
    }
  }, [currentUser]);

  useEffect(() => {
    let active = true;
    const defaultProject = getDefaultProject(effectiveAuthor);

    setProjectsLoading(true);
    setRecentProjects([]);
    setProjectOptions(defaultProject ? [defaultProject] : []);
    setSelectedProject('');

    if (!effectiveAuthor?.id) {
      setProjectsLoading(false);
      return () => {
        active = false;
      };
    }

    Promise.all([
      ticketService.getRecentProjects(effectiveAuthor.id),
      ticketService.getCompanies()
    ]).then(([recent, companies]) => {
      if (!active) return;
      setRecentProjects(recent);
      setProjectOptions(uniqueCompanyNames([
        ...companies,
        ...recent,
        ...(defaultProject ? [defaultProject] : [])
      ]));
      setSelectedProject(recent[0] || defaultProject);
    }).catch((error) => {
      if (!active) return;
      console.error('Error cargando los proyectos del ticket:', error);
      setSelectedProject(defaultProject);
    }).finally(() => {
      if (active) setProjectsLoading(false);
    });

    return () => {
      active = false;
    };
  }, [effectiveAuthor?.id, effectiveAuthor?.companyName, effectiveAuthor?.email]);

  // Fetch subsections when selected project changes or when subsections update
  useEffect(() => {
    let active = true;
    const project = selectedProject.trim();
    setSelectedSubSection('');
    setShowNewSubSectionInput(false);
    setNewSubSectionName('');

    if (!project) {
      setSubSectionOptions([]);
      setSubSectionsLoading(false);
      return;
    }

    const loadSubSections = (keepSelected?: string) => {
      setSubSectionsLoading(true);
      ticketService.getSubSections(project)
        .then((subs) => {
          if (!active) return;
          setSubSectionOptions(subs);
          if (keepSelected && subs.includes(keepSelected)) {
            setSelectedSubSection(keepSelected);
          }
        })
        .catch((err) => {
          if (!active) return;
          console.error('Error cargando subsecciones:', err);
          // No vaciar si ya teníamos opciones locales
        })
        .finally(() => {
          if (active) setSubSectionsLoading(false);
        });
    };

    loadSubSections();

    const handleSubSectionsUpdated = (e: Event) => {
      const customEvent = e as CustomEvent<{ projectName?: string; subSection?: string }>;
      if (!customEvent.detail?.projectName || customEvent.detail.projectName.toLowerCase() === project.toLowerCase()) {
        loadSubSections(customEvent.detail?.subSection);
      }
    };

    window.addEventListener('ticketator_subsections_updated', handleSubSectionsUpdated);

    return () => {
      active = false;
      window.removeEventListener('ticketator_subsections_updated', handleSubSectionsUpdated);
    };
  }, [selectedProject]);

  // Common state
  const [inputText, setInputText] = useState('');
  const [attachments, setAttachments] = useState<AttachedItem[]>([]);
  const [activeImageIndex, setActiveImageIndex] = useState<number | null>(null);
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [dictationLang, setDictationLang] = useState<'es' | 'en'>(() => {
    return (localStorage.getItem('ticketator_dictation_lang') as 'es' | 'en') || 'es';
  });
  const [voiceAudioBlob, setVoiceAudioBlob] = useState<{ blob: Blob; url: string; duration: number } | null>(null);
  const [voiceSeconds, setVoiceSeconds] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [isDescriptionModalOpen, setIsDescriptionModalOpen] = useState(false);

  const screenFileInputRef = useRef<HTMLInputElement | null>(null);
  const noteFileInputRef = useRef<HTMLInputElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const noteTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const modalTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const voiceChunksRef = useRef<Blob[]>([]);
  const voiceTimerRef = useRef<number | null>(null);
  const recognitionRef = useRef<any>(null);

  // Auto-ajustar altura del textarea de nota
  useEffect(() => {
    if (noteTextareaRef.current) {
      noteTextareaRef.current.style.height = 'auto';
      const scrollHeight = noteTextareaRef.current.scrollHeight;
      noteTextareaRef.current.style.height = `${Math.min(Math.max(scrollHeight, 80), 320)}px`;
    }
  }, [inputText]);

  // Focus en el textarea de la modal al abrirse
  useEffect(() => {
    if (isDescriptionModalOpen) {
      setTimeout(() => {
        modalTextareaRef.current?.focus();
      }, 50);
    }
  }, [isDescriptionModalOpen]);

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
        setInputText(fullText.trim());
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
  }, [dictationLang]);

  // Add files to attachments
  const addFilesToAttachments = (files: FileList | File[]) => {
    const newItems: AttachedItem[] = [];
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const previewUrl = file.type.startsWith('image/') ? URL.createObjectURL(file) : '';
      newItems.push({
        id: `att_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
        file,
        name: file.name || `Screenshot_${new Date().toLocaleTimeString().replace(/:/g, '-')}.png`,
        type: file.type || 'application/octet-stream',
        size: file.size,
        previewUrl
      });
    }
    setAttachments((prev) => [...prev, ...newItems]);
  };

  // Clear all attachments and reset file inputs
  const clearAttachments = () => {
    setAttachments((prev) => {
      prev.forEach((item) => {
        if (item.previewUrl) {
          try {
            URL.revokeObjectURL(item.previewUrl);
          } catch (e) { }
        }
      });
      return [];
    });
    if (screenFileInputRef.current) screenFileInputRef.current.value = '';
    if (noteFileInputRef.current) noteFileInputRef.current.value = '';
  };

  // Clipboard Paste Support (Ctrl+V)
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      // Don't intercept paste if user is typing in another input/textarea or editor outside this component
      const target = e.target as HTMLElement | null;
      if (target) {
        const isSelf = containerRef.current?.contains(target);
        const isEditable = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable;
        if (isEditable && !isSelf) {
          return;
        }
      }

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

  // Start / Stop Voice Dictation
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

  // Upload all attachments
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

  // Submit from Screen Recording (10s)
  const handleSubmitScreenClip = async () => {
    if (!recordedResult) return;
    if (projectsLoading) return;
    setSubmitting(true);

    const projectName = selectedProject.trim() || undefined;

    try {
      const ticketId = await ticketService.getNextTicketId();
      const uploadRes = await ticketService.uploadVideo(ticketId, recordedResult.blob);
      let uploadedAttachments = await uploadAllAttachments(ticketId);

      let thumbnailUrl: string | undefined = undefined;
      let thumbnailStoragePath: string | undefined = undefined;

      if (recordedResult.thumbnailBlob) {
        try {
          const thumbRes = await ticketService.uploadAttachment(ticketId, recordedResult.thumbnailBlob, `clip_frame_${Date.now()}.jpg`);
          thumbnailUrl = thumbRes.url;
          thumbnailStoragePath = thumbRes.storagePath;

          uploadedAttachments = [
            {
              id: `att_frame_${Date.now()}`,
              name: 'Screenshot (video frame)',
              url: thumbRes.url,
              storagePath: thumbRes.storagePath,
              type: 'image/jpeg',
              size: recordedResult.thumbnailBlob.size
            },
            ...uploadedAttachments
          ];
        } catch (thumbErr) {
          console.warn('Could not upload clip thumbnail:', thumbErr);
        }
      }

      const subSectionName = selectedSubSection.trim() || undefined;

      const newTicket: Ticket = {
        id: ticketId,
        title: 'Analyzing clip with AI...',
        description: recordedResult.transcription || 'Screen recording submitted for team review.',
        transcription: recordedResult.transcription,
        category: 'bug',
        priority: isUrgent ? 'urgent' : 'normal',
        isUserUrgent: isUrgent,
        status: (isDev && isBacklog) ? 'backlog' : 'abierto',
        authorId: effectiveAuthor.id,
        authorName: effectiveAuthor.name,
        authorEmail: effectiveAuthor.email,
        companyName: projectName,
        subSection: subSectionName,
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

      if (projectName) {
        await ticketService.addCompany(projectName);
        if (subSectionName) {
          await ticketService.addSubSection(projectName, subSectionName);
        }
      }
      await ticketService.createTicket(newTicket);
      onTicketCreated(newTicket);
      onResetRecord();
      clearAttachments();
      setIsUrgent(false);
      setIsBacklog(false);
    } catch (err) {
      console.error('Error creating ticket from clip:', err);
      toast.error('An error occurred while submitting the screen clip.', 'Submission Error');
    } finally {
      setSubmitting(false);
    }
  };

  // Submit from Note / Screenshots / Voice
  const handleSubmitNoteMode = async (e?: React.FormEvent | React.KeyboardEvent) => {
    if (e) e.preventDefault();
    if (projectsLoading) return;
    if (!inputText.trim() && attachments.length === 0 && !voiceAudioBlob) {
      toast.warning('Please enter a note, dictate voice, or attach screenshots to create the ticket.', 'Empty Note');
      return;
    }

    setSubmitting(true);

    const projectName = selectedProject.trim() || undefined;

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

      const subSectionName = selectedSubSection.trim() || undefined;

      const newTicket: Ticket = {
        id: ticketId,
        title: 'Analyzing note with AI...',
        description: 'Processing text, screenshots, and audio with Gemini in backend...',
        rawInputText: inputText.trim(),
        transcription: inputText.trim(),
        category: 'bug',
        priority: isUrgent ? 'urgent' : 'normal',
        isUserUrgent: isUrgent,
        status: (isDev && isBacklog) ? 'backlog' : 'abierto',
        authorId: effectiveAuthor.id,
        authorName: effectiveAuthor.name,
        authorEmail: effectiveAuthor.email,
        companyName: projectName,
        subSection: subSectionName,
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

      if (projectName) {
        await ticketService.addCompany(projectName);
        if (subSectionName) {
          await ticketService.addSubSection(projectName, subSectionName);
        }
      }
      await ticketService.createTicket(newTicket);
      onTicketCreated(newTicket);

      setInputText('');
      clearAttachments();
      removeVoiceAudio();
      setIsUrgent(false);
      setIsBacklog(false);
    } catch (err) {
      console.error('Error creating smart ticket:', err);
      toast.error('An error occurred while processing the ticket.', 'Creation Failed');
    } finally {
      setSubmitting(false);
    }
  };

  // Reusable Dropzone
  const renderDropzone = (variant: 'screen' | 'note') => {
    const activeFileInputRef = variant === 'screen' ? screenFileInputRef : noteFileInputRef;

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
        <input
          type="file"
          ref={activeFileInputRef}
          multiple
          style={{ display: 'none' }}
          onChange={(e) => {
            if (e.target.files && e.target.files.length > 0) {
              addFilesToAttachments(e.target.files);
            }
            e.target.value = '';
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
          onClick={() => activeFileInputRef.current?.click()}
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
            <Paperclip size={16} /> Drag & drop files / screenshots here or click
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
            Supports multiple images, clipboard paste with <kbd style={{ background: '#e2e8f0', padding: '0.1rem 0.35rem', borderRadius: '4px', fontSize: '0.7rem' }}>Ctrl+V</kbd>, PDFs or logs
          </div>
        </div>

        {/* Grid of attachments */}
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

                    {/* Remove button */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        removeAttachment(att.id);
                      }}
                      title="Remove file"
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

                    {/* Hover Overlay */}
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
                          title="Download image"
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

              const fileInfo = getFileTypeInfo(att.name, att.type);
              const FileIconComponent = fileInfo.icon;

              return (
                <div
                  key={att.id}
                  style={{
                    position: 'relative',
                    backgroundColor: '#ffffff',
                    border: '1px solid var(--border)',
                    borderRadius: '8px',
                    padding: '0.4rem',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    aspectRatio: '1 / 1',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.04)'
                  }}
                >
                  {/* File extension badge */}
                  <div
                    style={{
                      position: 'absolute',
                      top: '4px',
                      left: '4px',
                      fontSize: '0.52rem',
                      fontWeight: 800,
                      color: fileInfo.color,
                      backgroundColor: fileInfo.bgLight,
                      padding: '1px 4px',
                      borderRadius: '3px',
                      letterSpacing: '0.04em',
                      border: `1px solid ${fileInfo.color}30`
                    }}
                  >
                    {fileInfo.label}
                  </div>

                  <div
                    style={{
                      backgroundColor: fileInfo.bgLight,
                      width: '36px',
                      height: '36px',
                      borderRadius: '8px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      marginBottom: '0.2rem'
                    }}
                  >
                    <FileIconComponent size={20} color={fileInfo.color} strokeWidth={2} />
                  </div>
                  <span style={{ fontSize: '0.65rem', color: 'var(--text-main)', fontWeight: 600, width: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textAlign: 'center' }}>
                    {att.name}
                  </span>
                  <span style={{ fontSize: '0.58rem', color: '#94a3b8' }}>
                    {(att.size / 1024).toFixed(0)} KB
                  </span>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      removeAttachment(att.id);
                    }}
                    title="Remove file"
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
  };

  const filteredUsers = allUsers.filter((u) => {
    if (!userSearchTerm.trim()) return true;
    const term = userSearchTerm.toLowerCase();
    return (
      (u.name && u.name.toLowerCase().includes(term)) ||
      (u.email && u.email.toLowerCase().includes(term)) ||
      (u.companyName && u.companyName.toLowerCase().includes(term))
    );
  });

  const selectableUsers = useMemo(() => {
    const list: UserProfile[] = [];
    if (currentUser) {
      list.push(currentUser);
    }
    const others = filteredUsers.filter((u) => u.id !== currentUser?.id);
    list.push(...others);
    return list;
  }, [currentUser, filteredUsers]);

  useEffect(() => {
    setHighlightedUserIndex(0);
  }, [userSearchTerm, userDropdownOpen]);

  useEffect(() => {
    if (highlightedUserIndex >= 0 && userItemRefs.current[highlightedUserIndex]) {
      userItemRefs.current[highlightedUserIndex]?.scrollIntoView({ block: 'nearest' });
    }
  }, [highlightedUserIndex]);

  useEffect(() => {
    if (!userDropdownOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (userDropdownRef.current && !userDropdownRef.current.contains(e.target as Node)) {
        setUserDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [userDropdownOpen]);

  const handleUserSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedUserIndex((prev) => {
        if (selectableUsers.length === 0) return 0;
        return prev < selectableUsers.length - 1 ? prev + 1 : prev;
      });
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedUserIndex((prev) => {
        if (selectableUsers.length === 0) return 0;
        return prev > 0 ? prev - 1 : 0;
      });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (selectableUsers.length > 0) {
        const indexToSelect =
          highlightedUserIndex >= 0 && highlightedUserIndex < selectableUsers.length
            ? highlightedUserIndex
            : 0;
        const userToSelect = selectableUsers[indexToSelect];
        if (userToSelect) {
          setSelectedUser(userToSelect);
          setUserDropdownOpen(false);
        }
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setUserDropdownOpen(false);
    }
  };

  const otherProjectOptions = projectOptions.filter((project) =>
    !recentProjects.some((recent) => recent.toLocaleLowerCase() === project.toLocaleLowerCase())
  );

  const addNewProject = () => {
    const cleanName = newProjectName.trim();
    if (!cleanName) return;

    const existingProject = [...recentProjects, ...projectOptions].find(
      (project) => project.toLocaleLowerCase() === cleanName.toLocaleLowerCase()
    );
    const project = existingProject || cleanName;
    setSelectedProject(project);
    setProjectOptions((current) => current.some(
      (item) => item.toLocaleLowerCase() === project.toLocaleLowerCase()
    ) ? current : [...current, project]);
    setNewProjectName('');
    setShowNewProjectInput(false);
  };

  const addNewSubSection = async () => {
    const cleanSub = newSubSectionName.trim();
    if (!cleanSub) return;

    const existingSub = subSectionOptions.find(
      (s) => s.toLocaleLowerCase() === cleanSub.toLocaleLowerCase()
    );
    const sub = existingSub || cleanSub;
    setSelectedSubSection(sub);
    setSubSectionOptions((current) => current.some(
      (item) => item.toLocaleLowerCase() === sub.toLocaleLowerCase()
    ) ? current : [...current, sub]);
    setNewSubSectionName('');
    setShowNewSubSectionInput(false);

    // Persistir inmediatamente en la empresa seleccionada para que no se pierda
    const project = selectedProject.trim();
    if (project) {
      try {
        await ticketService.addSubSection(project, sub);
      } catch (err) {
        console.warn('Error guardando subsección:', err);
      }
    }
  };

  return (
    <div ref={containerRef} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {/* Dev User Selector */}
      {isDev && (
        <div style={{
          backgroundColor: '#f8fafc',
          border: '1px solid #e2e8f0',
          borderRadius: '10px',
          padding: '0.75rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.5rem',
          position: 'relative'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#475569', display: 'flex', alignItems: 'center', gap: '5px' }}>
              <User size={14} color="#0284c7" /> Crear a nombre de (Solicitante):
            </span>
            <span style={{ fontSize: '0.7rem', color: '#0369a1', fontWeight: 600, backgroundColor: '#e0f2fe', padding: '2px 6px', borderRadius: '4px' }}>
              Modo Dev
            </span>
          </div>

          <div ref={userDropdownRef} style={{ position: 'relative' }}>
            <button
              type="button"
              onClick={() => setUserDropdownOpen(!userDropdownOpen)}
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '0.5rem 0.75rem',
                backgroundColor: '#ffffff',
                border: '1px solid #cbd5e1',
                borderRadius: '8px',
                cursor: 'pointer',
                textAlign: 'left'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', overflow: 'hidden' }}>
                <UserAvatar
                  avatar={selectedUser?.avatar}
                  name={selectedUser?.name || selectedUser?.email || ''}
                  size={24}
                />
                <div style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                  <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#1e293b', whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>
                    {selectedUser ? (
                      selectedUser.id === currentUser?.id ? `Yo mismo (${selectedUser.name})` : selectedUser.name
                    ) : 'Seleccionar usuario...'}
                  </span>
                  <span style={{ fontSize: '0.7rem', color: '#64748b', whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>
                    {selectedUser?.companyName || 'Sin empresa'} • {selectedUser?.email}
                  </span>
                </div>
              </div>
              <ChevronDown size={16} color="#64748b" />
            </button>

            {userDropdownOpen && (
              <div style={{
                position: 'absolute',
                top: '100%',
                left: 0,
                right: 0,
                marginTop: '4px',
                backgroundColor: '#ffffff',
                border: '1px solid #cbd5e1',
                borderRadius: '8px',
                boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)',
                zIndex: 50,
                maxHeight: '260px',
                display: 'flex',
                flexDirection: 'column',
                overflow: 'hidden'
              }}>
                <div style={{ padding: '0.5rem', borderBottom: '1px solid #e2e8f0', backgroundColor: '#f8fafc' }}>
                  <input
                    type="text"
                    placeholder="Buscar usuario o empresa..."
                    value={userSearchTerm}
                    onChange={(e) => setUserSearchTerm(e.target.value)}
                    onKeyDown={handleUserSearchKeyDown}
                    autoFocus
                    style={{
                      width: '100%',
                      padding: '0.35rem 0.6rem',
                      fontSize: '0.8rem',
                      borderRadius: '6px',
                      border: '1px solid #cbd5e1',
                      outline: 'none'
                    }}
                  />
                </div>

                <div style={{ overflowY: 'auto', flex: 1, padding: '0.25rem 0' }}>
                  {/* Opción Dev Actual */}
                  {currentUser && (
                    <div
                      ref={(el) => {
                        userItemRefs.current[0] = el;
                      }}
                      onClick={() => {
                        setSelectedUser(currentUser);
                        setUserDropdownOpen(false);
                      }}
                      onMouseEnter={() => setHighlightedUserIndex(0)}
                      style={{
                        padding: '0.5rem 0.75rem',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        cursor: 'pointer',
                        backgroundColor: highlightedUserIndex === 0
                          ? '#e0f2fe'
                          : (selectedUser?.id === currentUser.id ? '#f0f9ff' : 'transparent'),
                        borderBottom: '1px dashed #e2e8f0',
                        transition: 'background-color 0.1s ease'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <UserAvatar avatar={currentUser.avatar} name={currentUser.name} size={22} />
                        <div>
                          <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#0369a1' }}>
                            ⭐ Mi usuario (Dev: {currentUser.name})
                          </div>
                          <div style={{ fontSize: '0.68rem', color: '#64748b' }}>
                            {currentUser.email}
                          </div>
                        </div>
                      </div>
                      {selectedUser?.id === currentUser.id && <Check size={14} color="#0284c7" />}
                    </div>
                  )}

                  {filteredUsers
                    .filter(u => u.id !== currentUser?.id)
                    .map((u, i) => {
                      const itemIndex = currentUser ? i + 1 : i;
                      const isSelected = selectedUser?.id === u.id;
                      const isHighlighted = highlightedUserIndex === itemIndex;
                      return (
                        <div
                          key={u.id}
                          ref={(el) => {
                            userItemRefs.current[itemIndex] = el;
                          }}
                          onClick={() => {
                            setSelectedUser(u);
                            setUserDropdownOpen(false);
                          }}
                          onMouseEnter={() => setHighlightedUserIndex(itemIndex)}
                          style={{
                            padding: '0.45rem 0.75rem',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            cursor: 'pointer',
                            backgroundColor: isHighlighted
                              ? '#e0f2fe'
                              : (isSelected ? '#f0f9ff' : 'transparent'),
                            transition: 'background-color 0.1s ease'
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', overflow: 'hidden' }}>
                            <UserAvatar avatar={u.avatar} name={u.name} size={22} />
                            <div style={{ overflow: 'hidden' }}>
                              <div style={{ fontSize: '0.8rem', fontWeight: 600, color: '#1e293b', whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>
                                {u.name || u.email}
                              </div>
                              <div style={{ fontSize: '0.68rem', color: '#64748b', whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>
                                {u.companyName ? `🏢 ${u.companyName}` : 'Sin empresa'} • {u.email}
                              </div>
                            </div>
                          </div>
                          {isSelected && <Check size={14} color="#0284c7" />}
                        </div>
                      );
                    })}

                  {selectableUsers.length === 0 && (
                    <div style={{ padding: '0.75rem', textAlign: 'center', fontSize: '0.75rem', color: '#94a3b8' }}>
                      No se encontraron usuarios
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <div style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '0.5rem',
        padding: '0.6rem 0.75rem',
        border: '1px solid #e2e8f0',
        borderRadius: '10px',
        backgroundColor: '#f8fafc'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.4rem' }}>
          <label style={{ fontSize: '0.8rem', fontWeight: 700, color: '#334155', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <Building2 size={15} color="#0284c7" /> Proyecto:
          </label>
        </div>

        {/* Burbujas de proyectos + selector compacto "Otro / +" */}
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.35rem' }}>
          {recentProjects.map((project) => {
            const isSelected = selectedProject.toLocaleLowerCase() === project.toLocaleLowerCase();
            return (
              <button
                key={project}
                type="button"
                disabled={projectsLoading}
                aria-pressed={isSelected}
                onClick={() => setSelectedProject(isSelected ? '' : project)}
                style={{
                  border: `1px solid ${isSelected ? '#0284c7' : '#cbd5e1'}`,
                  borderRadius: '999px',
                  padding: '0.28rem 0.65rem',
                  backgroundColor: isSelected ? '#e0f2fe' : '#fff',
                  color: isSelected ? '#0369a1' : '#475569',
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  cursor: projectsLoading ? 'not-allowed' : 'pointer',
                  transition: 'all 0.15s ease'
                }}
              >
                {project}
              </button>
            );
          })}

          {/* Si el proyecto seleccionado proviene de "Otro", mostrarlo también como burbuja seleccionada */}
          {selectedProject && !recentProjects.some((p) => p.toLocaleLowerCase() === selectedProject.toLocaleLowerCase()) && (
            <button
              type="button"
              aria-pressed={true}
              onClick={() => setSelectedProject('')}
              style={{
                border: '1px solid #0284c7',
                borderRadius: '999px',
                padding: '0.28rem 0.65rem',
                backgroundColor: '#e0f2fe',
                color: '#0369a1',
                fontSize: '0.75rem',
                fontWeight: 600,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.3rem'
              }}
            >
              {selectedProject}
              <X size={12} />
            </button>
          )}

          {/* Menú desplegable compacto "Otro..." con opciones y opción "+" */}
          <div style={{ position: 'relative', display: 'inline-block' }}>
            <select
              aria-label="Otro proyecto o añadir nuevo"
              value=""
              onChange={(e) => {
                const val = e.target.value;
                if (val === '__NEW_PROJECT__') {
                  setShowNewProjectInput(true);
                } else if (val) {
                  setSelectedProject(val);
                }
              }}
              disabled={projectsLoading}
              style={{
                appearance: 'none',
                WebkitAppearance: 'none',
                border: '1px dashed #94a3b8',
                borderRadius: '999px',
                padding: '0.28rem 0.65rem',
                backgroundColor: '#ffffff',
                color: '#64748b',
                fontSize: '0.75rem',
                fontWeight: 600,
                cursor: projectsLoading ? 'not-allowed' : 'pointer',
                outline: 'none',
                textAlign: 'center'
              }}
            >
              <option value="" disabled hidden>
                Otro... ▾
              </option>
              {otherProjectOptions.map((project) => (
                <option key={project} value={project}>
                  {project}
                </option>
              ))}
              <option value="__NEW_PROJECT__">➕ + Nuevo proyecto...</option>
            </select>
          </div>
        </div>

        {/* Input inline si el usuario eligió crear nuevo proyecto */}
        {showNewProjectInput && (
          <div style={{ display: 'flex', gap: '0.4rem', marginTop: '0.1rem', alignItems: 'center' }}>
            <input
              type="text"
              className="form-input"
              placeholder="Nombre del nuevo proyecto"
              value={newProjectName}
              onChange={(event) => setNewProjectName(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  addNewProject();
                } else if (event.key === 'Escape') {
                  setShowNewProjectInput(false);
                }
              }}
              autoFocus
              style={{ fontSize: '0.78rem', padding: '0.3rem 0.55rem' }}
            />
            <button
              type="button"
              onClick={addNewProject}
              disabled={!newProjectName.trim()}
              className="btn btn-primary"
              style={{ whiteSpace: 'nowrap', padding: '0.3rem 0.65rem', fontSize: '0.75rem' }}
            >
              Añadir
            </button>
            <button
              type="button"
              onClick={() => {
                setShowNewProjectInput(false);
                setNewProjectName('');
              }}
              style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8', padding: '2px' }}
              title="Cancelar"
            >
              <X size={15} />
            </button>
          </div>
        )}

        {/* Subsección vinculada (sólo aparece si hay un proyecto elegido) */}
        {selectedProject && (
          <div style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: '0.35rem',
            paddingTop: '0.4rem',
            borderTop: '1px solid #e2e8f0',
            marginTop: '0.1rem'
          }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#0f766e', display: 'inline-flex', alignItems: 'center', gap: '0.25rem', marginRight: '0.2rem' }}>
              <Layers size={13} color="#0d9488" /> Subsección:
            </span>

            {/* Burbujas de subsecciones existentes */}
            {subSectionOptions.map((sub) => {
              const isSelected = selectedSubSection.toLocaleLowerCase() === sub.toLocaleLowerCase();
              return (
                <button
                  key={sub}
                  type="button"
                  disabled={subSectionsLoading}
                  aria-pressed={isSelected}
                  onClick={() => setSelectedSubSection(isSelected ? '' : sub)}
                  style={{
                    border: `1px solid ${isSelected ? '#0d9488' : '#cbd5e1'}`,
                    borderRadius: '999px',
                    padding: '0.24rem 0.6rem',
                    backgroundColor: isSelected ? '#ccfbf1' : '#ffffff',
                    color: isSelected ? '#0f766e' : '#475569',
                    fontSize: '0.72rem',
                    fontWeight: 600,
                    cursor: subSectionsLoading ? 'not-allowed' : 'pointer',
                    transition: 'all 0.15s ease'
                  }}
                >
                  {sub}
                </button>
              );
            })}

            {/* Si no se está mostrando el input de nueva subsección, mostrar el botón sutil "+ subsección" */}
            {!showNewSubSectionInput && (
              <button
                type="button"
                onClick={() => setShowNewSubSectionInput(true)}
                disabled={subSectionsLoading}
                style={{
                  border: '1px dashed #99f6e4',
                  borderRadius: '999px',
                  padding: '0.24rem 0.55rem',
                  backgroundColor: '#f0fdfa',
                  color: '#0d9488',
                  fontSize: '0.72rem',
                  fontWeight: 600,
                  cursor: subSectionsLoading ? 'not-allowed' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.2rem'
                }}
              >
                <Plus size={11} /> {subSectionOptions.length > 0 ? 'Otra' : 'Subsección'}
              </button>
            )}

            {/* Input inline para crear nueva subsección */}
            {showNewSubSectionInput && (
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Nombre de subsección..."
                  value={newSubSectionName}
                  onChange={(event) => setNewSubSectionName(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault();
                      addNewSubSection();
                    } else if (event.key === 'Escape') {
                      setShowNewSubSectionInput(false);
                    }
                  }}
                  autoFocus
                  style={{ fontSize: '0.74rem', padding: '0.25rem 0.45rem', width: '150px' }}
                />
                <button
                  type="button"
                  onClick={addNewSubSection}
                  disabled={!newSubSectionName.trim()}
                  className="btn btn-primary"
                  style={{ whiteSpace: 'nowrap', padding: '0.25rem 0.5rem', fontSize: '0.72rem', backgroundColor: '#0d9488', borderColor: '#0d9488' }}
                >
                  Añadir
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowNewSubSectionInput(false);
                    setNewSubSectionName('');
                  }}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8', padding: '2px' }}
                  title="Cancelar"
                >
                  <X size={14} />
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Tabs */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', backgroundColor: '#f1f5f9', padding: '0.25rem', borderRadius: '10px' }}>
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
          <Image size={16} /> Note / Files / Voice
        </button>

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
          <Video size={16} /> Screen Clip ({maxDurationSeconds}s)
        </button>
      </div>

      {/* TAB 1: SCREEN RECORDER */}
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
            maxDurationSeconds={maxDurationSeconds}
            onSelectScreen={onSelectScreen}
            onStartRecord={onStartRecord}
            onStopRecord={onStopRecord}
            onResetRecord={onResetRecord}
            onOpenPip={onOpenPip}
            isPipOpen={isPipOpen}
          />

          {renderDropzone('screen')}

          {recordedResult && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginTop: '0.25rem' }}>
              <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: '1rem' }}>
                {isDev && (
                  <label style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '8px',
                    cursor: 'pointer',
                    userSelect: 'none'
                  }}>
                    <div style={{
                      position: 'relative',
                      width: '32px',
                      height: '18px',
                      backgroundColor: isBacklog ? '#64748b' : '#cbd5e1',
                      borderRadius: '20px',
                      transition: 'all 0.2s ease',
                      flexShrink: 0
                    }}>
                      <input
                        type="checkbox"
                        checked={isBacklog}
                        onChange={(e) => {
                          const val = e.target.checked;
                          setIsBacklog(val);
                          if (val) setIsUrgent(false);
                        }}
                        style={{ opacity: 0, width: 0, height: 0, position: 'absolute' }}
                      />
                      <div style={{
                        position: 'absolute',
                        height: '12px',
                        width: '12px',
                        left: isBacklog ? '17px' : '3px',
                        bottom: '3px',
                        backgroundColor: 'white',
                        borderRadius: '50%',
                        transition: 'all 0.2s ease',
                        boxShadow: '0 1px 2px rgba(0,0,0,0.2)'
                      }} />
                    </div>
                    <span style={{
                      fontSize: '0.76rem',
                      fontWeight: 600,
                      color: isBacklog ? '#475569' : '#64748b'
                    }}>
                      Backlog
                    </span>
                  </label>
                )}

                <label style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  cursor: 'pointer',
                  userSelect: 'none'
                }}>
                  <div style={{
                    position: 'relative',
                    width: '32px',
                    height: '18px',
                    backgroundColor: isUrgent ? '#dc2626' : '#cbd5e1',
                    borderRadius: '20px',
                    transition: 'all 0.2s ease',
                    flexShrink: 0
                  }}>
                    <input
                      type="checkbox"
                      checked={isUrgent}
                      onChange={(e) => {
                        const val = e.target.checked;
                        setIsUrgent(val);
                        if (val) setIsBacklog(false);
                      }}
                      style={{ opacity: 0, width: 0, height: 0, position: 'absolute' }}
                    />
                    <div style={{
                      position: 'absolute',
                      height: '12px',
                      width: '12px',
                      left: isUrgent ? '17px' : '3px',
                      bottom: '3px',
                      backgroundColor: 'white',
                      borderRadius: '50%',
                      transition: 'all 0.2s ease',
                      boxShadow: '0 1px 2px rgba(0,0,0,0.2)'
                    }} />
                  </div>
                  <span style={{
                    fontSize: '0.76rem',
                    fontWeight: 600,
                    color: isUrgent ? '#dc2626' : '#64748b'
                  }}>
                    Urgente
                  </span>
                </label>
              </div>

              <button
                type="button"
                className="btn btn-primary"
                onClick={handleSubmitScreenClip}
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
      )}

      {/* TAB 2: NOTE + SCREENSHOTS + VOICE DICTATION */}
      {activeTab === 'note' && (
        <form onSubmit={handleSubmitNoteMode} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          {/* Voice Dictation Box */}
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

          {/* Text Area */}
          <div style={{ position: 'relative' }}>
            <textarea
              ref={noteTextareaRef}
              className="form-textarea"
              rows={3}
              placeholder="Describe what is happening or use the voice dictation above. AI will infer the title, category, and priority..."
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onPaste={(e) => {
                if (e.clipboardData) {
                  const pastedText = e.clipboardData.getData('text');
                  if (pastedText) {
                    const lineCount = (pastedText.match(/\n/g) || []).length + 1;
                    if (pastedText.length > 500 || lineCount > 6) {
                      setIsDescriptionModalOpen(true);
                    }
                  }
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                  e.preventDefault();
                  if (!submitting && !projectsLoading && (inputText.trim() || attachments.length > 0 || voiceAudioBlob)) {
                    handleSubmitNoteMode(e);
                  }
                }
              }}
              style={{ width: '100%', resize: 'none', minHeight: '80px', maxHeight: '320px', overflowY: 'auto', paddingRight: '4.5rem' }}
            />

            <div style={{ position: 'absolute', top: '8px', right: '8px', display: 'flex', alignItems: 'center', gap: '4px' }}>
              <button
                type="button"
                onClick={() => setIsDescriptionModalOpen(true)}
                title="Expandir a pantalla completa"
                style={{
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
                onMouseEnter={(e) => (e.currentTarget.style.color = '#0284c7')}
                onMouseLeave={(e) => (e.currentTarget.style.color = '#94a3b8')}
              >
                <Maximize2 size={15} />
              </button>

              {inputText && (
                <button
                  type="button"
                  onClick={() => setInputText('')}
                  title="Clear text"
                  style={{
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
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '-0.35rem', marginBottom: '0.1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
              {/* Switch compacto de Backlog (Solo Dev) */}
              {isDev && (
                <label style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  cursor: 'pointer',
                  userSelect: 'none'
                }}>
                  <div style={{
                    position: 'relative',
                    width: '32px',
                    height: '18px',
                    backgroundColor: isBacklog ? '#64748b' : '#cbd5e1',
                    borderRadius: '20px',
                    transition: 'all 0.2s ease',
                    flexShrink: 0
                  }}>
                    <input
                      type="checkbox"
                      checked={isBacklog}
                      onChange={(e) => {
                        const val = e.target.checked;
                        setIsBacklog(val);
                        if (val) setIsUrgent(false);
                      }}
                      style={{ opacity: 0, width: 0, height: 0, position: 'absolute' }}
                    />
                    <div style={{
                      position: 'absolute',
                      height: '12px',
                      width: '12px',
                      left: isBacklog ? '17px' : '3px',
                      bottom: '3px',
                      backgroundColor: 'white',
                      borderRadius: '50%',
                      transition: 'all 0.2s ease',
                      boxShadow: '0 1px 2px rgba(0,0,0,0.2)'
                    }} />
                  </div>
                  <span style={{
                    fontSize: '0.76rem',
                    fontWeight: 600,
                    color: isBacklog ? '#475569' : '#64748b'
                  }}>
                    Backlog
                  </span>
                </label>
              )}

              {/* Switch compacto de Urgente */}
              <label style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                cursor: 'pointer',
                userSelect: 'none'
              }}>
                <div style={{
                  position: 'relative',
                  width: '32px',
                  height: '18px',
                  backgroundColor: isUrgent ? '#dc2626' : '#cbd5e1',
                  borderRadius: '20px',
                  transition: 'all 0.2s ease',
                  flexShrink: 0
                }}>
                  <input
                    type="checkbox"
                    checked={isUrgent}
                    onChange={(e) => {
                      const val = e.target.checked;
                      setIsUrgent(val);
                      if (val) setIsBacklog(false);
                    }}
                    style={{ opacity: 0, width: 0, height: 0, position: 'absolute' }}
                  />
                  <div style={{
                    position: 'absolute',
                    height: '12px',
                    width: '12px',
                    left: isUrgent ? '17px' : '3px',
                    bottom: '3px',
                    backgroundColor: 'white',
                    borderRadius: '50%',
                    transition: 'all 0.2s ease',
                    boxShadow: '0 1px 2px rgba(0,0,0,0.2)'
                  }} />
                </div>
                <span style={{
                  fontSize: '0.76rem',
                  fontWeight: 600,
                  color: isUrgent ? '#dc2626' : '#64748b'
                }}>
                  Urgente
                </span>
              </label>
            </div>

            <span style={{ fontSize: '0.68rem', color: '#94a3b8', userSelect: 'none', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
              Press <kbd style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '3px', padding: '0px 4px', fontSize: '0.65rem', color: '#94a3b8', fontFamily: 'inherit' }}>Ctrl</kbd> + <kbd style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '3px', padding: '0px 4px', fontSize: '0.65rem', color: '#94a3b8', fontFamily: 'inherit' }}>Enter</kbd> to submit
            </span>
          </div>

          {/* Dropzone */}
          {renderDropzone('note')}

          {/* Submit Button */}
          <button
            type="submit"
            className="btn btn-primary"
            disabled={submitting || projectsLoading || (!inputText.trim() && attachments.length === 0 && !voiceAudioBlob)}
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
      )}

      {/* Lightbox Modal */}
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

      {/* Modal Grande para Redacción Amplia de la Descripción */}
      {isDescriptionModalOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.7)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 10001,
            padding: '1.5rem'
          }}
          onClick={() => setIsDescriptionModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '16px',
              width: '100%',
              maxWidth: '920px',
              height: '85vh',
              maxHeight: '820px',
              display: 'flex',
              flexDirection: 'column',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.35)',
              border: '1px solid #cbd5e1',
              overflow: 'hidden'
            }}
          >
            {/* Modal Header */}
            <div
              style={{
                padding: '1rem 1.5rem',
                borderBottom: '1px solid #e2e8f0',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                backgroundColor: '#f8fafc'
              }}
            >
              <div>
                <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Sparkles size={18} color="#0284c7" />
                  Descripción detallada del ticket
                </h3>
                <p style={{ margin: '3px 0 0', fontSize: '0.8rem', color: '#64748b' }}>
                  Pega o edita cómodamente textos largos, registros o instrucciones paso a paso.
                </p>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <button
                  type="button"
                  onClick={() => setIsDescriptionModalOpen(false)}
                  title="Minimizar (conserva el texto escrito)"
                  style={{
                    background: '#ffffff',
                    border: '1px solid #cbd5e1',
                    borderRadius: '6px',
                    cursor: 'pointer',
                    color: '#475569',
                    padding: '6px 12px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    transition: 'all 0.15s ease'
                  }}
                >
                  <Minimize2 size={14} />
                  <span>Minimizar</span>
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div style={{ flex: 1, padding: '1.25rem 1.5rem', display: 'flex', flexDirection: 'column' }}>
              <textarea
                ref={modalTextareaRef}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    e.preventDefault();
                    setIsDescriptionModalOpen(false);
                  }
                }}
                placeholder="Describe qué está ocurriendo, pega trazas de error, registros o detalles adicionales..."
                style={{
                  flex: 1,
                  width: '100%',
                  border: '1px solid #cbd5e1',
                  borderRadius: '10px',
                  padding: '1rem',
                  fontSize: '0.95rem',
                  lineHeight: '1.5',
                  fontFamily: 'inherit',
                  color: '#1e293b',
                  resize: 'none',
                  outline: 'none',
                  boxShadow: 'inset 0 1px 2px rgba(0, 0, 0, 0.05)'
                }}
              />
            </div>

            {/* Modal Footer */}
            <div
              style={{
                padding: '0.9rem 1.5rem',
                borderTop: '1px solid #e2e8f0',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                backgroundColor: '#f8fafc'
              }}
            >
              <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                Pulsa <kbd style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '3px', padding: '1px 5px' }}>Esc</kbd> para minimizar
              </span>

              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setIsDescriptionModalOpen(false)}
                style={{
                  fontSize: '0.85rem',
                  padding: '0.5rem 1.25rem',
                  fontWeight: 600,
                  backgroundColor: '#0284c7'
                }}
              >
                Listo, guardar en formulario
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
