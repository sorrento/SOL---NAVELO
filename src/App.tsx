import React, { useState, useEffect } from 'react';
import { useAuth } from './context/AuthContext';
import { Header } from './components/header/Header';
import { LoginView } from './components/auth/LoginView';
import { PendingApprovalView } from './components/auth/PendingApprovalView';
import { SmartTicketCreator } from './components/ticket-form/SmartTicketCreator';
import { UserTicketList } from './components/user-view/UserTicketList';
import { KanbanBoard } from './components/dev-kanban/KanbanBoard';
import { TicketDetailModal } from './components/ticket-detail/TicketDetailModal';
import { CreateTicketModal } from './components/common/CreateTicketModal';
import { Ticket } from './types/ticket';
import { ticketService, checkFirebaseConnection } from './services/ticketService';
import { maintenanceService } from './services/maintenanceService';
import { Anchor, Ship, PlusCircle } from 'lucide-react';
import { useToast } from './context/ToastContext';

export function App() {
  const {
    currentUser,
    isCaptain,
    isOwner,
    isTech,
    isFleetManager,
    isApproved,
    loading,
    profileSyncError,
    retryProfileSync,
    signOut
  } = useAuth();
  const { toast } = useToast();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [activeFleetView, setActiveFleetView] = useState<'kanban' | 'list'>('kanban');
  const [isCreateTicketModalOpen, setIsCreateTicketModalOpen] = useState(false);
  const [mobileCaptainTab, setMobileCaptainTab] = useState<'create' | 'list'>('create');

  useEffect(() => {
    checkFirebaseConnection();
    const unsub = ticketService.subscribeTickets((list) => {
      setTickets(list);
      if (selectedTicket) {
        const found = list.find((t) => t.id === selectedTicket.id);
        if (found) setSelectedTicket(found);
      }

      maintenanceService.runPeriodicMaintenance(list, isFleetManager);
    });
    return () => unsub();
  }, [selectedTicket?.id, isFleetManager]);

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
          Loading Navelo Fleet Manager...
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
            Profile Sync Error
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
              Retry Sync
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
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return <LoginView />;
  }

  if (!isApproved) {
    return <PendingApprovalView />;
  }

  const activeTickets = tickets.filter((t) => !t.archived);
  const archivedTickets = tickets.filter((t) => Boolean(t.archived));

  const userVessel = (currentUser.vesselName || currentUser.companyName || '').trim().toLowerCase();
  const visibleTickets = isFleetManager
    ? activeTickets
    : activeTickets.filter((t) => {
        if (t.authorId === currentUser.id) return true;
        const ticketVessel = (t.vesselName || t.companyName || '').trim().toLowerCase();
        return Boolean(userVessel && ticketVessel && ticketVessel === userVessel);
      });

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', backgroundColor: 'var(--bg-main)' }}>
      <Header
        activeView={activeFleetView}
        onToggleView={setActiveFleetView}
        onOpenCreateTicket={() => setIsCreateTicketModalOpen(true)}
        archivedTickets={archivedTickets}
        allTickets={tickets}
        onSelectTicket={(t) => setSelectedTicket(t)}
      />

      <main className="main-content-container">
        {isCaptain ? (
          <div>
            {/* Mobile Tabs for Captain */}
            <div className="mobile-view-tabs">
              <button
                type="button"
                className={`mobile-view-tab-btn ${mobileCaptainTab === 'create' ? 'active' : ''}`}
                onClick={() => setMobileCaptainTab('create')}
              >
                <PlusCircle size={16} /> New Request
              </button>
              <button
                type="button"
                className={`mobile-view-tab-btn ${mobileCaptainTab === 'list' ? 'active' : ''}`}
                onClick={() => setMobileCaptainTab('list')}
              >
                <Ship size={16} /> Vessel Requests ({visibleTickets.length})
              </button>
            </div>

            <div className={`user-dashboard-grid ${mobileCaptainTab === 'create' ? 'mobile-hide-list' : 'mobile-hide-creator'}`}>
              {/* New Vessel Request */}
              <div className="card mobile-pane-creator" style={{ padding: '1.5rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.25rem' }}>
                  <h2 style={{ fontSize: '1.15rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <Anchor size={18} color="var(--primary)" /> New Vessel Request
                  </h2>
                  {currentUser.vesselName && (
                    <span style={{
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      backgroundColor: '#e0f2fe',
                      color: '#0369a1',
                      padding: '0.2rem 0.6rem',
                      borderRadius: '9999px',
                      border: '1px solid #bae6fd'
                    }}>
                      {currentUser.vesselName}
                    </span>
                  )}
                </div>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '1.25rem' }}>
                  Record or upload a 60s video, attach photos, or dictate your request. Gemini AI structures the summary automatically.
                </p>

                <SmartTicketCreator
                  onTicketCreated={(t) => {
                    toast.success(`Request #${t.id} created and routed`, 'Request Submitted');
                    setMobileCaptainTab('list');
                  }}
                />
              </div>

              {/* Vessel Requests List */}
              <div className="card mobile-pane-list" style={{ padding: '1.5rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                  <h2 style={{ fontSize: '1.15rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <Ship size={18} color="var(--primary)" /> {currentUser.vesselName || 'Vessel'} Requests
                  </h2>
                  <span style={{ fontSize: '0.75rem', fontWeight: 700, backgroundColor: '#e2e8f0', padding: '0.2rem 0.5rem', borderRadius: '12px' }}>
                    {visibleTickets.length} requests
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
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
              <div>
                <h2 style={{ fontSize: '1.25rem', fontWeight: 800 }}>
                  {isOwner ? 'Fleet Owner — STS Operations Board' : 'Technical Department — Fleet Maintenance & Quotes'}
                </h2>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  {isTech
                    ? 'Diagnose vessel requests, request clarifications from Captain or Owner, and submit multi-currency quotes.'
                    : 'Track all tugboat requests, route to Tech Dept, handle Provisions, and approve quotes.'}
                </p>
              </div>
              <div style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--primary)' }}>
                Total: {activeTickets.length} active requests across fleet
              </div>
            </div>

            {activeFleetView === 'kanban' ? (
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

      <CreateTicketModal
        isOpen={isCreateTicketModalOpen}
        onClose={() => setIsCreateTicketModalOpen(false)}
        onTicketCreated={(t) => {
          toast.success(`Request #${t.id} created and routed`, 'Request Submitted');
        }}
      />

      <TicketDetailModal
        ticket={selectedTicket}
        tickets={visibleTickets}
        onSelectTicket={(t) => setSelectedTicket(t)}
        onClose={() => setSelectedTicket(null)}
      />
    </div>
  );
}

export default App;
