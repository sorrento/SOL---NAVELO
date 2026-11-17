import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { Layers, LayoutDashboard, Ticket as TicketIcon, Users, LogOut, Shield, Plus, Mail, Scale, Bell, Sliders, Archive, Bot, Eye, EyeOff, FileText, HelpCircle, Clock } from 'lucide-react';
import { UserManagementModal } from '../admin/UserManagementModal';
import { ProjectNotificationModal } from '../admin/ProjectNotificationModal';
import { SystemSettingsModal } from '../admin/SystemSettingsModal';
import { ArchivedTicketsModal } from '../admin/ArchivedTicketsModal';
import { McpConnectModal } from '../admin/McpConnectModal';
import { ReleaseNotesModal } from '../admin/ReleaseNotesModal';
import { userService } from '../../services/userService';
import { UserProfile, DEV_ADMIN_EMAIL } from '../../types/user';
import { UserAvatar } from '../common/UserAvatar';
import { uniqueCompanyNames } from '../../utils/companyUtils';
import { APP_VERSION, BUILD_TIME } from '../../config/version';
import { isUserAuthorizedForEmailer } from '../../types/emailer';
import { isUserAuthorizedForPeerBalance } from '../../types/peerBalance';
import { isUserAuthorizedForProjectNotifications } from '../../types/projectNotification';
import { isUserSystemAdmin } from '../../types/systemConfig';
import { Ticket } from '../../types/ticket';
import { TimeSession } from '../../types/timeSession';
import { HeaderTimerWidget } from '../time-tracking/HeaderTimerWidget';

interface HeaderProps {
  activeView: 'kanban' | 'list' | 'emailer' | 'peer-balance' | 'questionnaire' | 'time-tracking';
  onToggleView: (view: 'kanban' | 'list' | 'emailer' | 'peer-balance' | 'questionnaire' | 'time-tracking') => void;
  onOpenCreateTicket?: () => void;
  archivedTickets?: Ticket[];
  allTickets?: Ticket[];
  onSelectTicket?: (ticket: Ticket) => void;
  timeSessions?: TimeSession[];
}

