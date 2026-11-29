import React from 'react';
import { Timer, AlertCircle, CheckCircle } from 'lucide-react';
import { TicketSlaCalculation, formatDuration } from '../../../utils/slaUtils';

interface TicketSlaSectionProps {
  sla: TicketSlaCalculation | null;
  onOpenOwnershipHistory: () => void;
}

export const TicketSlaSection: React.FC<TicketSlaSectionProps> = ({
  sla,
  onOpenOwnershipHistory
}) => {
  if (!sla) return null;

  const metrics = [sla.taken, sla.firstSolution, sla.finalSolution];

  return (
    <div
      style={{
        backgroundColor: '#ffffff',
        border: '1px solid #e2e8f0',
        borderRadius: '10px',
        padding: '0.85rem 1rem',
        boxShadow: '0 1px 2px rgba(0,0,0,0.03)'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <Timer size={15} color="var(--primary)" />
          <span style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--text-main)', letterSpacing: '-0.01em' }}>
            SLA & Response Times
          </span>
        </div>
        <span
          style={{
            fontSize: '0.68rem',
            fontWeight: 700,
            padding: '0.15rem 0.5rem',
            borderRadius: '12px',
            backgroundColor: sla.hasBreachedSla ? '#fee2e2' : '#f0fdf4',
            color: sla.hasBreachedSla ? '#b91c1c' : '#15803d',
            border: `1px solid ${sla.hasBreachedSla ? '#fecaca' : '#bbf7d0'}`
          }}
        >
          {sla.hasBreachedSla ? '⚠️ SLA Breached' : '✓ On Track'}
        </span>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.65rem' }}>
        {metrics.map((m, idx) => {
          const isMet = m.status === 'met';
          const isBreached = m.status === 'breached';
          const isWarning = m.status === 'warning';

          const cardBg = isBreached ? '#fef2f2' : isMet ? '#f0fdf4' : isWarning ? '#fffbeb' : '#f8fafc';
          const cardBorder = isBreached ? '#fecaca' : isMet ? '#bbf7d0' : isWarning ? '#fde68a' : '#e2e8f0';
          const accentColor = isBreached ? '#b91c1c' : isMet ? '#15803d' : isWarning ? '#b45309' : '#0284c7';

          return (
            <div
              key={m.title}
              style={{
                backgroundColor: cardBg,
                border: `1px solid ${cardBorder}`,
                borderRadius: '8px',
                padding: '0.6rem 0.75rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '3px'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: '0.68rem', fontWeight: 700, color: '#64748b' }}>
                  {idx + 1}. {m.title}
                </span>
                {m.isCompleted ? (
                  isBreached ? <AlertCircle size={13} color="#dc2626" /> : <CheckCircle size={13} color="#16a34a" />
                ) : (
                  <span
                    style={{
                      width: '7px',
                      height: '7px',
                      borderRadius: '50%',
                      backgroundColor: accentColor,
                      display: 'inline-block'
                    }}
                  />
                )}
              </div>

              <div style={{ display: 'flex', alignItems: 'baseline', gap: '4px', marginTop: '2px' }}>
                <span style={{ fontSize: '0.95rem', fontWeight: 800, color: accentColor }}>
                  {m.elapsedFormatted}
                </span>
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginTop: '2px',
                  fontSize: '0.64rem',
                  color: '#64748b'
                }}
              >
                <span>Target: <strong>{m.targetLabel}</strong></span>
                <span style={{ fontWeight: 600, color: accentColor }}>
                  {m.isCompleted ? (isBreached ? 'Breached' : 'Met') : 'In Progress'}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Barra de Distribución: Dev vs Cliente */}
      {sla.rawTotalElapsedMs > 0 && (
        <div style={{ marginTop: '0.75rem', paddingTop: '0.65rem', borderTop: '1px solid #f1f5f9' }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: '0.68rem',
              fontWeight: 700,
              color: '#475569',
              marginBottom: '0.35rem'
            }}
          >
            <span>⏱️ Total elapsed: {sla.rawTotalFormatted}</span>
            <span style={{ color: sla.clientWaitPercentage > 50 ? '#d97706' : '#64748b' }}>
              ⚓ Captain wait: {sla.clientWaitPercentage}% ({sla.captainWaitFormatted})
            </span>
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              fontSize: '0.62rem',
              color: '#94a3b8',
              marginBottom: '0.2rem'
            }}
          >
            <span>Timeline: start → {sla.finalSolution.isCompleted ? 'closed' : 'now'}</span>
            <button
              type="button"
              onClick={onOpenOwnershipHistory}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#0284c7',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '3px',
                padding: '1px 4px',
                borderRadius: '4px',
                fontSize: '0.64rem',
                textDecoration: 'underline'
              }}
              title="Ver desglose detallado de eventos y tiempos"
            >
              🔍 View 3-way audit ({sla.ownershipSegments.length})
            </button>
          </div>
          <div
            role="img"
            aria-label={`Cronología de responsables: ${sla.netDevFormatted} en manos del dev y ${sla.clientWaitFormatted} en manos del usuario`}
            style={{
              height: '9px',
              width: '100%',
              backgroundColor: '#e2e8f0',
              borderRadius: '5px',
              overflow: 'hidden',
              display: 'flex'
            }}
          >
            {sla.ownershipSegments.map((segment, index) => {
              const ownerLabel = segment.owner === 'captain' ? 'Captain' : segment.owner === 'owner' ? 'Owner' : 'Tech Dept';
              const ownerColor = segment.owner === 'captain' ? '#0284c7' : segment.owner === 'owner' ? '#f59e0b' : '#7c3aed';
              const startedAt = new Date(segment.startedAt).toLocaleString('en-US');
              const endedAt = new Date(segment.endedAt).toLocaleString('en-US');
              const duration = formatDuration(segment.durationMs);
              return (
                <div
                  key={`${segment.startedAt}-${index}`}
                  style={{
                    width: `${(segment.durationMs / sla.rawTotalElapsedMs) * 100}%`,
                    backgroundColor: ownerColor,
                    borderRight: index < sla.ownershipSegments.length - 1 ? '1px solid #fff' : undefined,
                    transition: 'width 0.3s'
                  }}
                  title={`${ownerLabel}: ${duration}\n${startedAt} → ${endedAt}`}
                />
              );
            })}
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '0.3rem', fontSize: '0.64rem', color: '#64748b', flexWrap: 'wrap', gap: '0.4rem' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#0284c7' }} />
              Captain: <strong>{sla.captainWaitFormatted}</strong>
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#f59e0b' }} />
              Owner: <strong>{sla.ownerWaitFormatted}</strong>
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#7c3aed' }} />
              Tech Dept: <strong>{sla.techWaitFormatted}</strong>
            </span>
          </div>
        </div>
      )}
    </div>
  );
};

