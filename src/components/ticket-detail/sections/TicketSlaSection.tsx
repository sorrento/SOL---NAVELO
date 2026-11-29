import React, { useState } from 'react';
import { Timer, ChevronRight, ChevronDown, AlertCircle, CheckCircle } from 'lucide-react';
import { TicketSlaCalculation, formatDuration } from '../../../utils/slaUtils';

interface TicketSlaSectionProps {
  sla: TicketSlaCalculation | null;
  onOpenOwnershipHistory: () => void;
}

export const TicketSlaSection: React.FC<TicketSlaSectionProps> = ({
  sla,
  onOpenOwnershipHistory
}) => {
  const [isExpanded, setIsExpanded] = useState(false);

  if (!sla) return null;

  const metrics = [sla.taken, sla.firstSolution, sla.finalSolution];

  return (
    <div
      style={{
        backgroundColor: '#ffffff',
        border: '1px solid #e2e8f0',
        borderRadius: '10px',
        padding: '0.75rem 1rem'
      }}
    >
      <button
        type="button"
        onClick={() => setIsExpanded((prev) => !prev)}
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          background: 'none',
          border: 'none',
          padding: 0,
          cursor: 'pointer',
          textAlign: 'left'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          {isExpanded ? <ChevronDown size={15} color="#64748b" /> : <ChevronRight size={15} color="#64748b" />}
          <Timer size={14} color="#64748b" />
          <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#0f172a', letterSpacing: '-0.01em' }}>
            SLA & Response Times
          </span>
          <span style={{ fontSize: '0.72rem', color: '#94a3b8', fontWeight: 500 }}>
            ({sla.rawTotalFormatted} elapsed)
          </span>
        </div>

        <span
          style={{
            fontSize: '0.68rem',
            fontWeight: 600,
            padding: '0.15rem 0.5rem',
            borderRadius: '9999px',
            backgroundColor: '#f8fafc',
            color: sla.hasBreachedSla ? '#b91c1c' : '#475569',
            border: '1px solid #e2e8f0'
          }}
        >
          {sla.hasBreachedSla ? 'SLA Breached' : 'On Track'}
        </span>
      </button>

      {isExpanded && (
        <div style={{ marginTop: '0.75rem', paddingTop: '0.75rem', borderTop: '1px solid #f1f5f9' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.6rem' }}>
            {metrics.map((m, idx) => {
              const isMet = m.status === 'met';
              const isBreached = m.status === 'breached';
              const isWarning = m.status === 'warning';

              const dotColor = isBreached ? '#dc2626' : isMet ? '#16a34a' : isWarning ? '#d97706' : '#64748b';

              return (
                <div
                  key={m.title}
                  style={{
                    backgroundColor: '#f8fafc',
                    border: '1px solid #e2e8f0',
                    borderRadius: '8px',
                    padding: '0.55rem 0.7rem',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '3px'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '4px' }}>
                    <span style={{ fontSize: '0.68rem', fontWeight: 600, color: '#64748b' }}>
                      {idx + 1}. {m.title}
                    </span>
                    {m.isCompleted ? (
                      isBreached ? <AlertCircle size={12} color="#dc2626" /> : <CheckCircle size={12} color="#16a34a" />
                    ) : (
                      <span
                        style={{
                          width: '6px',
                          height: '6px',
                          borderRadius: '50%',
                          backgroundColor: dotColor,
                          display: 'inline-block',
                          flexShrink: 0
                        }}
                      />
                    )}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'baseline', gap: '4px', marginTop: '2px' }}>
                    <span style={{ fontSize: '0.92rem', fontWeight: 700, color: isBreached ? '#b91c1c' : '#0f172a' }}>
                      {m.elapsedFormatted}
                    </span>
                  </div>

                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginTop: '2px',
                    fontSize: '0.64rem',
                    color: '#94a3b8',
                    gap: '4px'
                  }}>
                    <span>Target: <strong style={{ color: '#64748b' }}>{m.targetLabel}</strong></span>
                    <span style={{ fontWeight: 600, color: isBreached ? '#b91c1c' : '#64748b', whiteSpace: 'nowrap' }}>
                      {m.isCompleted ? (isBreached ? 'Breached' : 'Met') : 'In Progress'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {sla.rawTotalElapsedMs > 0 && (
            <div style={{ marginTop: '0.75rem', paddingTop: '0.65rem', borderTop: '1px solid #f1f5f9' }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: '0.68rem',
                  fontWeight: 600,
                  color: '#64748b',
                  marginBottom: '0.35rem'
                }}
              >
                <span>Total elapsed: {sla.rawTotalFormatted}</span>
                <span>Captain wait: {sla.clientWaitPercentage}% ({sla.captainWaitFormatted})</span>
              </div>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  fontSize: '0.65rem',
                  color: '#94a3b8',
                  marginBottom: '4px'
                }}
              >
                <span>Timeline: start → {sla.finalSolution.isCompleted ? 'closed' : 'now'}</span>
                <button
                  type="button"
                  onClick={onOpenOwnershipHistory}
                  style={{
                    background: 'none',
                    border: 'none',
                    padding: 0,
                    color: '#475569',
                    fontSize: '0.66rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    textDecoration: 'underline'
                  }}
                >
                  View 3-way audit ({sla.ownershipSegments.length})
                </button>
              </div>

              <div
                role="img"
                aria-label={`Ownership timeline: ${sla.netDevFormatted} Owner/Tech and ${sla.captainWaitFormatted} Captain`}
                style={{
                  height: '7px',
                  width: '100%',
                  backgroundColor: '#e2e8f0',
                  borderRadius: '4px',
                  overflow: 'hidden',
                  display: 'flex'
                }}
              >
                {sla.ownershipSegments.map((segment, index) => {
                  const ownerLabel = segment.owner === 'captain' ? 'Captain' : segment.owner === 'owner' ? 'Owner' : 'Tech Dept';
                  const ownerColor = segment.owner === 'captain' ? '#0284c7' : segment.owner === 'owner' ? '#94a3b8' : '#334155';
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
                      title={`${ownerLabel}: ${duration} (${startedAt} → ${endedAt})`}
                    />
                  );
                })}
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '0.35rem', fontSize: '0.65rem', color: '#64748b', flexWrap: 'wrap', gap: '0.4rem' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                  <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#0284c7' }} />
                  Captain: <strong>{sla.captainWaitFormatted}</strong>
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                  <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#94a3b8' }} />
                  Owner: <strong>{sla.ownerWaitFormatted}</strong>
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                  <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#334155' }} />
                  Tech Dept: <strong>{sla.techWaitFormatted}</strong>
                </span>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