export const Header: React.FC<HeaderProps> = ({
  activeView,
  onToggleView,
  onOpenCreateTicket,
  archivedTickets = [],
  allTickets = [],
  onSelectTicket,
  timeSessions = []
}) => {
  const {
    currentUser,
    isDev,
    signOut,
    isImpersonating,
    realUser,
    stopImpersonation,
    isMockMode,
    toggleMockMode,
    setMockUser,
    availableMockUsers
  } = useAuth();

  const [isUserModalOpen, setIsUserModalOpen] = useState(false);
  const [isProjectNotifModalOpen, setIsProjectNotifModalOpen] = useState(false);
  const [isSystemSettingsModalOpen, setIsSystemSettingsModalOpen] = useState(false);
  const [isArchivedModalOpen, setIsArchivedModalOpen] = useState(false);
  const [isMcpModalOpen, setIsMcpModalOpen] = useState(false);
  const [isReleaseNotesModalOpen, setIsReleaseNotesModalOpen] = useState(false);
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

  const canAccessPeerBalance = isUserAuthorizedForPeerBalance(currentUser?.email);
  const canAccessEmailer = isUserAuthorizedForEmailer(currentUser?.email);
  const canAccessProjectNotif = isDev || isUserAuthorizedForProjectNotifications(currentUser?.email);
  const canAccessSystemSettings = isDev || isUserSystemAdmin(currentUser?.email);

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
              Estás impersonando a: <strong>{currentUser?.name || currentUser?.email}</strong>
              {currentUser?.companyName && ` (${currentUser.companyName})`}
              {` • Rol activo: `}
              <span style={{
                textTransform: 'uppercase',
                backgroundColor: 'rgba(255,255,255,0.25)',
                padding: '0.1rem 0.4rem',
                borderRadius: '4px',
                fontWeight: 800
              }}>
                {currentUser?.role || 'user'}
              </span>
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <span style={{ opacity: 0.9, fontSize: '0.75rem' }}>
              Sesión original: {realUser?.email || realUser?.name}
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
                cursor: 'pointer',
                boxShadow: '0 1px 2px rgba(0,0,0,0.1)'
              }}
            >
              <EyeOff size={14} />
              Volver a mi cuenta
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
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', flex: 1, justifyContent: 'flex-end' }}>
              {/* View Switcher for Dev / Authorized Emailer / Authorized Peer Balance */}
              {(isDev || canAccessEmailer || canAccessPeerBalance) && (
                <div style={{ display: 'flex', backgroundColor: '#f1f5f9', padding: '0.2rem', borderRadius: '8px', gap: '2px' }}>
                  {isDev && (
                    <>
                      <button
                        type="button"
                        onClick={() => onToggleView('kanban')}
                        title="Vista Tablero Kanban"
                        aria-label="Vista Tablero Kanban"
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          padding: '0.45rem',
                          border: 'none',
                          borderRadius: '6px',
                          cursor: 'pointer',
                          backgroundColor: activeView === 'kanban' ? 'white' : 'transparent',
                          color: activeView === 'kanban' ? 'var(--primary)' : 'var(--text-muted)',
                          boxShadow: activeView === 'kanban' ? '0 1px 2px rgba(0,0,0,0.05)' : 'none'
                        }}
                      >
                        <LayoutDashboard size={16} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleView('list')}
                        title="Vista Listado de Tickets"
                        aria-label="Vista Listado de Tickets"
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          padding: '0.45rem',
                          border: 'none',
                          borderRadius: '6px',
                          cursor: 'pointer',
                          backgroundColor: activeView === 'list' ? 'white' : 'transparent',
                          color: activeView === 'list' ? 'var(--primary)' : 'var(--text-muted)',
                          boxShadow: activeView === 'list' ? '0 1px 2px rgba(0,0,0,0.05)' : 'none'
                        }}
                      >
                        <Layers size={16} />
                      </button>

                      <button
                        type="button"
                        onClick={() => onToggleView('time-tracking')}
                        title="Control de Horas de Desarrollo (In Review)"
                        aria-label="Control de Horas"
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          padding: '0.45rem',
                          border: 'none',
                          borderRadius: '6px',
                          cursor: 'pointer',
                          backgroundColor: activeView === 'time-tracking' ? '#2563eb' : 'transparent',
                          color: activeView === 'time-tracking' ? '#ffffff' : '#1d4ed8',
                          boxShadow: activeView === 'time-tracking' ? '0 1px 3px rgba(37, 99, 235, 0.3)' : 'none'
                        }}
                      >
                        <Clock size={16} />
                      </button>
                    </>
                  )}

                  {canAccessEmailer && (
                    <button
                      type="button"
                      onClick={() => onToggleView('emailer')}
                      title="Reportes NPR (Generador de correos de estado)"
                      aria-label="Reportes NPR"
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '0.45rem',
                        border: 'none',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        backgroundColor: activeView === 'emailer' ? '#0284c7' : 'transparent',
                        color: activeView === 'emailer' ? '#ffffff' : '#0369a1',
                        boxShadow: activeView === 'emailer' ? '0 1px 3px rgba(2, 132, 199, 0.3)' : 'none'
                      }}
                    >
                      <Mail size={16} />
                    </button>
                  )}

                  {canAccessPeerBalance && (
                    <button
                      type="button"
                      onClick={() => onToggleView('peer-balance')}
                      title="Balance y Neteo de Horas entre Socios"
                      aria-label="Balance y Neteo"
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '0.45rem',
                        border: 'none',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        backgroundColor: activeView === 'peer-balance' ? '#0f172a' : 'transparent',
                        color: activeView === 'peer-balance' ? '#38bdf8' : '#334155',
                        boxShadow: activeView === 'peer-balance' ? '0 1px 3px rgba(15, 23, 42, 0.4)' : 'none'
                      }}
                    >
                      <Scale size={16} />
                    </button>
                  )}

                  {isDev && (
                    <button
                      type="button"
                      onClick={() => onToggleView('questionnaire')}
                      title="Dudas & Briefings de Desarrollo para Clientes"
                      aria-label="Dudas y Briefings"
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '0.45rem',
                        border: 'none',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        backgroundColor: activeView === 'questionnaire' ? '#4f46e5' : 'transparent',
                        color: activeView === 'questionnaire' ? '#ffffff' : '#4f46e5',
                        boxShadow: activeView === 'questionnaire' ? '0 1px 3px rgba(79, 70, 229, 0.3)' : 'none'
                      }}
                    >
                      <HelpCircle size={16} />
                    </button>
                  )}
                </div>
              )}

              {/* Timer Start/Stop para Proyectos Externos (Dev) */}
              {isDev && <HeaderTimerWidget timeSessions={timeSessions} />}

              {/* New Ticket Button for Dev */}
              {isDev && onOpenCreateTicket && (
                <button
                  type="button"
                  onClick={onOpenCreateTicket}
                  title="Crear Nuevo Ticket"
                  aria-label="Crear Nuevo Ticket"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '0.45rem',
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
                  <Plus size={16} />
                </button>
              )}

              {/* Notificaciones / Copia a Socios por Proyecto */}
              {canAccessProjectNotif && (
                <button
                  type="button"
                  onClick={() => setIsProjectNotifModalOpen(true)}
                  title="Configurar copia a socios por proyecto"
                  aria-label="Configurar copia a socios por proyecto"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '0.45rem',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    backgroundColor: '#f8fafc',
                    color: '#0369a1',
                    border: '1px solid #bae6fd',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = '#e0f2fe';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = '#f8fafc';
                  }}
                >
                  <Bell size={16} color="#0284c7" />
                </button>
              )}

              {/* User Management Button for Dev (o cuando se está impersonando) */}
              {(isDev || isImpersonating) && (
                <button
                  type="button"
                  onClick={() => setIsUserModalOpen(true)}
                  title={pendingCount > 0 ? `Gestión de Usuarios (${pendingCount} pendiente${pendingCount > 1 ? 's' : ''})` : "Gestión de Usuarios"}
                  aria-label="Gestión de Usuarios"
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

              {/* Ajustes del Sistema / Duración de Vídeo & Prompts */}
              {canAccessSystemSettings && (
                <button
                  type="button"
                  onClick={() => setIsSystemSettingsModalOpen(true)}
                  title="Configurar ajustes del sistema (duración de vídeo, prompts de análisis)"
                  aria-label="Ajustes del sistema"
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
                    cursor: 'pointer',
                    transition: 'all 0.15s ease'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = '#e2e8f0';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = '#f8fafc';
                  }}
                >
                  <Sliders size={16} color="#0284c7" />
                </button>
              )}

              {/* Release Notes & PDF Generator para Devs */}
              {isDev && (
                <button
                  type="button"
                  onClick={() => setIsReleaseNotesModalOpen(true)}
                  title="Generar Release Notes & PDF para clientes/despliegues"
                  aria-label="Release Notes & PDF"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '0.45rem',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    backgroundColor: '#f5f3ff',
                    color: '#6d28d9',
                    border: '1px solid #ddd6fe',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = '#ede9fe';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = '#f5f3ff';
                  }}
                >
                  <FileText size={16} color="#7c3aed" />
                </button>
              )}

              {/* Tickets Archivados (Papelera) para Devs / brain@npr.cl */}
              {isDev && (
                <button
                  type="button"
                  onClick={() => setIsArchivedModalOpen(true)}
                  title={archivedTickets.length > 0 ? `Papelera (${archivedTickets.length} tickets archivados)` : "Papelera (tickets archivados)"}
                  aria-label="Papelera"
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
                    transition: 'all 0.15s ease',
                    position: 'relative'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = '#ffedd5';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = archivedTickets.length > 0 ? '#fff7ed' : '#f8fafc';
                  }}
                >
                  <Archive size={16} color="#ea580c" />
                  {archivedTickets.length > 0 && (
                    <span
                      style={{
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
                      }}
                    >
                      {archivedTickets.length}
                    </span>
                  )}
                </button>
              )}

              {/* Connect AI Agent Button (Available for all authenticated users) */}
              <button
                type="button"
                onClick={() => setIsMcpModalOpen(true)}
                title="Conectar Asistente IA vía Model Context Protocol (MCP)"
                aria-label="MCP Agent"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '0.45rem',
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  backgroundColor: '#ffffff',
                  color: '#0f172a',
                  border: '1px solid #cbd5e1',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                  boxShadow: '0 1px 2px rgba(0,0,0,0.03)'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = '#f8fafc';
                  e.currentTarget.style.borderColor = '#94a3b8';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = '#ffffff';
                  e.currentTarget.style.borderColor = '#cbd5e1';
                }}
              >
                <Bot size={16} strokeWidth={2.2} color="#0f172a" />
              </button>

              {/* Current User Profile - Alineado a la derecha */}
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.65rem',
                backgroundColor: '#f8fafc',
                padding: '0.3rem 0.75rem',
                borderRadius: '10px',
              border: '1px solid var(--border)',
                marginLeft: '0.5rem'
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

      {/* Project Partner Notifications Modal */}
      <ProjectNotificationModal
        isOpen={isProjectNotifModalOpen}
        onClose={() => setIsProjectNotifModalOpen(false)}
      />

      {/* System Video Settings Modal */}
      <SystemSettingsModal
        isOpen={isSystemSettingsModalOpen}
        onClose={() => setIsSystemSettingsModalOpen(false)}
      />

      {/* Archived Tickets Modal (Papelera) */}
      <ArchivedTicketsModal
        isOpen={isArchivedModalOpen}
        onClose={() => setIsArchivedModalOpen(false)}
        archivedTickets={archivedTickets}
        canHardDelete={(currentUser?.email || '').toLowerCase().trim() === DEV_ADMIN_EMAIL.toLowerCase().trim()}
        onSelectTicket={onSelectTicket}
      />

      {/* MCP AI Agent Connection Modal */}
      <McpConnectModal
        isOpen={isMcpModalOpen}
        onClose={() => setIsMcpModalOpen(false)}
      />

      {/* Release Notes & PDF Modal */}
      {isDev && (
        <ReleaseNotesModal
          isOpen={isReleaseNotesModalOpen}
          onClose={() => setIsReleaseNotesModalOpen(false)}
          allTickets={allTickets}
          companies={uniqueCompanyNames(allTickets.map(t => t.companyName))}
        />
      )}
    </>
  );
};
