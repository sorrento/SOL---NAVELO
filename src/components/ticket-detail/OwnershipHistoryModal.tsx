import React from 'react';
import { X, Clock, Ship, Crown, Wrench, Activity, ArrowRight } from 'lucide-react';
import { TicketOwnershipSegment, formatDuration } from '../../utils/slaUtils';
import { Ticket, TicketComment, STATUS_CONFIG } from '../../types/ticket';
import { Role } from '../../types/user';

interface OwnershipHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  ticket: Ticket;
  comments: TicketComment[];
  segments: TicketOwnershipSegment[];
  rawTotalElapsedMs: number;
  rawTotalFormatted: string;
  captainWaitFormatted?: string;
  ownerWaitFormatted?: string;
  techWaitFormatted?: string;
  netDevFormatted?: string;
  clientWaitFormatted?: string;
}

const OWNER_META: Record<'captain' | 'owner' | 'tech', {
  label: string;
  color: string;
  bg: string;
  border: string;
}> = {
  captain: {
    label: 'Captain',
    color: '#0369a1',
    bg: '#e0f2fe',
    border: '#bae6fd'
  },
  owner: {
    label: 'Owner',
    color: '#b45309',
    bg: '#fef3c7',
    border: '#fde68a'
  },
  tech: {
    label: 'Tech Dept',
    color: '#6d28d9',
    bg: '#ede9fe',
    border: '#ddd6fe'
  }
};

