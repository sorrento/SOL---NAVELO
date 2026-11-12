import React from 'react';

interface PriorityBacklogSwitchesProps {
  isDev: boolean;
  isUrgent: boolean;
  setIsUrgent: (urgent: boolean | ((prev: boolean) => boolean)) => void;
  isBacklog: boolean;
  setIsBacklog: (backlog: boolean | ((prev: boolean) => boolean)) => void;
}

export const PriorityBacklogSwitches: React.FC<PriorityBacklogSwitchesProps> = ({
  isDev,
  isUrgent,
  setIsUrgent,
  isBacklog,
  setIsBacklog
}) => {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
      {/* Switch compacto de Backlog (Solo Dev) */}
      {isDev && (
        <label style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '8px',
          cursor: 'pointer',
          userSelect: 'none'
        }}>
          <div style={{
            position: 'relative',
            width: '32px',
            height: '18px',
            backgroundColor: isBacklog ? '#64748b' : '#cbd5e1',
            borderRadius: '20px',
            transition: 'all 0.2s ease',
            flexShrink: 0
          }}>
            <input
              type="checkbox"
              checked={isBacklog}
              onChange={(e) => {
                const val = e.target.checked;
                setIsBacklog(val);
                if (val) setIsUrgent(false);
              }}
              style={{ opacity: 0, width: 0, height: 0, position: 'absolute' }}
            />
            <div style={{
              position: 'absolute',
              height: '12px',
              width: '12px',
              left: isBacklog ? '17px' : '3px',
              bottom: '3px',
              backgroundColor: 'white',
              borderRadius: '50%',
              transition: 'all 0.2s ease',
              boxShadow: '0 1px 2px rgba(0,0,0,0.2)'
            }} />
          </div>
          <span style={{
            fontSize: '0.76rem',
            fontWeight: 600,
            color: isBacklog ? '#475569' : '#64748b'
          }}>
            Backlog
          </span>
        </label>
      )}

      {/* Switch compacto de Urgente */}
      <label style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '8px',
        cursor: 'pointer',
        userSelect: 'none'
      }}>
        <div style={{
          position: 'relative',
          width: '32px',
          height: '18px',
          backgroundColor: isUrgent ? '#dc2626' : '#cbd5e1',
          borderRadius: '20px',
          transition: 'all 0.2s ease',
          flexShrink: 0
        }}>
          <input
            type="checkbox"
            checked={isUrgent}
            onChange={(e) => {
              const val = e.target.checked;
              setIsUrgent(val);
              if (val) setIsBacklog(false);
            }}
            style={{ opacity: 0, width: 0, height: 0, position: 'absolute' }}
          />
          <div style={{
            position: 'absolute',
            height: '12px',
            width: '12px',
            left: isUrgent ? '17px' : '3px',
            bottom: '3px',
            backgroundColor: 'white',
            borderRadius: '50%',
            transition: 'all 0.2s ease',
            boxShadow: '0 1px 2px rgba(0,0,0,0.2)'
          }} />
        </div>
        <span style={{
          fontSize: '0.76rem',
          fontWeight: 600,
          color: isUrgent ? '#dc2626' : '#64748b'
        }}>
          Urgente
        </span>
      </label>
    </div>
  );
};

