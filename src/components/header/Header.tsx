import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { Layers, LayoutDashboard, Ticket as TicketIcon, Users, LogOut, Shield, Plus, Mail } from 'lucide-react';
import { UserManagementModal } from '../admin/UserManagementModal';
import { userService } from '../../services/userService';
import { UserProfile } from '../../types/user';
import { UserAvatar } from '../common/UserAvatar';
import { APP_VERSION, BUILD_TIME } from '../../config/version';
import { isUserAuthorizedForEmailer } from '../../types/emailer';

interface HeaderProps {
  activeView: 'kanban' | 'list' | 'emailer';
  onToggleView: (view: 'kanban' | 'list' | 'emailer') => void;
  onOpenCreateTicket?: () => void;
}

export const Header: React.FC<HeaderProps> = ({ activeView, onToggleView, onOpenCreateTicket }) => {
  const {
    currentUser,
    isDev,
    signOut,
    isMockMode,
    toggleMockMode,
    setMockUser,
    availableMockUsers
  } = useAuth();

  const [isUserModalOpen, setIsUserModalOpen] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);

  // Escuchar usuarios pendientes si es dev
  useEffect(() => {
    if (!isDev) return;
    const unsub = userService.subscribeAllUsers((users) => {
      const pending = users.filter((u) => u.status === 'pending').length;
      setPendingCount(pending);
    });
    return () => unsub();
  }, [isDev]);

  return (
    <>
      <header style={{
        backgroundColor: '#ffffff',
        borderBottom: '1px solid var(--border)',
        position: 'sticky',
        top: 0,
        zIndex: 100,
        boxShadow: '0 1px 2px 0 rgba(0, 0, 0, 0.03)'
      }}>
        <div style={{
          maxWidth: '1600px',
          margin: '0 auto',
          padding: '0.75rem 1.5rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '1rem'
        }}>
          {/* Logo */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div style={{
              width: '40px',
              height: '40px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: '#0284c7',
              color: 'white',
              borderRadius: '10px',
              boxShadow: '0 4px 6px -1px rgba(2, 132, 199, 0.25)'
            }}>
              <TicketIcon size={22} />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <h1 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--text-main)', letterSpacing: '-0.025em', margin: 0 }}>
                  Ticketator
                </h1>
                <span
                  title={`Desplegado: ${BUILD_TIME}`}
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
                AI-Powered Smart Support
              </span>
            </div>
          </div>

          {/* Header Actions */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
            {/* View Switcher for Dev / Authorized Emailer */}
            {(isDev || isUserAuthorizedForEmailer(currentUser?.email)) && (
              <div style={{ display: 'flex', backgroundColor: '#f1f5f9', padding: '0.2rem', borderRadius: '8px', gap: '2px' }}>
                {isDev && (
                  <>
                    <button
                      type="button"
                      onClick={() => onToggleView('kanban')}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                        padding: '0.35rem 0.75rem',
                        fontSize: '0.8rem',
                        fontWeight: 700,
                        border: 'none',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        backgroundColor: activeView === 'kanban' ? 'white' : 'transparent',
                        color: activeView === 'kanban' ? 'var(--primary)' : 'var(--text-muted)',
                        boxShadow: activeView === 'kanban' ? '0 1px 2px rgba(0,0,0,0.05)' : 'none'
                      }}
                    >
                      <LayoutDashboard size={14} /> Kanban
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleView('list')}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                        padding: '0.35rem 0.75rem',
                        fontSize: '0.8rem',
                        fontWeight: 700,
                        border: 'none',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        backgroundColor: activeView === 'list' ? 'white' : 'transparent',
                        color: activeView === 'list' ? 'var(--primary)' : 'var(--text-muted)',
                        boxShadow: activeView === 'list' ? '0 1px 2px rgba(0,0,0,0.05)' : 'none'
                      }}
                    >
                      <Layers size={14} /> Listado
                    </button>
                  </>
                )}

                {isUserAuthorizedForEmailer(currentUser?.email) && (
                  <button
                    type="button"
                    onClick={() => onToggleView('emailer')}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      padding: '0.35rem 0.75rem',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      border: 'none',
                      borderRadius: '6px',
                      cursor: 'pointer',
                      backgroundColor: activeView === 'emailer' ? '#0284c7' : 'transparent',
                      color: activeView === 'emailer' ? '#ffffff' : '#0369a1',
                      boxShadow: activeView === 'emailer' ? '0 1px 3px rgba(2, 132, 199, 0.3)' : 'none'
                    }}
                  >
                    <Mail size={14} /> Reportes NPR
                  </button>
                )}
              </div>
            )}

            {/* New Ticket Button for Dev */}
            {isDev && onOpenCreateTicket && (
              <button
                type="button"
                onClick={onOpenCreateTicket}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  padding: '0.45rem 0.85rem',
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  backgroundColor: '#0284c7',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  boxShadow: '0 2px 4px rgba(2, 132, 199, 0.25)',
                  transition: 'all 0.15s ease'
                }}
                onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#0369a1')}
                onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = '#0284c7')}
              >
                <Plus size={15} />
                <span>Nuevo Ticket</span>
              </button>
            )}

            {/* User Management Button for Dev */}
            {isDev && (
              <button
                type="button"
                onClick={() => setIsUserModalOpen(true)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                  padding: '0.45rem 0.85rem',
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
                <Users size={15} />
                <span>Users</span>
                {pendingCount > 0 && (
                  <span style={{
                    backgroundColor: '#dc2626',
                    color: 'white',
                    fontSize: '0.7rem',
                    fontWeight: 800,
                    padding: '0.1rem 0.4rem',
                    borderRadius: '9999px'
                  }}>
                    {pendingCount}
                  </span>
                )}
              </button>
            )}

            {/* Current User Profile */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.65rem',
              backgroundColor: '#f8fafc',
              padding: '0.3rem 0.75rem',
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
                    backgroundColor: isDev ? '#ede9fe' : '#e0f2fe',
                    color: isDev ? '#6d28d9' : '#0369a1'
                  }}>
                    {isDev ? 'DEV' : 'USER'}
                  </span>
                </div>
                {currentUser?.companyName && (
                  <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                    {currentUser.companyName}
                  </span>
                )}
              </div>

              {/* Logout Button */}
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
                  marginLeft: '0.25rem'
                }}
                onMouseOver={(e) => (e.currentTarget.style.color = '#ef4444')}
                onMouseOut={(e) => (e.currentTarget.style.color = '#94a3b8')}
              >
                <LogOut size={16} />
              </button>
            </div>

            {/* Development Mock Switcher strictly on localhost */}
            {import.meta.env.DEV && isMockMode && (typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1' || window.location.hostname === '::1')) && (
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
                backgroundColor: '#fffbeb',
                padding: '0.25rem 0.5rem',
                borderRadius: '6px',
                border: '1px dashed #f59e0b'
              }}>
                <span style={{ fontSize: '0.7rem', color: '#b45309', fontWeight: 700 }}>
                  [Mock Dev]:
                </span>
                <select
                  value={currentUser?.id}
                  onChange={(e) => {
                    const target = availableMockUsers.find((u) => u.id === e.target.value);
                    if (target) setMockUser(target);
                  }}
                  style={{
                    border: 'none',
                    backgroundColor: 'transparent',
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    color: '#b45309',
                    cursor: 'pointer',
                    outline: 'none'
                  }}
                >
                  {availableMockUsers.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.role})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => toggleMockMode(false)}
                  title="Exit dev simulation"
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#b45309',
                    cursor: 'pointer',
                    fontSize: '0.7rem',
                    fontWeight: 800
                  }}
                >
                  ✕ Real
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* User Management Modal */}
      <UserManagementModal
        isOpen={isUserModalOpen}
        onClose={() => setIsUserModalOpen(false)}
      />
    </>
  );
};
