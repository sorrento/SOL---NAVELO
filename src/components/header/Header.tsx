import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import {
  Anchor,
  Layers,
  LayoutDashboard,
  Users,
  LogOut,
  Plus,
  Sliders,
  Archive,
  Eye,
  EyeOff,
  Crown,
  Wrench,
  Ship
} from 'lucide-react';
import { UserManagementModal } from '../admin/UserManagementModal';
import { SystemSettingsModal } from '../admin/SystemSettingsModal';
import { ArchivedTicketsModal } from '../admin/ArchivedTicketsModal';
import { userService } from '../../services/userService';
import { DEV_ADMIN_EMAIL, getRoleLabel } from '../../types/user';
import { UserAvatar } from '../common/UserAvatar';
import { APP_VERSION, BUILD_TIME } from '../../config/version';
import { isUserSystemAdmin } from '../../types/systemConfig';
import { Ticket } from '../../types/ticket';
import { HeaderActionButton } from './HeaderActionButton';

interface HeaderProps {
  activeView: 'kanban' | 'list';
  onToggleView: (view: 'kanban' | 'list') => void;
  onOpenCreateTicket?: () => void;
  archivedTickets?: Ticket[];
  allTickets?: Ticket[];
  onSelectTicket?: (ticket: Ticket) => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeView,
  onToggleView,
  onOpenCreateTicket,
  archivedTickets = [],
  onSelectTicket
}) => {
  const {
    currentUser,
    isCaptain,
    isOwner,
    isTech,
    isFleetManager,
    signOut,
    isImpersonating,
    realUser,
    startImpersonation,
    stopImpersonation,
    isMockMode,
    toggleMockMode,
    setMockUser,
    availableMockUsers
  } = useAuth();

  const [isUserModalOpen, setIsUserModalOpen] = useState(false);
  const [isSystemSettingsModalOpen, setIsSystemSettingsModalOpen] = useState(false);
  const [isArchivedModalOpen, setIsArchivedModalOpen] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);

  useEffect(() => {
    if (!isFleetManager) return;
    const unsub = userService.subscribeAllUsers((users) => {
      const pending = users.filter((u) => u.status === 'pending').length;
      setPendingCount(pending);
    });
    return () => unsub();
  }, [isFleetManager]);

  const canAccessSystemSettings = isFleetManager || isUserSystemAdmin(currentUser?.email);

  const ownerMock = availableMockUsers.find((u) => u.role === 'owner');
  const techMock = availableMockUsers.find((u) => u.role === 'tech');
  const captainMocks = availableMockUsers.filter((u) => u.role === 'captain');

  const canQuickSwitch =
    isMockMode ||
    realUser?.role === 'owner' ||
    realUser?.role === 'tech' ||
    isUserSystemAdmin(realUser?.email);

  const handleQuickSwitch = (target: typeof ownerMock) => {
    if (!target) return;
    if (isMockMode) {
      setMockUser(target);
    } else if (realUser && target.id === realUser.id) {
      stopImpersonation();
    } else {
      startImpersonation(target);
    }
  };

  const roleBadgeStyle = isOwner
    ? { bg: '#fef3c7', color: '#b45309' }
    : isTech
      ? { bg: '#ede9fe', color: '#6d28d9' }
      : { bg: '#e0f2fe', color: '#0369a1' };

  return (
    <>
      {/* Impersonation Banner */}
      {isImpersonating && (
        <div style={{
          backgroundColor: '#ea580c',
          color: '#ffffff',
          padding: '0.5rem 1.5rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.75rem',
          fontSize: '0.82rem',
          fontWeight: 600,
          boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
          position: 'sticky',
          top: 0,
          zIndex: 101
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Eye size={18} strokeWidth={2.5} />
            <span>
              Viewing as: <strong>{currentUser?.name || currentUser?.email}</strong>
              {currentUser?.vesselName && ` (${currentUser.vesselName})`}
              {` • Role: `}
              <span style={{
                textTransform: 'uppercase',
                backgroundColor: 'rgba(255,255,255,0.25)',
                padding: '0.1rem 0.4rem',
                borderRadius: '4px',
                fontWeight: 800
              }}>
                {getRoleLabel(currentUser?.role)}
              </span>
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <span style={{ opacity: 0.9, fontSize: '0.75rem' }}>
              Original session: {realUser?.email || realUser?.name}
            </span>
            <button
              type="button"
              onClick={stopImpersonation}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.35rem',
                backgroundColor: '#ffffff',
                color: '#ea580c',
                border: 'none',
                borderRadius: '6px',
                padding: '0.3rem 0.75rem',
                fontSize: '0.78rem',
                fontWeight: 800,
                cursor: 'pointer'
              }}
            >
              <EyeOff size={14} />
              Return to My Account
            </button>
          </div>
        </div>
      )}

      <header style={{
        backgroundColor: '#ffffff',
        borderBottom: '1px solid var(--border)',
        position: 'sticky',
        top: 0,
        zIndex: 100,
        boxShadow: '0 1px 2px 0 rgba(0, 0, 0, 0.03)'
      }}>
        <div className="app-header-inner">
          {/* Logo */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div style={{
              width: '40px',
              height: '40px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: '#0f172a',
              color: '#38bdf8',
              borderRadius: '10px',
              boxShadow: '0 4px 6px -1px rgba(15, 23, 42, 0.25)'
            }}>
              <Anchor size={22} />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <h1 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--text-main)', letterSpacing: '-0.025em', margin: 0 }}>
                  Navelo
                </h1>
                <span
                  title={`Build: ${BUILD_TIME}`}
                  style={{
                    fontSize: '0.68rem',
                    fontWeight: 700,
                    padding: '0.12rem 0.45rem',
                    borderRadius: '9999px',
                    backgroundColor: '#e0f2fe',
                    color: '#0369a1',
                    border: '1px solid #bae6fd',
                    letterSpacing: '0.02em',
                    lineHeight: '1.2'
                  }}
                >
                  v{APP_VERSION}
                </span>
              </div>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 500 }}>
                STS Fleet Request Manager
              </span>
            </div>
          </div>

          {/* Header Actions */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', flex: 1, justifyContent: 'flex-end' }}>
            {/* 1-Click Demo / Impersonation Role & Vessel Switcher */}
            {canQuickSwitch && (
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.25rem',
                backgroundColor: '#f8fafc',
                padding: '0.22rem 0.4rem',
                borderRadius: '10px',
                border: '1px solid #cbd5e1',
                flexWrap: 'wrap'
              }}>
                <span style={{ fontSize: '0.68rem', fontWeight: 800, color: '#475569', padding: '0 0.25rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  {isMockMode ? 'Demo:' : 'View As:'}
                </span>
                {ownerMock && (
                  <button
                    type="button"
                    onClick={() => handleQuickSwitch(ownerMock)}
                    title="Switch to Fleet Owner"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.25rem',
                      padding: '0.28rem 0.55rem',
                      borderRadius: '7px',
                      border: 'none',
                      fontSize: '0.74rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      backgroundColor: isOwner ? '#0f172a' : 'transparent',
                      color: isOwner ? '#fbbf24' : '#475569'
                    }}
                  >
                    <Crown size={13} /> Owner
                  </button>
                )}
                {techMock && (
                  <button
                    type="button"
                    onClick={() => handleQuickSwitch(techMock)}
                    title="Switch to Technical Department"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.25rem',
                      padding: '0.28rem 0.55rem',
                      borderRadius: '7px',
                      border: 'none',
                      fontSize: '0.74rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      backgroundColor: isTech ? '#0f172a' : 'transparent',
                      color: isTech ? '#a78bfa' : '#475569'
                    }}
                  >
                    <Wrench size={13} /> Tech Dept
                  </button>
                )}
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.25rem',
                  padding: '0.22rem 0.45rem',
                  borderRadius: '7px',
                  backgroundColor: isCaptain ? '#0284c7' : 'transparent',
                  color: isCaptain ? '#ffffff' : '#475569'
                }}>
                  <Ship size={13} />
                  <select
                    aria-label="Switch Captain Vessel"
                    value={isCaptain ? currentUser?.id : ''}
                    onChange={(e) => {
                      const target = captainMocks.find((u) => u.id === e.target.value);
                      if (target) handleQuickSwitch(target);
                    }}
                    style={{
                      border: 'none',
                      backgroundColor: 'transparent',
                      fontSize: '0.74rem',
                      fontWeight: 700,
                      color: isCaptain ? '#ffffff' : '#334155',
                      cursor: 'pointer',
                      outline: 'none'
                    }}
                  >
                    <option value="" disabled style={{ color: '#0f172a' }}>
                      Captain (Vessel)...
                    </option>
                    {captainMocks.map((u) => (
                      <option key={u.id} value={u.id} style={{ color: '#0f172a' }}>
                        {u.vesselName}
                      </option>
                    ))}
                  </select>
                </div>
                {isMockMode && (
                  <button
                    type="button"
                    onClick={() => toggleMockMode(false)}
                    title="Sign in with Firebase Account"
                    style={{
                      background: 'none',
                      border: 'none',
                      borderLeft: '1px solid #cbd5e1',
                      paddingLeft: '0.45rem',
                      marginLeft: '0.15rem',
                      color: '#0284c7',
                      fontSize: '0.7rem',
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    Firebase Login
                  </button>
                )}
              </div>
            )}

            {/* View Switcher for Owner & Tech Dept */}
            {isFleetManager && (
              <div style={{ display: 'flex', backgroundColor: '#f1f5f9', padding: '0.2rem', borderRadius: '8px', gap: '2px' }}>
                <HeaderActionButton
                  onClick={() => onToggleView('kanban')}
                  title="Kanban Board View"
                  ariaLabel="Kanban Board View"
                  isActive={activeView === 'kanban'}
                >
                  <LayoutDashboard size={16} />
                </HeaderActionButton>
                <HeaderActionButton
                  onClick={() => onToggleView('list')}
                  title="Fleet List View"
                  ariaLabel="Fleet List View"
                  isActive={activeView === 'list'}
                >
                  <Layers size={16} />
                </HeaderActionButton>
              </div>
            )}

            {/* New Request Button for Fleet Manager */}
            {isFleetManager && onOpenCreateTicket && (
              <button
                type="button"
                onClick={onOpenCreateTicket}
                title="Create New Request"
                aria-label="Create New Request"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.3rem',
                  padding: '0.42rem 0.65rem',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  backgroundColor: '#0284c7',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  boxShadow: '0 2px 4px rgba(2, 132, 199, 0.25)'
                }}
              >
                <Plus size={15} />
                <span className="hide-on-mobile">New Request</span>
              </button>
            )}

            {/* User Management */}
            {(isFleetManager || isImpersonating) && (
              <button
                type="button"
                onClick={() => setIsUserModalOpen(true)}
                title={pendingCount > 0 ? `User Management (${pendingCount} pending)` : 'User Management'}
                aria-label="User Management"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '0.45rem',
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  backgroundColor: pendingCount > 0 ? '#fef3c7' : '#f8fafc',
                  color: pendingCount > 0 ? '#b45309' : '#334155',
                  border: pendingCount > 0 ? '1px solid #fde68a' : '1px solid var(--border)',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  position: 'relative'
                }}
              >
                <Users size={16} />
                {pendingCount > 0 && (
                  <span style={{
                    position: 'absolute',
                    top: '-4px',
                    right: '-4px',
                    backgroundColor: '#dc2626',
                    color: 'white',
                    fontSize: '0.65rem',
                    fontWeight: 800,
                    padding: '0.05rem 0.35rem',
                    borderRadius: '9999px',
                    lineHeight: '1'
                  }}>
                    {pendingCount}
                  </span>
                )}
              </button>
            )}

            {/* System & Vessel Catalog Settings */}
            {canAccessSystemSettings && (
              <button
                type="button"
                onClick={() => setIsSystemSettingsModalOpen(true)}
                title="Fleet Vessel Catalog & System Settings"
                aria-label="System Settings"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '0.45rem',
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  backgroundColor: '#f8fafc',
                  color: '#475569',
                  border: '1px solid var(--border)',
                  borderRadius: '8px',
                  cursor: 'pointer'
                }}
              >
                <Sliders size={16} color="#0284c7" />
              </button>
            )}

            {/* Archived Requests */}
            {isFleetManager && (
              <button
                type="button"
                onClick={() => setIsArchivedModalOpen(true)}
                title={archivedTickets.length > 0 ? `Archived (${archivedTickets.length} requests)` : 'Archived Requests'}
                aria-label="Archived Requests"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '0.45rem',
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  backgroundColor: archivedTickets.length > 0 ? '#fff7ed' : '#f8fafc',
                  color: archivedTickets.length > 0 ? '#c2410c' : '#64748b',
                  border: archivedTickets.length > 0 ? '1px solid #fed7aa' : '1px solid var(--border)',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  position: 'relative'
                }}
              >
                <Archive size={16} color="#ea580c" />
                {archivedTickets.length > 0 && (
                  <span style={{
                    position: 'absolute',
                    top: '-4px',
                    right: '-4px',
                    backgroundColor: '#ea580c',
                    color: 'white',
                    fontSize: '0.65rem',
                    fontWeight: 800,
                    padding: '0.05rem 0.35rem',
                    borderRadius: '9999px',
                    lineHeight: '1'
                  }}>
                    {archivedTickets.length}
                  </span>
                )}
              </button>
            )}

            {/* Current User Profile */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.6rem',
              backgroundColor: '#f8fafc',
              padding: '0.3rem 0.7rem',
              borderRadius: '10px',
              border: '1px solid var(--border)'
            }}>
              <UserAvatar
                avatar={currentUser?.avatar}
                name={currentUser?.name || currentUser?.email || ''}
                size={28}
              />

              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  <span style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--text-main)' }}>
                    {currentUser?.name || currentUser?.email}
                  </span>
                  <span style={{
                    fontSize: '0.65rem',
                    fontWeight: 700,
                    padding: '0.1rem 0.35rem',
                    borderRadius: '4px',
                    backgroundColor: roleBadgeStyle.bg,
                    color: roleBadgeStyle.color
                  }}>
                    {getRoleLabel(currentUser?.role).toUpperCase()}
                  </span>
                </div>
                {(currentUser?.vesselName || currentUser?.department) && (
                  <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                    {currentUser.vesselName || currentUser.department}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => signOut()}
                title="Sign Out"
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#94a3b8',
                  cursor: 'pointer',
                  padding: '0.25rem',
                  display: 'flex',
                  alignItems: 'center',
                  marginLeft: '0.15rem'
                }}
              >
                <LogOut size={16} />
              </button>
            </div>
          </div>
        </div>
      </header>

      <UserManagementModal
        isOpen={isUserModalOpen}
        onClose={() => setIsUserModalOpen(false)}
      />

      <SystemSettingsModal
        isOpen={isSystemSettingsModalOpen}
        onClose={() => setIsSystemSettingsModalOpen(false)}
      />

      <ArchivedTicketsModal
        isOpen={isArchivedModalOpen}
        onClose={() => setIsArchivedModalOpen(false)}
        archivedTickets={archivedTickets}
        canHardDelete={(currentUser?.email || '').toLowerCase().trim() === DEV_ADMIN_EMAIL.toLowerCase().trim()}
        onSelectTicket={onSelectTicket}
      />
    </>
  );
};
