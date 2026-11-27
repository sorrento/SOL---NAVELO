import React, { createContext, useContext, useState, useCallback, useRef } from 'react';
import { AlertTriangle, Trash2, Info, X } from 'lucide-react';

export interface ConfirmDialogOptions {
  title?: string;
  message: React.ReactNode;
  confirmText?: string;
  cancelText?: string;
  type?: 'danger' | 'warning' | 'info';
}

interface ConfirmContextType {
  confirm: (options: ConfirmDialogOptions) => Promise<boolean>;
}

const ConfirmContext = createContext<ConfirmContextType | undefined>(undefined);

export const ConfirmProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [options, setOptions] = useState<ConfirmDialogOptions>({ message: '' });
  const [loading, setLoading] = useState(false);
  const resolveRef = useRef<((value: boolean) => void) | null>(null);

  const confirm = useCallback((opts: ConfirmDialogOptions): Promise<boolean> => {
    setOptions(opts);
    setIsOpen(true);
    setLoading(false);
    return new Promise<boolean>((resolve) => {
      resolveRef.current = resolve;
    });
  }, []);

  const handleConfirm = async () => {
    setLoading(true);
    if (resolveRef.current) {
      resolveRef.current(true);
      resolveRef.current = null;
    }
    setIsOpen(false);
    setLoading(false);
  };

  const handleCancel = () => {
    if (resolveRef.current) {
      resolveRef.current(false);
      resolveRef.current = null;
    }
    setIsOpen(false);
    setLoading(false);
  };

  const type = options.type || 'danger';

  const getTypeStyles = () => {
    switch (type) {
      case 'warning':
        return {
          icon: <AlertTriangle size={24} color="#f59e0b" />,
          badgeBg: '#fef3c7',
          borderColor: 'rgba(245, 158, 11, 0.3)',
          confirmBtnBg: '#f59e0b',
          confirmBtnHover: '#d97706',
          title: options.title || 'Confirm Action'
        };
      case 'info':
        return {
          icon: <Info size={24} color="#0284c7" />,
          badgeBg: '#e0f2fe',
          borderColor: 'rgba(2, 132, 199, 0.3)',
          confirmBtnBg: '#0284c7',
          confirmBtnHover: '#0369a1',
          title: options.title || 'Notice'
        };
      case 'danger':
      default:
        return {
          icon: <Trash2 size={24} color="#ef4444" />,
          badgeBg: '#fee2e2',
          borderColor: 'rgba(239, 68, 68, 0.3)',
          confirmBtnBg: '#ef4444',
          confirmBtnHover: '#dc2626',
          title: options.title || 'Delete Confirmation'
        };
    }
  };

  const typeStyle = getTypeStyles();

  return (
    <ConfirmContext.Provider value={{ confirm }}>
      {children}
      {isOpen && (
        <div
          onClick={handleCancel}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 100000,
            backgroundColor: 'rgba(15, 23, 42, 0.65)',
            backdropFilter: 'blur(8px)',
            WebkitBackdropFilter: 'blur(8px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem',
            animation: 'confirmBackdropFade 0.2s ease-out forwards'
          }}
        >
          <style>{`
            @keyframes confirmBackdropFade {
              from { opacity: 0; }
              to { opacity: 1; }
            }
            @keyframes confirmModalPop {
              from { opacity: 0; transform: scale(0.94) translateY(8px); }
              to { opacity: 1; transform: scale(1) translateY(0); }
            }
          `}</style>
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '440px',
              backgroundColor: '#ffffff',
              borderRadius: '16px',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.2), 0 10px 10px -5px rgba(0, 0, 0, 0.1)',
              border: `1px solid ${typeStyle.borderColor}`,
              overflow: 'hidden',
              animation: 'confirmModalPop 0.25s cubic-bezier(0.16, 1, 0.3, 1) forwards'
            }}
          >
            <div style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '1rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                  <div style={{
                    width: '44px',
                    height: '44px',
                    borderRadius: '12px',
                    backgroundColor: typeStyle.badgeBg,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0
                  }}>
                    {typeStyle.icon}
                  </div>
                  <div>
                    <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: '#0f172a', margin: 0, letterSpacing: '-0.01em' }}>
                      {typeStyle.title}
                    </h3>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleCancel}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#94a3b8',
                    cursor: 'pointer',
                    padding: '4px',
                    borderRadius: '6px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.color = '#0f172a')}
                  onMouseLeave={(e) => (e.currentTarget.style.color = '#94a3b8')}
                >
                  <X size={18} />
                </button>
              </div>

              <div style={{
                fontSize: '0.9rem',
                color: '#475569',
                lineHeight: 1.5,
                margin: 0,
                paddingLeft: '0.25rem'
              }}>
                {options.message}
              </div>

              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'flex-end',
                gap: '0.75rem',
                marginTop: '0.5rem',
                paddingTop: '1rem',
                borderTop: '1px solid #f1f5f9'
              }}>
                <button
                  type="button"
                  onClick={handleCancel}
                  className="btn btn-secondary"
                  style={{
                    padding: '0.55rem 1.1rem',
                    fontSize: '0.875rem',
                    fontWeight: 600,
                    borderRadius: '8px'
                  }}
                >
                  {options.cancelText || 'Cancel'}
                </button>

                <button
                  type="button"
                  onClick={handleConfirm}
                  disabled={loading}
                  style={{
                    backgroundColor: typeStyle.confirmBtnBg,
                    color: 'white',
                    border: 'none',
                    padding: '0.55rem 1.25rem',
                    fontSize: '0.875rem',
                    fontWeight: 700,
                    borderRadius: '8px',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
                    transition: 'all 0.15s ease'
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = typeStyle.confirmBtnHover)}
                  onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = typeStyle.confirmBtnBg)}
                >
                  {type === 'danger' && <Trash2 size={15} />}
                  {options.confirmText || 'Confirm'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </ConfirmContext.Provider>
  );
};

export const useConfirm = () => {
  const ctx = useContext(ConfirmContext);
  if (!ctx) {
    throw new Error('useConfirm must be used within a ConfirmProvider');
  }
  return ctx;
};
