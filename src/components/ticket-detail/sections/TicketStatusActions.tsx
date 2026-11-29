import React, { useState } from 'react';
import { CheckCircle2, HelpCircle, Wrench, Ship, Crown, XCircle, PackageCheck } from 'lucide-react';
import { STATUS_CONFIG, Ticket, TicketStatus } from '../../../types/ticket';
import { useAuth } from '../../../context/AuthContext';
import { getTicketWaitingFor, getWaitingForLabel } from '../../../utils/ticketFlow';

interface TicketStatusActionsProps {
  ticket: Ticket;
  isDev: boolean;
  updatingStatus: boolean;
  silentStatusNotify: boolean;
  setSilentStatusNotify: (v: boolean) => void;
  onOpenClarification: (mode: 'create' | 'view' | 'answer') => void;
  onStatusChange: (newStatus: TicketStatus, targetRole?: 'captain' | 'owner' | 'tech', note?: string) => void;
  onRejectWithReason?: (reason: string) => void;
}

export const TicketStatusActions: React.FC<TicketStatusActionsProps> = ({
  ticket,
  updatingStatus,
  onStatusChange,
  onRejectWithReason
}) => {
  const { currentUser, isCaptain, isOwner, isTech, isFleetManager } = useAuth();
  const [rejecting, setRejecting] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  const waitingFor = getTicketWaitingFor(ticket);
  const vessel = ticket.vesselName || ticket.companyName;
  const waitingLabel = getWaitingForLabel(waitingFor, vessel);
  const isMyTurn = waitingFor === currentUser?.role;
  const isClosed = ticket.status === 'closed' || ticket.status === 'rejected';
  const statusConfig = STATUS_CONFIG[ticket.status] || STATUS_CONFIG.submitted;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
      {/* Clean 3-Way "Who Has the Ball" Banner */}
      <div style={{
        padding: '0.75rem 0.9rem',
        borderRadius: '10px',
        backgroundColor: '#f8fafc',
        border: '1px solid #e2e8f0',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '0.5rem'
      }}>
        <div>
          <div style={{ fontSize: '0.68rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
            Current Status & Turn
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.2rem', flexWrap: 'wrap' }}>
            <span style={{
              fontSize: '0.76rem',
              fontWeight: 700,
              color: statusConfig.color,
              backgroundColor: '#ffffff',
              border: '1px solid #e2e8f0',
              padding: '2px 8px',
              borderRadius: '9999px'
            }}>
              {statusConfig.label}
            </span>
            {!isClosed && (
              <span style={{ fontSize: '0.8rem', fontWeight: 700, color: isMyTurn ? '#0f172a' : '#475569' }}>
                {isMyTurn ? `● Your Turn (${waitingLabel})` : `Waiting on: ${waitingLabel}`}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Role-Aware Quick Handoff Actions */}
      {!isClosed && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
          {/* Owner actions */}
          {isOwner && ticket.category !== 'provisions' && ticket.status === 'submitted' && (
            <button
              type="button"
              disabled={updatingStatus}
              onClick={() => onStatusChange('tech_review', 'tech', 'Routed to **Tech Dept** for diagnosis & quotes.')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                padding: '0.42rem 0.8rem',
                borderRadius: '7px',
                border: 'none',
                backgroundColor: '#0f172a',
                color: '#ffffff',
                fontSize: '0.76rem',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              <Wrench size={13} /> Send to Tech Dept
            </button>
          )}

          {isOwner && ticket.category === 'provisions' && ticket.status === 'submitted' && (
            <button
              type="button"
              disabled={updatingStatus}
              onClick={() => onStatusChange('in_execution', 'owner', 'Provisions approved by **Owner**; arranging delivery.')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                padding: '0.42rem 0.8rem',
                borderRadius: '7px',
                border: 'none',
                backgroundColor: '#0f172a',
                color: '#ffffff',
                fontSize: '0.76rem',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              <CheckCircle2 size={13} /> Approve Provisions
            </button>
          )}

          {/* Ask Captain for clarification (Owner or Tech) */}
          {isFleetManager && ticket.status !== 'captain_validation' && (
            <button
              type="button"
              disabled={updatingStatus}
              onClick={() => onStatusChange('needs_info', 'captain', 'Requested clarification from **Captain**.')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                padding: '0.42rem 0.75rem',
                borderRadius: '7px',
                border: '1px solid #cbd5e1',
                backgroundColor: '#ffffff',
                color: '#334155',
                fontSize: '0.76rem',
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              <HelpCircle size={13} color="#64748b" /> Ask Captain
            </button>
          )}

          {/* Tech Dept can ask Owner */}
          {isTech && (
            <button
              type="button"
              disabled={updatingStatus}
              onClick={() => onStatusChange('needs_info', 'owner', 'Requested input from **Owner**.')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                padding: '0.42rem 0.75rem',
                borderRadius: '7px',
                border: '1px solid #cbd5e1',
                backgroundColor: '#ffffff',
                color: '#334155',
                fontSize: '0.76rem',
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              <Crown size={13} color="#64748b" /> Ask Owner
            </button>
          )}

          {/* Captain responding to Needs Info */}
          {isCaptain && ticket.status === 'needs_info' && (
            <button
              type="button"
              disabled={updatingStatus}
              onClick={() =>
                onStatusChange(
                  ticket.category === 'provisions' ? 'submitted' : 'tech_review',
                  ticket.category === 'provisions' ? 'owner' : 'tech',
                  'Captain provided requested details.'
                )
              }
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                padding: '0.42rem 0.8rem',
                borderRadius: '7px',
                border: 'none',
                backgroundColor: '#0284c7',
                color: '#ffffff',
                fontSize: '0.76rem',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              <Ship size={13} /> Send Info Back
            </button>
          )}

          {/* Mark Delivered / Fixed -> Captain Validation */}
          {isFleetManager && ticket.status !== 'captain_validation' && (
            <button
              type="button"
              disabled={updatingStatus}
              onClick={() => onStatusChange('captain_validation', 'captain', 'Marked as delivered / repaired. Awaiting **Captain** sign-off.')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                padding: '0.42rem 0.8rem',
                borderRadius: '7px',
                border: 'none',
                backgroundColor: '#0284c7',
                color: '#ffffff',
                fontSize: '0.76rem',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              <PackageCheck size={13} /> Mark Delivered / Fixed
            </button>
          )}

          {/* Captain Sign-off -> Closed */}
          {isCaptain && (
            <button
              type="button"
              disabled={updatingStatus}
              onClick={() => onStatusChange('closed', undefined, 'Confirmed receipt / repair on board. Request **Closed**.')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                padding: '0.42rem 0.85rem',
                borderRadius: '7px',
                border: 'none',
                backgroundColor: '#0f172a',
                color: '#ffffff',
                fontSize: '0.76rem',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              <CheckCircle2 size={13} /> Confirm & Close
            </button>
          )}

          {/* Owner Reject */}
          {isOwner && onRejectWithReason && (
            <button
              type="button"
              disabled={updatingStatus}
              onClick={() => setRejecting((prev) => !prev)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                padding: '0.42rem 0.75rem',
                borderRadius: '7px',
                border: '1px solid #cbd5e1',
                backgroundColor: '#ffffff',
                color: '#64748b',
                fontSize: '0.76rem',
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              <XCircle size={13} /> Reject
            </button>
          )}
        </div>
      )}

      {rejecting && onRejectWithReason && (
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <input
            type="text"
            placeholder="Reason for rejection..."
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            style={{ flex: 1, minWidth: '200px', padding: '0.45rem 0.65rem', borderRadius: '6px', border: '1px solid #fca5a5', fontSize: '0.82rem' }}
          />
          <button
            type="button"
            onClick={() => {
              if (!rejectReason.trim()) return;
              onRejectWithReason(rejectReason.trim());
              setRejecting(false);
              setRejectReason('');
            }}
            style={{
              padding: '0.45rem 0.8rem',
              borderRadius: '6px',
              border: 'none',
              backgroundColor: '#dc2626',
              color: '#ffffff',
              fontSize: '0.78rem',
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            Confirm Reject
          </button>
        </div>
      )}

      {ticket.status === 'rejected' && ticket.rejectionReason && (
        <div style={{
          padding: '0.65rem 0.85rem',
          borderRadius: '8px',
          backgroundColor: '#fef2f2',
          border: '1px solid #fecaca',
          color: '#991b1b',
          fontSize: '0.8rem',
          fontWeight: 600
        }}>
          Rejection reason: {ticket.rejectionReason}
        </div>
      )}
    </div>
  );
};
