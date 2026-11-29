import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { Ticket, Sparkles, ShieldCheck, Video, ShieldAlert, ArrowRight, CheckCircle2 } from 'lucide-react';
import { APP_VERSION, BUILD_TIME } from '../../config/version';

export const LoginView: React.FC = () => {
  const { signInWithGoogle, signInWithMicrosoft, loading, isMockMode, toggleMockMode } = useAuth();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isLocalhost = typeof window !== 'undefined' && (
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1' ||
    window.location.hostname === '::1'
  );

  const handleGoogleLogin = async () => {
    try {
      setErrorMsg(null);
      setIsSubmitting(true);
      await signInWithGoogle();
    } catch (err: any) {
      console.error('Google sign-in error:', err);
      if (err.code === 'auth/popup-closed-by-user') {
        setErrorMsg('Sign-in window was closed before completing.');
      } else if (err.code === 'auth/unauthorized-domain') {
        setErrorMsg('Unauthorized domain in Firebase Console (Authentication > Settings > Authorized Domains).');
      } else if (err.code === 'auth/operation-not-allowed') {
        setErrorMsg('Google Sign-In is not enabled in Firebase Console (Authentication > Sign-in method).');
      } else if (err.code === 'auth/account-exists-with-different-credential') {
        setErrorMsg('This email is already registered with another provider (Microsoft). Please sign in with Microsoft or enable "Multiple accounts" in Firebase Console.');
      } else {
        setErrorMsg(`${err.code || 'Error'}: ${err.message || 'Failed to connect with Google'}`);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleMicrosoftLogin = async () => {
    try {
      setErrorMsg(null);
      setIsSubmitting(true);
      await signInWithMicrosoft();
    } catch (err: any) {
      console.error('Microsoft sign-in error:', err);
      if (err.code === 'auth/popup-closed-by-user') {
        setErrorMsg('Sign-in window was closed before completing.');
      } else if (err.code === 'auth/unauthorized-domain') {
        setErrorMsg('Unauthorized domain in Firebase Console (Authentication > Settings > Authorized Domains).');
      } else if (err.code === 'auth/operation-not-allowed') {
        setErrorMsg('Microsoft Sign-In is not enabled in Firebase Console (Authentication > Sign-in method > Microsoft).');
      } else if (err.code === 'auth/account-exists-with-different-credential') {
        setErrorMsg('This email was previously registered with Google. Please sign in with Google or enable "Multiple accounts" in Firebase Console.');
      } else {
        setErrorMsg(`${err.code || 'Error'}: ${err.message || 'Failed to connect with Microsoft'}`);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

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
      {/* Background with subtle gradient */}
      <div style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        height: '320px',
        background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
        zIndex: 0
      }} />

      <div style={{
        maxWidth: '460px',
        width: '100%',
        backgroundColor: '#ffffff',
        borderRadius: '16px',
        boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)',
        padding: '2.5rem',
        position: 'relative',
        zIndex: 1,
        border: '1px solid #e2e8f0'
      }}>
        {/* Logo & Header */}
        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <div style={{
            width: '64px',
            height: '64px',
            backgroundColor: '#0284c7',
            color: 'white',
            borderRadius: '16px',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: '1rem',
            boxShadow: '0 10px 15px -3px rgba(2, 132, 199, 0.3)'
          }}>
            <Ticket size={32} />
          </div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a', letterSpacing: '-0.025em', margin: 0 }}>
            Ticketator
          </h1>
          <p style={{ fontSize: '0.875rem', color: '#64748b', marginTop: '0.5rem' }}>
            AI-Powered Smart Issue & Bug Tracking Platform
          </p>
        </div>

        {/* Features list */}
        <div style={{
          backgroundColor: '#f0f9ff',
          border: '1px solid #bae6fd',
          borderRadius: '12px',
          padding: '1rem',
          marginBottom: '2rem'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', fontSize: '0.8rem', color: '#0369a1', marginBottom: '0.4rem', fontWeight: 600 }}>
            <CheckCircle2 size={16} /> 1-Click screen recording & screenshots
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', fontSize: '0.8rem', color: '#0369a1', marginBottom: '0.4rem', fontWeight: 600 }}>
            <Sparkles size={16} /> AI auto-classification & synthesis
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', fontSize: '0.8rem', color: '#0369a1', fontWeight: 600 }}>
            <ShieldCheck size={16} /> Secure SSO login with Microsoft or Google
          </div>
        </div>

        {errorMsg && (
          <div style={{
            backgroundColor: '#fef2f2',
            border: '1px solid #fecaca',
            color: '#b91c1c',
            padding: '0.75rem',
            borderRadius: '8px',
            fontSize: '0.825rem',
            marginBottom: '1.5rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem'
          }}>
            <ShieldAlert size={16} />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* SSO Buttons */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          {/* Microsoft SSO Button */}
          <button
            onClick={handleMicrosoftLogin}
            disabled={isSubmitting || loading}
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.75rem',
              padding: '0.85rem 1.25rem',
              backgroundColor: '#ffffff',
              border: '1px solid #cbd5e1',
              borderRadius: '10px',
              color: '#1e293b',
              fontSize: '0.95rem',
              fontWeight: 700,
              cursor: isSubmitting || loading ? 'not-allowed' : 'pointer',
              transition: 'all 0.15s ease',
              boxShadow: '0 1px 2px 0 rgba(0, 0, 0, 0.05)'
            }}
            onMouseOver={(e) => (e.currentTarget.style.backgroundColor = '#f8fafc')}
            onMouseOut={(e) => (e.currentTarget.style.backgroundColor = '#ffffff')}
          >
            <svg width="20" height="20" viewBox="0 0 23 23">
              <rect x="1" y="1" width="10" height="10" fill="#f25022" />
              <rect x="12" y="1" width="10" height="10" fill="#7fba00" />
              <rect x="1" y="12" width="10" height="10" fill="#00a4ef" />
              <rect x="12" y="12" width="10" height="10" fill="#ffb900" />
            </svg>
            {isSubmitting ? 'Signing in...' : 'Continue with Microsoft'}
          </button>

          {/* Google SSO Button */}
          <button
            onClick={handleGoogleLogin}
            disabled={isSubmitting || loading}
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.75rem',
              padding: '0.85rem 1.25rem',
              backgroundColor: '#ffffff',
              border: '1px solid #cbd5e1',
              borderRadius: '10px',
              color: '#1e293b',
              fontSize: '0.95rem',
              fontWeight: 700,
              cursor: isSubmitting || loading ? 'not-allowed' : 'pointer',
              transition: 'all 0.15s ease',
              boxShadow: '0 1px 2px 0 rgba(0, 0, 0, 0.05)'
            }}
            onMouseOver={(e) => (e.currentTarget.style.backgroundColor = '#f8fafc')}
            onMouseOut={(e) => (e.currentTarget.style.backgroundColor = '#ffffff')}
          >
            <svg width="20" height="20" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.66-5.17 3.66-9.17z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.34 24 12 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.18 0 9.98 0 12s.45 3.82 1.25 5.42l4.03-3.15z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.34 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z"
              />
            </svg>
            {isSubmitting ? 'Signing in...' : 'Continue with Google'}
          </button>
        </div>

        <p style={{ fontSize: '0.75rem', color: '#94a3b8', textAlign: 'center', marginTop: '1.5rem', lineHeight: 1.4 }}>
          Access requires whitelist authorization by the administrator (<strong>brain@npr.cl</strong>).
        </p>

        <div style={{
          marginTop: '1.25rem',
          textAlign: 'center',
          fontSize: '0.72rem',
          color: '#94a3b8',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '6px'
        }}>
          <span>Navelo — STS Fleet Request Manager</span>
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

        {/* 1-Click Demo Mode Switcher */}
        <div style={{ marginTop: '1.25rem', paddingTop: '1rem', borderTop: '1px dashed #e2e8f0', textAlign: 'center' }}>
          <button
            type="button"
            onClick={() => toggleMockMode(true)}
            style={{
              background: '#f0f9ff',
              border: '1px solid #bae6fd',
              borderRadius: '8px',
              padding: '0.5rem 1rem',
              color: '#0369a1',
              fontSize: '0.8rem',
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            ⚓ Enter Demo Mode (Test Fleet Profiles)
          </button>
        </div>
      </div>
    </div>
  );
};
