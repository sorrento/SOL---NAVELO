import React, { useState, useEffect } from 'react';
import { useAuth } from './context/AuthContext';
import { useScreenRecorder } from './hooks/useScreenRecorder';
import { usePipWidget } from './hooks/usePipWidget';
import { Header } from './components/header/Header';
import { LoginView } from './components/auth/LoginView';
import { PendingApprovalView } from './components/auth/PendingApprovalView';
import { FloatingPipWidget } from './components/recorder/FloatingPipWidget';
import { SmartTicketCreator } from './components/ticket-form/SmartTicketCreator';
import { UserTicketList } from './components/user-view/UserTicketList';
import { KanbanBoard } from './components/dev-kanban/KanbanBoard';
import { TicketDetailModal } from './components/ticket-detail/TicketDetailModal';
import { CreateTicketModal } from './components/common/CreateTicketModal';
import { EmailerMainView } from './components/emailer/EmailerMainView';
import { isUserAuthorizedForEmailer } from './types/emailer';
import { PeerBalanceMainView } from './components/peer-balance/PeerBalanceMainView';
import { isUserAuthorizedForPeerBalance } from './types/peerBalance';
import { QuestionnaireMainView } from './components/questionnaire/QuestionnaireMainView';
import { ClientQuestionnaireView } from './components/questionnaire/ClientQuestionnaireView';
import { TimeTrackingDashboard } from './components/time-tracking/TimeTrackingDashboard';
import { Ticket } from './types/ticket';
import { TimeSession } from './types/timeSession';
import { ticketService, checkFirebaseConnection } from './services/ticketService';
import { timeSessionService } from './services/timeSessionService';
import { maintenanceService } from './services/maintenanceService';
import { dispatchQuickClipTicket } from './services/quickClipTicketService';
import { Sparkles, Inbox } from 'lucide-react';
import { useToast } from './context/ToastContext';

