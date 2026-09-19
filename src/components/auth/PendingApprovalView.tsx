import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { Clock, Mail, LogOut, CheckCircle2, ShieldAlert } from 'lucide-react';
import { DEV_ADMIN_EMAIL } from '../../types/user';
import { APP_VERSION, BUILD_TIME } from '../../config/version';

export const PendingApprovalView: React.FC = () => {
  const { currentUser, signOut } = useAuth();
  const isRejected = currentUser?.status === 'rejected';

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: '#f8fafc',
      padding: '1.5rem',
      position: 'relative'
    }}>
      <div style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        height: '280px',
        background: isRejected
          ? 'linear-gradient(135deg, #dc2626 0%, #991b1b 100%)'
          : 'linear-gradient(135deg, #d97706 0%, #b45309 100%)',
        zIndex: 0
      }} />

      <div style={{
        maxWidth: '520px',
        width: '100%',
        backgroundColor: '#ffffff',
        borderRadius: '16px',
        boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)',
        padding: '2.5rem',
        position: 'relative',
        zIndex: 1,
        border: '1px solid #e2e8f0',
        textAlign: 'center'
      }}>
        {/* Icono de Estado */}
        <div style={{
          width: '72px',
          height: '72px',
          backgroundColor: isRejected ? '#fee2e2' : '#fef3c7',
          color: isRejected ? '#dc2626' : '#d97706',
          borderRadius: '50%',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: '1.25rem'
        }}>
          {isRejected ? <ShieldAlert size={38} /> : <Clock size={38} />}
        </div>

        <h2 style={{ fontSize: '1.5rem', fontWeight: 800, color: '#0f172a', marginBottom: '0.5rem' }}>
          {isRejected ? 'Unauthorized Access' : 'Account Under Review'}
        </h2>

        <p style={{ fontSize: '0.9rem', color: '#64748b', lineHeight: 1.5, marginBottom: '1.5rem' }}>
          {isRejected ? (
            <>
              The email <strong>{currentUser?.email}</strong> is not on the authorized user whitelist for Ticketator.
            </>
          ) : (
            <>
              Hello <strong>{currentUser?.name || currentUser?.email}</strong>! Your account has been registered and is currently pending administrator approval.
            </>
          )}
        </p>

        {isRejected ? (
          <div style={{
            backgroundColor: '#fef2f2',
            border: '1px solid #fecaca',
            borderRadius: '12px',
            padding: '1.25rem',
            marginBottom: '2rem',
            textAlign: 'left'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem', fontWeight: 700, color: '#991b1b', marginBottom: '0.5rem' }}>
              <ShieldAlert size={16} color="#dc2626" /> Whitelist Access Restricted
            </div>
            <p style={{ fontSize: '0.8rem', color: '#7f1d1d', margin: 0, lineHeight: 1.4 }}>
              If you belong to the organization and require access to the platform, please contact the administrator (<strong>{DEV_ADMIN_EMAIL}</strong>) to whitelist your corporate email address.
            </p>
          </div>
        ) : (
          <div style={{
            backgroundColor: '#f8fafc',
            border: '1px solid #e2e8f0',
            borderRadius: '12px',
            padding: '1.25rem',
            marginBottom: '2rem',
            textAlign: 'left'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem', fontWeight: 700, color: '#334155', marginBottom: '0.5rem' }}>
              <Mail size={16} color="#0284c7" /> Notification Sent to Administrator
            </div>
            <p style={{ fontSize: '0.8rem', color: '#64748b', margin: 0, lineHeight: 1.4 }}>
              A request has been submitted to review and activate your account. As soon as access is granted, this screen will update automatically.
            </p>
          </div>
        )}

        <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center' }}>
          <button
            onClick={() => signOut()}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.5rem',
              padding: '0.65rem 1.25rem',
              backgroundColor: '#f1f5f9',
              color: '#475569',
              borderRadius: '8px',
              border: '1px solid #cbd5e1',
              fontSize: '0.875rem',
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            <LogOut size={16} /> Sign Out
          </button>
        </div>

        <div style={{
          marginTop: '1.75rem',
          textAlign: 'center',
          fontSize: '0.72rem',
          color: '#94a3b8',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '6px'
        }}>
          <span>Ticketator</span>
          <span
            title={`Build: ${BUILD_TIME}`}
            style={{
              padding: '0.1rem 0.4rem',
              backgroundColor: '#f1f5f9',
              borderRadius: '6px',
              fontWeight: 600,
              color: '#64748b'
            }}
          >
            v{APP_VERSION}
          </span>
        </div>
      </div>
    </div>
  );
};
