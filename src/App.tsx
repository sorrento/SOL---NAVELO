import React, { useState, useEffect } from 'react';
import { useAuth } from './context/AuthContext';
import { useScreenRecorder } from './hooks/useScreenRecorder';
import { usePipWidget } from './hooks/usePipWidget';
import { Header } from './components/header/Header';
import { FloatingPipWidget } from './components/recorder/FloatingPipWidget';
import { SmartTicketCreator } from './components/ticket-form/SmartTicketCreator';
import { UserTicketList } from './components/user-view/UserTicketList';
import { KanbanBoard } from './components/dev-kanban/KanbanBoard';
import { TicketDetailModal } from './components/ticket-detail/TicketDetailModal';
import { Ticket } from './types/ticket';
import { ticketService, checkFirebaseConnection } from './services/ticketService';
import { Mail, Sparkles, AlertTriangle, Inbox, Layers } from 'lucide-react';




export function App() {
  const { currentUser, isDev } = useAuth();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [activeDevView, setActiveDevView] = useState<'kanban' | 'list'>('kanban');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const recorder = useScreenRecorder();
  const pip = usePipWidget();

  useEffect(() => {
    checkFirebaseConnection();
    const unsub = ticketService.subscribeTickets((list) => {
      setTickets(list);
      if (selectedTicket) {
        const found = list.find((t) => t.id === selectedTicket.id);
        if (found) setSelectedTicket(found);
      }
    });
    return () => unsub();
  }, [selectedTicket?.id]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const handleQuickSaveFromPip = async () => {
    const ticketId = `TCK-${Math.floor(100000 + Math.random() * 900000)}`;
    let videoUrl: string | undefined;
    let videoStoragePath: string | undefined;

    if (recorder.recordedResult?.blob) {
      const uploadRes = await ticketService.uploadVideo(ticketId, recorder.recordedResult.blob);
      videoUrl = uploadRes.videoUrl;
      videoStoragePath = uploadRes.storagePath;
    }

    const newTicket: Ticket = {
      id: ticketId,
      title: 'Clip de pantalla en análisis...',
      description: 'Procesando contenido audiovisual con Gemini 3.5...',
      category: 'bug',
      priority: 'normal',
      status: 'abierto',
      authorId: currentUser.id,
      authorName: currentUser.name,
      authorEmail: currentUser.email,
      videoUrl,
      videoStoragePath,
      clipDuration: recorder.recordedResult?.duration,
      clipSize: recorder.recordedResult?.size,
      creationMethod: 'screen_recording',
      commentCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    await ticketService.createTicket(newTicket);
    showToast(`Ticket #${ticketId} enviado y procesándose con IA`);
  };

  const visibleTickets = isDev
    ? tickets
    : tickets.filter((t) => t.authorId === currentUser.id);

  // Tickets pendientes de ser procesados por la Cloud Function
  const pendingAiTickets = tickets.filter((t) => t.aiProcessed === false);

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', backgroundColor: 'var(--bg-main)' }}>
      {/* Header */}
      <Header
        activeView={activeDevView}
        onToggleView={setActiveDevView}
      />

      {/* Banner de Estado Informativo */}
      <div style={{
        backgroundColor: isDev ? '#f5f3ff' : '#f0f9ff',
        borderBottom: `1px solid ${isDev ? '#ddd6fe' : '#bae6fd'}`,
        padding: '0.5rem 1.5rem',
        fontSize: '0.8rem',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '0.5rem',
        color: isDev ? '#5b21b6' : '#0369a1'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <span style={{ fontWeight: 700 }}>{isDev ? 'MODO DESARROLLADOR' : 'MODO USUARIO'}</span>
          <span>•</span>
          <span>Activo como: <strong>{currentUser.name}</strong> ({currentUser.email})</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', backgroundColor: '#ede9fe', color: '#6d28d9', padding: '0.15rem 0.5rem', borderRadius: '6px', fontWeight: 700 }}>
            <Sparkles size={13} color="#7c3aed" /> Gemini 3.5 en Cloud Function
          </span>
          <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', color: '#64748b' }}>
            <Mail size={13} /> Resend Backend
          </span>
        </div>
      </div>

      {/* AVISO DE ERROR SI EL EMULADOR / BACKEND NO ESTÁ CORRIENDO */}
      {pendingAiTickets.length > 0 && (
        <div style={{
          backgroundColor: '#fef2f2',
          borderBottom: '2px solid #ef4444',
          padding: '0.75rem 1.5rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          color: '#991b1b',
          fontSize: '0.85rem'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <AlertTriangle size={18} color="#ef4444" />
            <div>
              <strong>Hay {pendingAiTickets.length} ticket(s) esperando procesamiento por la Cloud Function de Gemini.</strong>
              <div style={{ fontSize: '0.75rem', color: '#b91c1c', marginTop: '2px' }}>
                Si estás en local, recuerda encender el emulador con: <code style={{ backgroundColor: '#fee2e2', padding: '1px 5px', borderRadius: '3px', fontWeight: 'bold' }}>firebase emulators:start --only functions --project artbpo</code>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Contenido */}
      <main style={{ maxWidth: '1600px', width: '100%', margin: '0 auto', padding: '1.5rem', flex: 1 }}>
        {!isDev ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(360px, 490px) 1fr', gap: '1.5rem', alignItems: 'start' }}>
            {/* Creador de Tickets Inteligente (Zero Manual Input) */}
            <div className="card" style={{ padding: '1.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.25rem' }}>
                <h2 style={{ fontSize: '1.15rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Sparkles size={18} color="var(--primary)" /> Nuevo Ticket Inteligente
                </h2>
                <span style={{ fontSize: '0.7rem', fontWeight: 700, backgroundColor: '#ede9fe', color: '#6d28d9', padding: '0.15rem 0.4rem', borderRadius: '6px' }}>
                  Auto-Triaje con IA
                </span>
              </div>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '1.25rem' }}>
                Abre el control flotante para grabar la pantalla (10s) o pega una captura con nota/dictado.
              </p>

              <SmartTicketCreator
                recorderState={recorder.state}
                remaining={recorder.remaining}
                progress={recorder.progress}
                volume={recorder.volume}
                hasStream={recorder.hasStream}
                recordedResult={recorder.recordedResult}
                onStartRecord={(withMic) => recorder.startRecording(withMic)}
                onStopRecord={recorder.stopRecording}
                onResetRecord={recorder.resetRecording}
                onOpenPip={() => pip.openPip(380, 300)}
                isPipOpen={pip.isOpen}
                onTicketCreated={(t) => {
                  showToast(`Ticket #${t.id} creado con éxito y analizado por IA`);
                  recorder.resetRecording();
                }}
              />
            </div>

            {/* Listado de Mis Tickets */}
            <div className="card" style={{ padding: '1.5rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                <h2 style={{ fontSize: '1.15rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Inbox size={18} color="var(--primary)" /> Mis Tickets Reportados
                </h2>
                <span style={{ fontSize: '0.75rem', fontWeight: 700, backgroundColor: '#e2e8f0', padding: '0.2rem 0.5rem', borderRadius: '12px' }}>
                  {visibleTickets.length} tickets
                </span>
              </div>

              <UserTicketList
                tickets={visibleTickets}
                onSelectTicket={(t) => setSelectedTicket(t)}
              />
            </div>
          </div>
        ) : (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <div>
                <h2 style={{ fontSize: '1.25rem', fontWeight: 800 }}>
                  Gestión Técnica de Tickets (Dev Team)
                </h2>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  Arrastra los tickets entre las columnas para cambiar su estado o haz clic para ver vídeo, captura, audio y comentarios.
                </p>
              </div>
              <div style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--primary)' }}>
                Total: {tickets.length} tickets en sistema
              </div>
            </div>

            {activeDevView === 'kanban' ? (
              <KanbanBoard
                tickets={tickets}
                onSelectTicket={(t) => setSelectedTicket(t)}
              />
            ) : (
              <div className="card" style={{ padding: '1.5rem' }}>
                <UserTicketList
                  tickets={tickets}
                  onSelectTicket={(t) => setSelectedTicket(t)}
                />
              </div>
            )}
          </div>
        )}
      </main>

      {/* Modal de Detalle */}
      <TicketDetailModal
        ticket={selectedTicket}
        onClose={() => setSelectedTicket(null)}
      />

      {/* Picture-in-Picture Widget */}
      {pip.isOpen && pip.pipWindow && (
        <FloatingPipWidget
          pipWindow={pip.pipWindow}
          recorderState={recorder.state}
          elapsed={recorder.elapsed}
          remaining={recorder.remaining}
          progress={recorder.progress}
          volume={recorder.volume}
          recordedResult={recorder.recordedResult}
          hasStream={recorder.hasStream}
          onStartRecord={() => recorder.startRecording(true)}
          onStopRecord={recorder.stopRecording}
          onResetRecord={recorder.resetRecording}
          onQuickSave={handleQuickSaveFromPip}
        />
      )}

      {/* Toast */}
      {toastMessage && (
        <div style={{
          position: 'fixed',
          bottom: '1.5rem',
          right: '1.5rem',
          backgroundColor: '#0f172a',
          color: 'white',
          padding: '0.75rem 1.25rem',
          borderRadius: '8px',
          boxShadow: 'var(--shadow-lg)',
          fontSize: '0.875rem',
          fontWeight: 600,
          zIndex: 9999,
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem'
        }}>
          <span>✨</span> {toastMessage}
        </div>
      )}
    </div>
  );
}

export default App;
