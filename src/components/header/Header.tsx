import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { Layers, LayoutDashboard, Ticket as TicketIcon, User } from 'lucide-react';

interface HeaderProps {
  activeView: 'kanban' | 'list';
  onToggleView: (view: 'kanban' | 'list') => void;
}


export const Header: React.FC<HeaderProps> = ({ activeView, onToggleView }) => {

  const { currentUser, setCurrentUser, availableUsers, isDev } = useAuth();

  return (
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
            <h1 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--text-main)', letterSpacing: '-0.025em', display: 'flex', alignItems: 'center', gap: '6px' }}>
              Ticketator
            </h1>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 500 }}>
              Soporte Inteligente con IA • Gemini 3.5 & Resend
            </span>
          </div>
        </div>


        {/* Acciones del Header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
          {/* Switch de Vistas si es Dev */}
          {isDev && (
            <div style={{ display: 'flex', backgroundColor: '#f1f5f9', padding: '0.2rem', borderRadius: '8px' }}>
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
                <LayoutDashboard size={14} /> Tablero Kanban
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
                <Layers size={14} /> Lista Completa
              </button>
            </div>
          )}

          {/* Selector de Roles y Usuarios Simulado */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', backgroundColor: '#f8fafc', padding: '0.35rem 0.75rem', borderRadius: '8px', border: '1px solid var(--border)' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>
              Rol Activo:
            </span>
            <select
              value={currentUser.id}
              onChange={(e) => {
                const target = availableUsers.find(u => u.id === e.target.value);
                if (target) setCurrentUser(target);
              }}
              style={{
                border: 'none',
                backgroundColor: 'transparent',
                fontSize: '0.85rem',
                fontWeight: 700,
                color: isDev ? '#6d28d9' : '#0284c7',
                cursor: 'pointer',
                outline: 'none'
              }}
            >
              {availableUsers.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.name} ({user.role === 'dev' ? 'Desarrollador' : 'Usuario'})
                </option>
              ))}

            </select>
          </div>
        </div>
      </div>
    </header>
  );
};

