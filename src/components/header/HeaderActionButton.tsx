import React from 'react';

interface HeaderActionButtonProps {
  onClick: () => void;
  title: string;
  ariaLabel: string;
  isActive?: boolean;
  activeBg?: string;
  activeColor?: string;
  inactiveColor?: string;
  activeShadow?: string;
  children: React.ReactNode;
}

export const HeaderActionButton: React.FC<HeaderActionButtonProps> = ({
  onClick,
  title,
  ariaLabel,
  isActive = false,
  activeBg = 'white',
  activeColor = 'var(--primary)',
  inactiveColor = 'var(--text-muted)',
  activeShadow = '0 1px 2px rgba(0,0,0,0.05)',
  children
}) => (
  <button
    type="button"
    onClick={onClick}
    title={title}
    aria-label={ariaLabel}
    style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '0.45rem',
      border: 'none',
      borderRadius: '6px',
      cursor: 'pointer',
      backgroundColor: isActive ? activeBg : 'transparent',
      color: isActive ? activeColor : inactiveColor,
      boxShadow: isActive ? activeShadow : 'none'
    }}
  >
    {children}
  </button>
);