export function App() {
  const { currentUser, isDev, isApproved, loading, profileSyncError, retryProfileSync, signOut } = useAuth();
  const { toast } = useToast();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [timeSessions, setTimeSessions] = useState<TimeSession[]>([]);
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [activeDevView, setActiveDevView] = useState<'kanban' | 'list' | 'emailer' | 'peer-balance' | 'questionnaire' | 'time-tracking'>('kanban');
  const [isCreateTicketModalOpen, setIsCreateTicketModalOpen] = useState(false);
  const [mobileUserTab, setMobileUserTab] = useState<'create' | 'list'>('create');

  // Detectar si el usuario está accediendo a un cuestionario público mediante parámetro url (?dudas=TOKEN)
  const urlParams = new URLSearchParams(window.location.search);
  const publicDudasToken = urlParams.get('dudas');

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

      maintenanceService.runPeriodicMaintenance(list, isDev);
    });
    return () => unsub();
  }, [selectedTicket?.id, isDev]);

  useEffect(() => {
    if (!isDev) {
      setTimeSessions([]);
      return;
    }
    const unsub = timeSessionService.subscribeSessions(setTimeSessions);
    return () => unsub();
  }, [isDev]);

  const handleQuickSaveFromPip = async () => {
    if (!recorder.recordedResult?.blob || !currentUser) return;

    try {
      const ticketId = await dispatchQuickClipTicket(recorder.recordedResult, currentUser, {
        onWarning: (id, msg) => toast.warning(msg, `Clip #${id}`),
        onError: (id, err) =>
          toast.error(`No se pudo guardar el clip #${id}: ${err.message}`, 'Error en Quick Clip')
      });
      toast.ai(`Ticket #${ticketId} dispatched to background`, 'Auto Dispatched');
    } catch (err: any) {
      console.error('Error iniciando dispatchQuickClipTicket:', err);
      toast.error(err?.message || 'No se pudo iniciar la creación del ticket', 'Error en Quick Clip');
    }
  };

  // Si se accede directamente mediante el enlace público de dudas del cliente, no requerir login
  if (publicDudasToken) {
    return <ClientQuestionnaireView token={publicDudasToken} />;
  }

  // Loading State
  if (loading) {
    return (
      <div style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'var(--bg-main)',
        flexDirection: 'column',
        gap: '1rem'
      }}>
        <div style={{
          width: '48px',
          height: '48px',
          borderRadius: '50%',
          border: '3px solid #e2e8f0',
          borderTopColor: '#0284c7',
          animation: 'spin 1s linear infinite'
        }} />
        <span style={{ fontSize: '0.9rem', color: '#64748b', fontWeight: 600 }}>
          Loading Ticketator...
        </span>
        <style>{`
          @keyframes spin {
            to { transform: rotate(360deg); }
          }
        `}</style>
      </div>
    );
  }

  // If profile sync failed -> explicit error screen with retry
  if (profileSyncError) {
    return (
      <div style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'var(--bg-main)',
        padding: '1.5rem'
      }}>
        <div className="card" style={{ maxWidth: '460px', width: '100%', padding: '2rem', textAlign: 'center' }}>
          <h2 style={{ fontSize: '1.15rem', fontWeight: 800, color: '#991b1b', marginBottom: '0.5rem' }}>
            Error al sincronizar tu perfil
          </h2>
          <p style={{ fontSize: '0.88rem', color: '#475569', marginBottom: '1.25rem', lineHeight: 1.5 }}>
            {profileSyncError}
          </p>
          <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center' }}>
            <button
              type="button"
              onClick={retryProfileSync}
              className="btn-primary"
              style={{ padding: '0.55rem 1.1rem', borderRadius: '8px', fontWeight: 700, cursor: 'pointer' }}
            >
              Reintentar sincronización
            </button>
            <button
              type="button"
              onClick={signOut}
              style={{
                padding: '0.55rem 1.1rem',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                backgroundColor: '#ffffff',
                color: '#334155',
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              Cerrar sesión
            </button>
          </div>
        </div>
      </div>
    );
  }

  // If not authenticated -> Login
  if (!currentUser) {
    return <LoginView />;
  }

  // If authenticated but not approved -> Pending view
  if (!isApproved) {
    return <PendingApprovalView />;
  }

  // Filtrar activos vs archivados
  const activeTickets = tickets.filter((t) => !t.archived);
  const archivedTickets = tickets.filter((t) => Boolean(t.archived));

  const visibleTickets = isDev
    ? activeTickets
    : activeTickets.filter((t) => {
        if (t.authorId === currentUser.id) return true;
        if (currentUser.companyName && t.companyName && t.companyName.trim().toLowerCase() === currentUser.companyName.trim().toLowerCase()) {
          return true;
        }
        return false;
      });

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', backgroundColor: 'var(--bg-main)' }}>
      {/* Header */}
      <Header
        activeView={activeDevView}
        onToggleView={setActiveDevView}
        onOpenCreateTicket={() => setIsCreateTicketModalOpen(true)}
        archivedTickets={archivedTickets}
        allTickets={tickets}
        onSelectTicket={(t) => setSelectedTicket(t)}
        timeSessions={timeSessions}
      />

      {/* Main Content */}
      <main className="main-content-container">
        {activeDevView === 'time-tracking' && isDev ? (
          <TimeTrackingDashboard
            tickets={tickets}
            timeSessions={timeSessions}
            onSelectTicket={(t) => setSelectedTicket(t)}
          />
        ) : activeDevView === 'questionnaire' && isDev ? (
          <QuestionnaireMainView />
        ) : activeDevView === 'peer-balance' && isUserAuthorizedForPeerBalance(currentUser?.email) ? (
          <PeerBalanceMainView />
        ) : activeDevView === 'emailer' && isUserAuthorizedForEmailer(currentUser?.email) ? (
          <EmailerMainView />
        ) : !isDev ? (
          <div>
            {/* Pestañas visibles solo en móvil */}
            <div className="mobile-view-tabs">
              <button
                type="button"
                className={`mobile-view-tab-btn ${mobileUserTab === 'create' ? 'active' : ''}`}
                onClick={() => setMobileUserTab('create')}
              >
                <Sparkles size={16} /> Crear Ticket
              </button>
              <button
                type="button"
                className={`mobile-view-tab-btn ${mobileUserTab === 'list' ? 'active' : ''}`}
                onClick={() => setMobileUserTab('list')}
              >
                <Inbox size={16} /> Mis Tickets ({visibleTickets.length})
              </button>
            </div>

            <div className={`user-dashboard-grid ${mobileUserTab === 'create' ? 'mobile-hide-list' : 'mobile-hide-creator'}`}>
              {/* Smart Ticket Creator */}
              <div className="card mobile-pane-creator" style={{ padding: '1.5rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.25rem' }}>
                  <h2 style={{ fontSize: '1.15rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <Sparkles size={18} color="var(--primary)" /> Smart Ticket Creator
                  </h2>
                </div>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '1.25rem' }}>
                  Open the floating widget to record your screen ({recorder.maxDurationSeconds}s) or paste a screenshot with notes/voice.
                </p>

                <SmartTicketCreator
                  recorderState={recorder.state}
                  remaining={recorder.remaining}
                  progress={recorder.progress}
                  volume={recorder.volume}
                  hasStream={recorder.hasStream}
                  streamTrackLabel={recorder.streamTrackLabel}
                  recordedResult={recorder.recordedResult}
                  maxDurationSeconds={recorder.maxDurationSeconds}
                  onSelectScreen={async () => {
                    const ok = await recorder.selectScreen();
                    if (ok && !pip.isOpen) {
                      pip.openPip(380, 320);
                    }
                    return ok;
                  }}
                  onStartRecord={(withMic) => recorder.startRecording(withMic)}
                  onStopRecord={recorder.stopRecording}
                  onResetRecord={recorder.resetRecording}
                  onOpenPip={() => pip.openPip(380, 320)}
                  isPipOpen={pip.isOpen}
                  onTicketCreated={(t) => {
                    toast.success(`Ticket #${t.id} successfully created and analyzed with AI`, 'Ticket Created');
                    recorder.resetRecording();
                    setMobileUserTab('list');
                  }}
                />
              </div>

              {/* My Reported Tickets */}
              <div className="card mobile-pane-list" style={{ padding: '1.5rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                  <h2 style={{ fontSize: '1.15rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <Inbox size={18} color="var(--primary)" /> My Reported Tickets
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
          </div>
        ) : (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <div>
                <h2 style={{ fontSize: '1.25rem', fontWeight: 800 }}>
                  Technical Ticket Management (Dev Team)
                </h2>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  Drag tickets across columns to change status, or click to view video, screenshots, audio, and comments.
                </p>
              </div>
              <div style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--primary)' }}>
                Total: {activeTickets.length} tickets activos en sistema
              </div>
            </div>

            {activeDevView === 'kanban' ? (
              <KanbanBoard
                tickets={activeTickets}
                onSelectTicket={(t) => setSelectedTicket(t)}
              />
            ) : (
              <div className="card" style={{ padding: '1.5rem' }}>
                <UserTicketList
                  tickets={activeTickets}
                  onSelectTicket={(t) => setSelectedTicket(t)}
                />
              </div>
            )}
          </div>
        )}
      </main>

      {/* Dev Create Ticket Modal */}
      <CreateTicketModal
        isOpen={isCreateTicketModalOpen}
        onClose={() => setIsCreateTicketModalOpen(false)}
        recorderState={recorder.state}
        remaining={recorder.remaining}
        progress={recorder.progress}
        volume={recorder.volume}
        hasStream={recorder.hasStream}
        streamTrackLabel={recorder.streamTrackLabel}
        recordedResult={recorder.recordedResult}
        maxDurationSeconds={recorder.maxDurationSeconds}
        onSelectScreen={async () => {
          const ok = await recorder.selectScreen();
          if (ok && !pip.isOpen) {
            pip.openPip(380, 320);
          }
          return ok;
        }}
        onStartRecord={(withMic) => recorder.startRecording(withMic)}
        onStopRecord={recorder.stopRecording}
        onResetRecord={recorder.resetRecording}
        onOpenPip={() => pip.openPip(380, 320)}
        isPipOpen={pip.isOpen}
        onTicketCreated={(t) => {
          toast.success(`Ticket #${t.id} successfully created and analyzed with AI`, 'Ticket Created');
          recorder.resetRecording();
        }}
      />

      {/* Ticket Detail Modal */}
      <TicketDetailModal
        ticket={selectedTicket}
        tickets={visibleTickets}
        onSelectTicket={(t) => setSelectedTicket(t)}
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
          maxDurationSeconds={recorder.maxDurationSeconds}
          hasStream={recorder.hasStream}
          streamTrackLabel={recorder.streamTrackLabel}
          onSelectScreen={recorder.selectScreen}
          onStartRecord={() => recorder.startRecording(true)}
          onStopRecord={recorder.stopRecording}
          onResetRecord={recorder.resetRecording}
          onQuickSave={handleQuickSaveFromPip}
          onClosePip={pip.closePip}
        />
      )}
    </div>
  );
}

export default App;
