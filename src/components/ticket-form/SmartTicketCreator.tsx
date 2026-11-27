import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Video, Image } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { RecorderResult } from '../../hooks/useScreenRecorder';
import { Ticket, TicketAttachment } from '../../types/ticket';
import { UserProfile, isSystemAdminEmail } from '../../types/user';
import { ticketService, MAX_ATTACHMENT_SIZE_BYTES, MAX_ATTACHMENT_SIZE_MB } from '../../services/ticketService';
import { userService } from '../../services/userService';
import { ImageLightboxModal } from '../common/ImageLightboxModal';
import { uniqueCompanyNames } from '../../utils/companyUtils';

import { AttachedItem, CreatorTab, DictationLang } from './types';
import { UserSelectDropdown } from './UserSelectDropdown';
import { ProjectSubSectionSelector } from './ProjectSubSectionSelector';
import { ScreenRecorderTab } from './ScreenRecorderTab';
import { NoteTab } from './NoteTab';
import { DescriptionModal } from './DescriptionModal';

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
  const [activeTab, setActiveTab] = useState<CreatorTab>('note');
  const [isUrgent, setIsUrgent] = useState<boolean>(false);
  const [isBacklog, setIsBacklog] = useState<boolean>(false);

  // Dev user selection state
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(currentUser);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [userSearchTerm, setUserSearchTerm] = useState('');

  // Projects state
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

  // Common state
  const [inputText, setInputText] = useState('');
  const [attachments, setAttachments] = useState<AttachedItem[]>([]);
  const [activeImageIndex, setActiveImageIndex] = useState<number | null>(null);
  const [dictationLang, setDictationLang] = useState<DictationLang>(() => {
    return (localStorage.getItem('ticketator_dictation_lang') as DictationLang) || 'es';
  });
  const [voiceAudioBlob, setVoiceAudioBlob] = useState<{ blob: Blob; url: string; duration: number } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [isDescriptionModalOpen, setIsDescriptionModalOpen] = useState(false);

  const screenFileInputRef = useRef<HTMLInputElement | null>(null);
  const noteFileInputRef = useRef<HTMLInputElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Fetch all users if dev
  useEffect(() => {
    if (!isDev) return;
    const unsub = userService.subscribeAllUsers((users) => {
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

  // Load recent projects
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
      setSelectedProject((prev) => prev.trim() ? prev : (recent[0] || defaultProject));
    }).catch((error) => {
      if (!active) return;
      console.error('Error cargando los proyectos del ticket:', error);
      setSelectedProject((prev) => prev.trim() ? prev : defaultProject);
    }).finally(() => {
      if (active) setProjectsLoading(false);
    });

    return () => {
      active = false;
    };
  }, [effectiveAuthor?.id, effectiveAuthor?.companyName, effectiveAuthor?.email]);

  // Fetch subsections when selected project changes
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

  // Add files to attachments
  const addFilesToAttachments = (files: FileList | File[]) => {
    const newItems: AttachedItem[] = [];
    const oversizedNames: string[] = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      if (file.size > MAX_ATTACHMENT_SIZE_BYTES) {
        const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
        oversizedNames.push(`${file.name} (${sizeMb} MB)`);
        continue;
      }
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

    if (oversizedNames.length > 0) {
      toast.warning(
        `El tamaño máximo por archivo es de ${MAX_ATTACHMENT_SIZE_MB} MB (${oversizedNames.join(', ')}). Como alternativa, súbelo a Google Drive y pega el enlace en la descripción del ticket.`,
        'Archivo demasiado grande'
      );
    }

    if (newItems.length > 0) {
      setAttachments((prev) => [...prev, ...newItems]);
    }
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

  const removeVoiceAudio = () => {
    if (voiceAudioBlob?.url) URL.revokeObjectURL(voiceAudioBlob.url);
    setVoiceAudioBlob(null);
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

    const projectName = selectedProject.trim() || undefined;
    if (!projectName) {
      toast.warning('Por favor selecciona un proyecto/aplicación antes de enviar el ticket.', 'Proyecto requerido');
      return;
    }

    setSubmitting(true);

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
      const message = err instanceof Error ? err.message : 'An error occurred while submitting the screen clip.';
      toast.error(message, 'Submission Error');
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

    const projectName = selectedProject.trim() || undefined;
    if (!projectName) {
      toast.warning('Por favor selecciona un proyecto/aplicación antes de enviar el ticket.', 'Proyecto requerido');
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
      const message = err instanceof Error ? err.message : 'An error occurred while processing the ticket.';
      toast.error(message, 'Creation Failed');
    } finally {
      setSubmitting(false);
    }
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
        <UserSelectDropdown
          currentUser={currentUser}
          selectedUser={selectedUser}
          onSelectUser={(u) => setSelectedUser(u)}
          selectableUsers={selectableUsers}
          userDropdownOpen={userDropdownOpen}
          setUserDropdownOpen={setUserDropdownOpen}
          userSearchTerm={userSearchTerm}
          setUserSearchTerm={setUserSearchTerm}
        />
      )}

      {/* Project & Subsection Selector */}
      <ProjectSubSectionSelector
        selectedProject={selectedProject}
        setSelectedProject={setSelectedProject}
        recentProjects={recentProjects}
        projectOptions={projectOptions}
        projectsLoading={projectsLoading}
        showNewProjectInput={showNewProjectInput}
        setShowNewProjectInput={setShowNewProjectInput}
        newProjectName={newProjectName}
        setNewProjectName={setNewProjectName}
        addNewProject={addNewProject}
        selectedSubSection={selectedSubSection}
        setSelectedSubSection={setSelectedSubSection}
        subSectionOptions={subSectionOptions}
        subSectionsLoading={subSectionsLoading}
        showNewSubSectionInput={showNewSubSectionInput}
        setShowNewSubSectionInput={setShowNewSubSectionInput}
        newSubSectionName={newSubSectionName}
        setNewSubSectionName={setNewSubSectionName}
        addNewSubSection={addNewSubSection}
      />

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
        <ScreenRecorderTab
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
          attachments={attachments}
          fileInputRef={screenFileInputRef}
          onAddFiles={addFilesToAttachments}
          onRemoveAttachment={removeAttachment}
          onOpenLightbox={(idx) => setActiveImageIndex(idx)}
          isDev={isDev}
          isUrgent={isUrgent}
          setIsUrgent={setIsUrgent}
          isBacklog={isBacklog}
          setIsBacklog={setIsBacklog}
          onSubmit={handleSubmitScreenClip}
          submitting={submitting}
          projectsLoading={projectsLoading}
        />
      )}

      {/* TAB 2: NOTE + SCREENSHOTS + VOICE DICTATION */}
      {activeTab === 'note' && (
        <NoteTab
          dictationLang={dictationLang}
          setDictationLang={setDictationLang}
          voiceAudioBlob={voiceAudioBlob}
          setVoiceAudioBlob={setVoiceAudioBlob}
          inputText={inputText}
          setInputText={setInputText}
          onExpandModal={() => setIsDescriptionModalOpen(true)}
          onSubmit={handleSubmitNoteMode}
          attachments={attachments}
          fileInputRef={noteFileInputRef}
          onAddFiles={addFilesToAttachments}
          onRemoveAttachment={removeAttachment}
          onOpenLightbox={(idx) => setActiveImageIndex(idx)}
          isDev={isDev}
          isUrgent={isUrgent}
          setIsUrgent={setIsUrgent}
          isBacklog={isBacklog}
          setIsBacklog={setIsBacklog}
          submitting={submitting}
          projectsLoading={projectsLoading}
        />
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
      <DescriptionModal
        isOpen={isDescriptionModalOpen}
        onClose={() => setIsDescriptionModalOpen(false)}
        inputText={inputText}
        setInputText={setInputText}
      />
    </div>
  );
};