export const OwnershipHistoryModal: React.FC<OwnershipHistoryModalProps> = ({
  isOpen,
  onClose,
  ticket,
  comments,
  segments,
  rawTotalElapsedMs,
  rawTotalFormatted,
  captainWaitFormatted,
  ownerWaitFormatted,
  techWaitFormatted
}) => {
  if (!isOpen) return null;

  const captainMs = segments.filter((s) => s.owner === 'captain').reduce((a, b) => a + b.durationMs, 0);
  const ownerMs = segments.filter((s) => s.owner === 'owner').reduce((a, b) => a + b.durationMs, 0);
  const techMs = segments.filter((s) => s.owner === 'tech').reduce((a, b) => a + b.durationMs, 0);

  const enrichedSegments = segments.map((seg, idx) => {
    const startTimeMs = new Date(seg.startedAt).getTime();
    let triggerDescription = 'Request submitted';
    let triggerAuthor = ticket.authorName || ticket.authorEmail || 'Captain';
    let triggerRole: Role = 'captain';

    if (idx > 0) {
      const matchingComment = comments.find((c) => {
        const commentTime = new Date(c.createdAt).getTime();
        return Math.abs(commentTime - startTimeMs) < 1500;
      });

      if (matchingComment) {
        triggerAuthor = matchingComment.authorName || matchingComment.authorEmail || OWNER_META[matchingComment.authorRole]?.label || 'User';
        triggerRole = matchingComment.authorRole;
        if (matchingComment.statusChange) {
          const fromLabel = STATUS_CONFIG[matchingComment.statusChange.from]?.label || matchingComment.statusChange.from;
          const toLabel = STATUS_CONFIG[matchingComment.statusChange.to]?.label || matchingComment.statusChange.to;
          triggerDescription = `Status change: ${fromLabel} → ${toLabel}`;
        } else {
          triggerDescription = `Comment by ${OWNER_META[triggerRole]?.label || triggerRole}`;
        }
      } else {
        triggerDescription = 'Status update / Handoff';
        triggerAuthor = ticket.lastActorName || ticket.lastActorEmail || 'System';
        triggerRole = ticket.lastActorRole || 'owner';
      }
    }

    const percentage = rawTotalElapsedMs > 0
      ? Math.round((seg.durationMs / rawTotalElapsedMs) * 100)
      : 0;

    return {
      ...seg,
      index: idx + 1,
      triggerDescription,
      triggerAuthor,
      triggerRole,
      percentage
    };
  });

  const renderIcon = (owner: 'captain' | 'owner' | 'tech', size = 14) => {
    if (owner === 'captain') return <Ship size={size} />;
    if (owner === 'owner') return <Crown size={size} />;
    return <Wrench size={size} />;
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.65)',
        backdropFilter: 'blur(3px)',
        zIndex: 9999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1rem'
      }}
      onClick={onClose}
    >
      <div
        style={{
          backgroundColor: '#ffffff',
          borderRadius: '14px',
          width: '100%',
          maxWidth: '780px',
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.2)',
          overflow: 'hidden'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          style={{
            padding: '1.2rem 1.5rem',
            borderBottom: '1px solid #e2e8f0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: '#f8fafc'
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Clock size={18} color="#0284c7" />
              <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: '#0f172a' }}>
                3-Way Ownership & Turn Audit
              </h3>
            </div>
            <p style={{ margin: '4px 0 0', fontSize: '0.78rem', color: '#64748b' }}>
              Exact time held by Captain, Owner, and Tech Dept across every handoff.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{
              background: 'transparent',
              border: 'none',
              padding: '6px',
              borderRadius: '8px',
              cursor: 'pointer',
              color: '#64748b',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Summary Cards */}
        <div style={{ padding: '1rem 1.5rem', borderBottom: '1px solid #e2e8f0', backgroundColor: '#ffffff' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '0.75rem' }}>
            <div style={{ padding: '0.75rem', borderRadius: '10px', backgroundColor: '#f8fafc', border: '1px solid #e2e8f0' }}>
              <div style={{ fontSize: '0.7rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>Total Elapsed</div>
              <div style={{ fontSize: '1.1rem', fontWeight: 800, color: '#0f172a', marginTop: '2px' }}>{rawTotalFormatted}</div>
            </div>
            <div style={{ padding: '0.75rem', borderRadius: '10px', backgroundColor: '#e0f2fe', border: '1px solid #bae6fd' }}>
              <div style={{ fontSize: '0.7rem', fontWeight: 700, color: '#0369a1', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: '4px' }}>
                <Ship size={12} /> Captain
              </div>
              <div style={{ fontSize: '1.1rem', fontWeight: 800, color: '#0c4a6e', marginTop: '2px' }}>
                {captainWaitFormatted || formatDuration(captainMs)}
              </div>
            </div>
            <div style={{ padding: '0.75rem', borderRadius: '10px', backgroundColor: '#fef3c7', border: '1px solid #fde68a' }}>
              <div style={{ fontSize: '0.7rem', fontWeight: 700, color: '#b45309', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: '4px' }}>
                <Crown size={12} /> Owner
              </div>
              <div style={{ fontSize: '1.1rem', fontWeight: 800, color: '#78350f', marginTop: '2px' }}>
                {ownerWaitFormatted || formatDuration(ownerMs)}
              </div>
            </div>
            <div style={{ padding: '0.75rem', borderRadius: '10px', backgroundColor: '#ede9fe', border: '1px solid #ddd6fe' }}>
              <div style={{ fontSize: '0.7rem', fontWeight: 700, color: '#6d28d9', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: '4px' }}>
                <Wrench size={12} /> Tech Dept
              </div>
              <div style={{ fontSize: '1.1rem', fontWeight: 800, color: '#4c1d95', marginTop: '2px' }}>
                {techWaitFormatted || formatDuration(techMs)}
              </div>
            </div>
          </div>
        </div>

        {/* Timeline */}
        <div style={{ padding: '1.25rem 1.5rem', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          {enrichedSegments.length === 0 ? (
            <div style={{ textAlign: 'center', color: '#64748b', padding: '2rem' }}>
              No ownership segments recorded yet.
            </div>
          ) : (
            enrichedSegments.map((seg) => {
              const meta = OWNER_META[seg.owner];
              return (
                <div
                  key={`${seg.index}-${seg.startedAt}`}
                  style={{
                    border: `1px solid ${meta.border}`,
                    borderRadius: '10px',
                    padding: '0.85rem 1rem',
                    backgroundColor: '#ffffff',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.45rem'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <span style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.3rem',
                        padding: '0.2rem 0.55rem',
                        borderRadius: '9999px',
                        backgroundColor: meta.bg,
                        color: meta.color,
                        fontSize: '0.74rem',
                        fontWeight: 800
                      }}>
                        {renderIcon(seg.owner, 13)}
                        {meta.label}
                      </span>
                      <span style={{ fontSize: '0.76rem', color: '#475569', fontWeight: 600 }}>
                        {seg.triggerDescription}
                      </span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <span style={{ fontSize: '0.82rem', fontWeight: 800, color: '#0f172a' }}>
                        {formatDuration(seg.durationMs)}
                      </span>
                      <span style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: 600 }}>
                        ({seg.percentage}%)
                      </span>
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.72rem', color: '#64748b', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <Activity size={12} /> By: <strong>{seg.triggerAuthor}</strong>
                    </span>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      {new Date(seg.startedAt).toLocaleString()} <ArrowRight size={11} /> {new Date(seg.endedAt).toLocaleString()}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
