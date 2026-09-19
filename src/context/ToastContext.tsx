import React, { createContext, useContext, useState, useCallback, useRef } from 'react';
import { CheckCircle2, AlertCircle, AlertTriangle, Info, Sparkles, X } from 'lucide-react';

export type ToastType = 'success' | 'error' | 'warning' | 'info' | 'ai';

export interface ToastItem {
  id: string;
  type: ToastType;
  message: string;
  title?: string;
  duration?: number;
}

interface ToastContextType {
  toasts: ToastItem[];
  showToast: (options: { type?: ToastType; message: string; title?: string; duration?: number }) => string;
  removeToast: (id: string) => void;
  toast: {
    success: (message: string, title?: string, duration?: number) => string;
    error: (message: string, title?: string, duration?: number) => string;
    warning: (message: string, title?: string, duration?: number) => string;
    info: (message: string, title?: string, duration?: number) => string;
    ai: (message: string, title?: string, duration?: number) => string;
  };
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

// Standalone global trigger support for use outside of React tree if needed
let globalToastHandler: ((options: { type?: ToastType; message: string; title?: string; duration?: number }) => string) | null = null;

export const globalToast = {
  success: (message: string, title?: string, duration?: number) => globalToastHandler?.({ type: 'success', message, title, duration }),
  error: (message: string, title?: string, duration?: number) => globalToastHandler?.({ type: 'error', message, title, duration }),
  warning: (message: string, title?: string, duration?: number) => globalToastHandler?.({ type: 'warning', message, title, duration }),
  info: (message: string, title?: string, duration?: number) => globalToastHandler?.({ type: 'info', message, title, duration }),
  ai: (message: string, title?: string, duration?: number) => globalToastHandler?.({ type: 'ai', message, title, duration })
};

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(({
    type = 'info',
    message,
    title,
    duration = 4500
  }: {
    type?: ToastType;
    message: string;
    title?: string;
    duration?: number;
  }): string => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
    const newToast: ToastItem = { id, type, message, title, duration };
    setToasts((prev) => [...prev, newToast]);
    return id;
  }, []);

  // Register global toast handler
  globalToastHandler = showToast;

  const toastHelpers = {
    success: (msg: string, t?: string, d?: number) => showToast({ type: 'success', message: msg, title: t, duration: d }),
    error: (msg: string, t?: string, d?: number) => showToast({ type: 'error', message: msg, title: t, duration: d || 6000 }),
    warning: (msg: string, t?: string, d?: number) => showToast({ type: 'warning', message: msg, title: t, duration: d || 5000 }),
    info: (msg: string, t?: string, d?: number) => showToast({ type: 'info', message: msg, title: t, duration: d }),
    ai: (msg: string, t?: string, d?: number) => showToast({ type: 'ai', message: msg, title: t, duration: d })
  };

  return (
    <ToastContext.Provider value={{ toasts, showToast, removeToast, toast: toastHelpers }}>
      {children}
      <ToastContainer toasts={toasts} onRemove={removeToast} />
    </ToastContext.Provider>
  );
};

export const useToast = () => {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return ctx;
};

