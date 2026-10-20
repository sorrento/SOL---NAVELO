import React from 'react';
import { PeerAuditLog } from '../../types/peerBalance';
import { X, History, User, Clock, CheckCircle2, Edit3, PlusCircle } from 'lucide-react';

interface AuditLogDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  logs: PeerAuditLog[];
  transactionTitle?: string;
}

export const AuditLogDrawer: React.FC<AuditLogDrawerProps> = ({
  isOpen,
  onClose,
  logs,
  transactionTitle
}) => {
  if (!isOpen) return null;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.5)',
        backdropFilter: 'blur(3px)',
        zIndex: 9999,
        display: 'flex',
        justifyContent: 'flex-end'
      }}
      onClick={onClose}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '480px',
          height: '100%',
          backgroundColor: '#ffffff',
          boxShadow: '-10px 0 25px rgba(0, 0, 0, 0.15)',
          display: 'flex',
          flexDirection: 'column',
          animation: 'slideInRight 0.25s ease-out'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          style={{
            padding: '1.25rem 1.5rem',
            borderBottom: '1px solid var(--border)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: '#0f172a',
            color: '#ffffff'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '8px',
                backgroundColor: 'rgba(56, 189, 248, 0.2)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#38bdf8'
              }}
            >
              <History size={20} />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800 }}>Historial de Auditoría</h3>
              <p style={{ margin: 0, fontSize: '0.75rem', color: '#94a3b8' }}>
                {transactionTitle ? `Registro: ${transactionTitle}` : 'Registro completo de trazabilidad'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            style={{
              background: 'transparent',
              border: 'none',
              color: '#94a3b8',
              cursor: 'pointer',
              padding: '0.25rem'
            }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Content list */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '1.5rem' }}>
          {logs.length === 0 ? (
            <div style={{ textAlign: 'center', color: '#94a3b8', padding: '3rem 1rem' }}>
              <History size={40} style={{ opacity: 0.3, marginBottom: '1rem' }} />
              <p style={{ fontSize: '0.9rem', fontWeight: 600 }}>Sin registros de auditoría adicionales</p>
            </div>
          ) : (
            <div style={{ position: 'relative', paddingLeft: '1.5rem' }}>
              {/* Vertical line */}
              <div
                style={{
                  position: 'absolute',
                  left: '7px',
                  top: '10px',
                  bottom: '10px',
                  width: '2px',
                  backgroundColor: '#e2e8f0'
                }}
              />

              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                {logs.map((log, idx) => {
                  const dateStr = new Date(log.timestamp).toLocaleString('es-CL', {
                    dateStyle: 'medium',
                    timeStyle: 'short'
                  });

                  let badgeBg = '#e0f2fe';
                  let badgeColor = '#0369a1';
                  let icon = <PlusCircle size={14} />;

                  if (log.action === 'update') {
                    badgeBg = '#fef3c7';
                    badgeColor = '#b45309';
                    icon = <Edit3 size={14} />;
                  } else if (log.action === 'settle') {
                    badgeBg = '#dcfce7';
                    badgeColor = '#15803d';
                    icon = <CheckCircle2 size={14} />;
                  }

                  return (
                    <div key={log.id || idx} style={{ position: 'relative' }}>
                      {/* Bullet */}
                      <div
                        style={{
                          position: 'absolute',
                          left: '-1.5rem',
                          top: '4px',
                          width: '16px',
                          height: '16px',
                          borderRadius: '50%',
                          backgroundColor: '#ffffff',
                          border: `3px solid ${badgeColor}`,
                          boxShadow: '0 0 0 2px rgba(255,255,255,0.8)'
                        }}
                      />

                      <div
                        style={{
                          backgroundColor: '#f8fafc',
                          border: '1px solid #e2e8f0',
                          borderRadius: '10px',
                          padding: '0.9rem',
                          boxShadow: '0 1px 2px rgba(0,0,0,0.02)'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.4rem' }}>
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.3rem',
                              fontSize: '0.72rem',
                              fontWeight: 800,
                              textTransform: 'uppercase',
                              padding: '0.15rem 0.5rem',
                              borderRadius: '4px',
                              backgroundColor: badgeBg,
                              color: badgeColor
                            }}
                          >
                            {icon} {log.action}
                          </span>
                          <span style={{ fontSize: '0.75rem', color: '#64748b', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                            <Clock size={12} /> {dateStr}
                          </span>
                        </div>

                        <p style={{ margin: '0.35rem 0 0.5rem 0', fontSize: '0.85rem', color: '#1e293b', fontWeight: 600, lineHeight: 1.4 }}>
                          {log.details}
                        </p>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.75rem', color: '#64748b', borderTop: '1px dashed #e2e8f0', paddingTop: '0.4rem' }}>
                          <User size={12} />
                          <span>Realizado por: <strong>{log.performedByName || log.performedBy}</strong></span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
      <style>{`
        @keyframes slideInRight {
          from { transform: translateX(100%); }
          to { transform: translateX(0); }
        }
      `}</style>
    </div>
  );
};