// Toast Card Component
const ToastCard: React.FC<{ toast: ToastItem; onRemove: (id: string) => void }> = ({ toast, onRemove }) => {
  const [isHovered, setIsHovered] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const duration = toast.duration || 4500;
  const timeoutRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(Date.now());
  const remainingTimeRef = useRef<number>(duration);

  const startTimer = () => {
    startTimeRef.current = Date.now();
    timeoutRef.current = window.setTimeout(() => {
      handleClose();
    }, remainingTimeRef.current);
  };

  const clearTimer = () => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      const elapsed = Date.now() - startTimeRef.current;
      remainingTimeRef.current = Math.max(0, remainingTimeRef.current - elapsed);
    }
  };

  React.useEffect(() => {
    if (!isHovered) {
      startTimer();
    } else {
      clearTimer();
    }
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, [isHovered]);

  const handleClose = () => {
    setIsClosing(true);
    setTimeout(() => {
      onRemove(toast.id);
    }, 250);
  };

  const getConfig = () => {
    switch (toast.type) {
      case 'success':
        return {
          icon: <CheckCircle2 size={20} color="#10b981" />,
          borderColor: 'rgba(16, 185, 129, 0.4)',
          accentGlow: '0 0 20px rgba(16, 185, 129, 0.2)',
          barColor: '#10b981',
          defaultTitle: 'Success'
        };
      case 'error':
        return {
          icon: <AlertCircle size={20} color="#f43f5e" />,
          borderColor: 'rgba(244, 63, 94, 0.4)',
          accentGlow: '0 0 20px rgba(244, 63, 94, 0.25)',
          barColor: '#f43f5e',
          defaultTitle: 'Error'
        };
      case 'warning':
        return {
          icon: <AlertTriangle size={20} color="#f59e0b" />,
          borderColor: 'rgba(245, 158, 11, 0.4)',
          accentGlow: '0 0 20px rgba(245, 158, 11, 0.2)',
          barColor: '#f59e0b',
          defaultTitle: 'Notice'
        };
      case 'ai':
        return {
          icon: <Sparkles size={20} color="#a855f7" />,
          borderColor: 'rgba(168, 85, 247, 0.4)',
          accentGlow: '0 0 20px rgba(168, 85, 247, 0.3)',
          barColor: 'linear-gradient(90deg, #0284c7, #a855f7)',
          defaultTitle: 'AI Intelligence'
        };
      case 'info':
      default:
        return {
          icon: <Info size={20} color="#38bdf8" />,
          borderColor: 'rgba(56, 189, 248, 0.4)',
          accentGlow: '0 0 20px rgba(56, 189, 248, 0.2)',
          barColor: '#38bdf8',
          defaultTitle: 'Information'
        };
    }
  };

  const config = getConfig();

  return (
    <div
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      style={{
        display: 'flex',
        flexDirection: 'column',
        position: 'relative',
        minWidth: '320px',
        maxWidth: '440px',
        backgroundColor: 'rgba(15, 23, 42, 0.92)',
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
        color: '#f8fafc',
        borderRadius: '12px',
        border: `1px solid ${config.borderColor}`,
        boxShadow: `0 12px 32px -4px rgba(0, 0, 0, 0.5), ${config.accentGlow}`,
        overflow: 'hidden',
        pointerEvents: 'auto',
        transform: isClosing ? 'translateX(100%) opacity(0)' : 'translateX(0)',
        opacity: isClosing ? 0 : 1,
        transition: 'all 0.25s cubic-bezier(0.16, 1, 0.3, 1)',
        animation: 'toastEntry 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', padding: '1rem', gap: '0.75rem' }}>
        <div style={{
          marginTop: '2px',
          padding: '6px',
          borderRadius: '10px',
          backgroundColor: 'rgba(255, 255, 255, 0.06)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center'
        }}>
          {config.icon}
        </div>

        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{
            fontSize: '0.875rem',
            fontWeight: 700,
            color: '#ffffff',
            letterSpacing: '-0.01em',
            marginBottom: '0.15rem'
          }}>
            {toast.title || config.defaultTitle}
          </div>
          <div style={{
            fontSize: '0.825rem',
            color: '#cbd5e1',
            lineHeight: 1.45,
            wordBreak: 'break-word'
          }}>
            {toast.message}
          </div>
        </div>

        <button
          onClick={handleClose}
          style={{
            background: 'none',
            border: 'none',
            color: '#94a3b8',
            cursor: 'pointer',
            padding: '4px',
            borderRadius: '6px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transition: 'all 0.15s ease'
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.color = '#ffffff';
            e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.1)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.color = '#94a3b8';
            e.currentTarget.style.backgroundColor = 'transparent';
          }}
        >
          <X size={16} />
        </button>
      </div>

      {/* Progress Bar */}
      <div style={{
        height: '3px',
        width: '100%',
        backgroundColor: 'rgba(255, 255, 255, 0.08)',
        overflow: 'hidden'
      }}>
        <div
          style={{
            height: '100%',
            background: config.barColor,
            width: '100%',
            animation: `toastProgress ${duration}ms linear forwards`,
            animationPlayState: isHovered ? 'paused' : 'running'
          }}
        />
      </div>
    </div>
  );
};

// Container Component
const ToastContainer: React.FC<{ toasts: ToastItem[]; onRemove: (id: string) => void }> = ({ toasts, onRemove }) => {
  return (
    <>
      <style>{`
        @keyframes toastEntry {
          from {
            opacity: 0;
            transform: translateY(16px) scale(0.96);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }
        @keyframes toastProgress {
          from {
            width: 100%;
          }
          to {
            width: 0%;
          }
        }
      `}</style>
      <div
        style={{
          position: 'fixed',
          bottom: '1.5rem',
          right: '1.5rem',
          zIndex: 99999,
          display: 'flex',
          flexDirection: 'column',
          gap: '0.65rem',
          pointerEvents: 'none',
          maxWidth: '100vw'
        }}
      >
        {toasts.map((t) => (
          <ToastCard key={t.id} toast={t} onRemove={onRemove} />
        ))}
      </div>
    </>
  );
};
