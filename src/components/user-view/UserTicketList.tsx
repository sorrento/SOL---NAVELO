import React, { useState, useMemo } from 'react';
import { CATEGORY_CONFIG, STATUS_CONFIG, Ticket, TicketCategory } from '../../types/ticket';
import { getTicketWaitingFor } from '../../utils/ticketFlow';
import { uniqueCompanyNames } from '../../utils/companyUtils';
import {
  Ship,
  Inbox,
  Eye,
  EyeOff,
  Layers,
  Wrench,
  Package,
  Utensils,
  AlertCircle,
  Hourglass,
  Tag,
  List,
  LayoutGrid,
  ChevronRight,
  ChevronDown
} from 'lucide-react';
import { ticketService } from '../../services/ticketService';
import { useConfirm } from '../../context/ConfirmContext';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
import { UserTicketCard } from './UserTicketCard';

interface UserTicketListProps {
  tickets: Ticket[];
  onSelectTicket: (ticket: Ticket) => void;
}

type GroupCriteria = 'vessel' | 'category' | 'status' | 'waiting_time' | 'none';

interface TicketGroup {
  key: string;
  title: string;
  tickets: Ticket[];
  maxHours: number;
}

function getWaitingBucket(ticket: Ticket): { key: string; title: string; order: number; hours: number } {
  const refDate = ticket.lastActivityAt || ticket.updatedAt || ticket.createdAt;
  const hours = Math.max(0, (Date.now() - new Date(refDate).getTime()) / (1000 * 60 * 60));
  if (hours >= 168) return { key: 'over_week', title: 'Over a week', order: 0, hours };
  if (hours >= 48) return { key: '2_7_days', title: '2 to 7 days', order: 1, hours };
  if (hours >= 24) return { key: '24_48_hours', title: '24 to 48 hours', order: 2, hours };
  return { key: 'under_24h', title: 'Less than 24 hours', order: 3, hours };
}

function groupTickets(tickets: Ticket[], criteria: GroupCriteria): TicketGroup[] {
  if (criteria === 'none') return [];

  const map = new Map<string, { title: string; order: number; tickets: Ticket[]; maxHours: number }>();

  for (const t of tickets) {
    const refDate = t.lastActivityAt || t.updatedAt || t.createdAt;
    const hours = Math.max(0, (Date.now() - new Date(refDate).getTime()) / (1000 * 60 * 60));

    let key = '';
    let title = '';
    let order = 0;

    if (criteria === 'vessel') {
      const vessel = t.vesselName || t.companyName || 'Unassigned Vessel';
      key = vessel.toLowerCase();
      title = vessel;
    } else if (criteria === 'category') {
      key = t.category || 'maintenance';
      title = CATEGORY_CONFIG[t.category]?.label || t.category;
    } else if (criteria === 'status') {
      key = t.status;
      title = STATUS_CONFIG[t.status]?.label || t.status;
    } else {
      const bucket = getWaitingBucket(t);
      key = bucket.key;
      title = bucket.title;
      order = bucket.order;
    }

    const existing = map.get(key);
    if (existing) {
      existing.tickets.push(t);
      existing.maxHours = Math.max(existing.maxHours, hours);
    } else {
      map.set(key, { title, order, tickets: [t], maxHours: hours });
    }
  }

  return Array.from(map.entries())
    .map(([key, val]) => ({ key, title: val.title, tickets: val.tickets, maxHours: val.maxHours, order: val.order }))
    .sort((a, b) => (criteria === 'waiting_time' ? a.order - b.order : a.title.localeCompare(b.title)));
}

function formatMaxWait(hours: number): string {
  if (hours >= 24) return `${Math.floor(hours / 24)}d`;
  return `${Math.max(1, Math.floor(hours))}h`;
}

export const UserTicketList: React.FC<UserTicketListProps> = ({ tickets, onSelectTicket }) => {
  const { currentUser, isFleetManager } = useAuth();
  const { confirm } = useConfirm();
  const { toast } = useToast();

  const [vesselFilter, setVesselFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [groupBy, setGroupBy] = useState<GroupCriteria>('vessel');
  const [showClosed, setShowClosed] = useState<boolean>(false);
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});

  const vessels = useMemo(
    () => uniqueCompanyNames(tickets.map((t) => t.vesselName || t.companyName)),
    [tickets]
  );

  const baseFiltered = useMemo(() => {
    return tickets
      .filter((t) => {
        if (vesselFilter !== 'all') {
          const v = (t.vesselName || t.companyName || '').toLowerCase();
          if (v !== vesselFilter.toLowerCase()) return false;
        }
        if (categoryFilter !== 'all' && t.category !== categoryFilter) return false;
        return true;
      })
      .sort((a, b) => (b.lastActivityAt || b.createdAt).localeCompare(a.lastActivityAt || a.createdAt));
  }, [tickets, vesselFilter, categoryFilter]);

  const activeTickets = useMemo(
    () => baseFiltered.filter((t) => t.status !== 'closed' && t.status !== 'rejected'),
    [baseFiltered]
  );

  const myTurnTickets = useMemo(
    () => activeTickets.filter((t) => getTicketWaitingFor(t) === currentUser?.role),
    [activeTickets, currentUser?.role]
  );

  const waitingOthersTickets = useMemo(
    () => activeTickets.filter((t) => getTicketWaitingFor(t) !== currentUser?.role),
    [activeTickets, currentUser?.role]
  );

  const closedTickets = useMemo(
    () => baseFiltered.filter((t) => t.status === 'closed' || t.status === 'rejected'),
    [baseFiltered]
  );

  const myTurnGroups = useMemo(() => groupTickets(myTurnTickets, groupBy), [myTurnTickets, groupBy]);
  const waitingOthersGroups = useMemo(() => groupTickets(waitingOthersTickets, groupBy), [waitingOthersTickets, groupBy]);

  const handleDelete = async (e: React.MouseEvent, ticketId: string) => {
    e.stopPropagation();
    const ok = await confirm({
      title: 'Archive Request',
      message: `Archive request #${ticketId}?`,
      confirmText: 'Archive',
      cancelText: 'Cancel',
      type: 'warning'
    });
    if (ok) {
      try {
        await ticketService.archiveTicket(ticketId, {
          name: currentUser?.name || 'Fleet Manager',
          email: currentUser?.email || ''
        });
        toast.success(`Request #${ticketId} archived`, 'Archived');
      } catch {
        toast.error('Failed to archive request', 'Error');
      }
    }
  };

  const toggleGroup = (panelPrefix: string, key: string) => {
    const fullKey = `${panelPrefix}:${key}`;
    setExpandedGroups((prev) => ({ ...prev, [fullKey]: !prev[fullKey] }));
  };

  const toggleAllInPanel = (panelPrefix: string, groups: TicketGroup[]) => {
    const allExpanded = groups.every((g) => expandedGroups[`${panelPrefix}:${g.key}`]);
    setExpandedGroups((prev) => {
      const next = { ...prev };
      for (const g of groups) {
        next[`${panelPrefix}:${g.key}`] = !allExpanded;
      }
      return next;
    });
  };

  const waitingOthersLabel =
    currentUser?.role === 'captain'
      ? 'With Owner / Tech Dept'
      : currentUser?.role === 'owner'
      ? 'With Captain / Tech Dept'
      : 'With Captain / Owner';

  const renderPanelContent = (panelPrefix: string, list: Ticket[], groups: TicketGroup[], emptyText: string) => {
    if (list.length === 0) {
      return (
        <div style={{ padding: '1.5rem 0.75rem', textAlign: 'center', color: '#94a3b8', fontSize: '0.8rem' }}>
          <Inbox size={20} color="#cbd5e1" style={{ marginBottom: '0.25rem' }} />
          <div>{emptyText}</div>
        </div>
      );
    }

    if (groupBy === 'none') {
      return list.map((t) => (
        <UserTicketCard key={t.id} ticket={t} onSelect={onSelectTicket} onDelete={handleDelete} />
      ));
    }

    return groups.map((g) => {
      const isExpanded = Boolean(expandedGroups[`${panelPrefix}:${g.key}`]);
      const isOverWeek = g.maxHours >= 168;
      const isOverTwoDays = g.maxHours >= 48;

      return (
        <div
          key={g.key}
          style={{
            backgroundColor: '#ffffff',
            border: '1px solid #e2e8f0',
            borderLeft: isOverWeek ? '3px solid #ef4444' : isOverTwoDays ? '3px solid #f59e0b' : '1px solid #e2e8f0',
            borderRadius: '8px',
            overflow: 'hidden'
          }}
        >
          <button
            type="button"
            onClick={() => toggleGroup(panelPrefix, g.key)}
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '0.55rem 0.75rem',
              backgroundColor: 'transparent',
              border: 'none',
              cursor: 'pointer',
              textAlign: 'left'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.82rem', fontWeight: 700, color: '#0f172a' }}>
              {isExpanded ? <ChevronDown size={15} color="#64748b" /> : <ChevronRight size={15} color="#64748b" />}
              <span>{g.title}</span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              {groupBy === 'waiting_time' && (
                <span style={{
                  fontSize: '0.68rem',
                  fontWeight: 700,
                  padding: '1px 6px',
                  borderRadius: '9999px',
                  backgroundColor: isOverWeek ? '#fef2f2' : isOverTwoDays ? '#fffbeb' : '#f1f5f9',
                  color: isOverWeek ? '#dc2626' : isOverTwoDays ? '#b45309' : '#64748b'
                }}>
                  {formatMaxWait(g.maxHours)}
                </span>
              )}
              <span style={{
                fontSize: '0.72rem',
                fontWeight: 700,
                padding: '1px 7px',
                borderRadius: '9999px',
                backgroundColor: '#f1f5f9',
                color: '#334155'
              }}>
                {g.tickets.length}
              </span>
            </div>
          </button>

          {isExpanded && (
            <div style={{
              padding: '0 0.65rem 0.65rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.5rem',
              borderTop: '1px solid #f1f5f9',
              paddingTop: '0.55rem'
            }}>
              {g.tickets.map((t) => (
                <UserTicketCard key={t.id} ticket={t} onSelect={onSelectTicket} onDelete={handleDelete} />
              ))}
            </div>
          )}
        </div>
      );
    });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {/* Toolbar: Group By + Category + Vessel + Closed */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '0.6rem',
        backgroundColor: '#f8fafc',
        padding: '0.55rem 0.75rem',
        borderRadius: '8px',
        border: '1px solid #e2e8f0'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
          {/* Group by */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b' }}>Group by:</span>
            <div style={{ display: 'flex', backgroundColor: '#ffffff', padding: '0.18rem', borderRadius: '7px', border: '1px solid #e2e8f0', gap: '2px' }}>
              {[
                { id: 'vessel' as GroupCriteria, title: 'Group by Vessel', icon: <Ship size={14} /> },
                { id: 'category' as GroupCriteria, title: 'Group by Category', icon: <LayoutGrid size={14} /> },
                { id: 'status' as GroupCriteria, title: 'Group by Status', icon: <Tag size={14} /> },
                { id: 'waiting_time' as GroupCriteria, title: 'Group by Waiting Time', icon: <Hourglass size={14} /> },
                { id: 'none' as GroupCriteria, title: 'Flat List (No Grouping)', icon: <List size={14} /> }
              ].map((opt) => {
                const active = groupBy === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    title={opt.title}
                    aria-label={opt.title}
                    onClick={() => setGroupBy(opt.id)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      padding: '0.28rem 0.45rem',
                      borderRadius: '5px',
                      border: 'none',
                      cursor: 'pointer',
                      backgroundColor: active ? '#e0f2fe' : 'transparent',
                      color: active ? '#0284c7' : '#64748b'
                    }}
                  >
                    {opt.icon}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Category icon filter */}
          <div style={{ display: 'flex', backgroundColor: '#ffffff', padding: '0.18rem', borderRadius: '7px', border: '1px solid #e2e8f0', gap: '2px' }}>
            {[
              { id: 'all', title: 'All Categories', icon: <Layers size={14} /> },
              { id: 'maintenance' as TicketCategory, title: 'Maintenance / Repair', icon: <Wrench size={14} /> },
              { id: 'spare_parts' as TicketCategory, title: 'Spare Parts', icon: <Package size={14} /> },
              { id: 'provisions' as TicketCategory, title: 'Provisions', icon: <Utensils size={14} /> }
            ].map((cat) => {
              const active = categoryFilter === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  title={cat.title}
                  aria-label={cat.title}
                  onClick={() => setCategoryFilter(cat.id)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '0.28rem 0.45rem',
                    borderRadius: '5px',
                    border: 'none',
                    cursor: 'pointer',
                    backgroundColor: active ? '#0f172a' : 'transparent',
                    color: active ? '#ffffff' : '#64748b'
                  }}
                >
                  {cat.icon}
                </button>
              );
            })}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          {isFleetManager && vessels.length > 0 && (
            <select
              aria-label="Filter by Vessel"
              value={vesselFilter}
              onChange={(e) => setVesselFilter(e.target.value)}
              style={{
                padding: '0.3rem 0.55rem',
                borderRadius: '6px',
                border: '1px solid #cbd5e1',
                backgroundColor: '#ffffff',
                fontSize: '0.76rem',
                fontWeight: 600
              }}
            >
              <option value="all">All Vessels ({tickets.length})</option>
              {vessels.map((v) => (
                <option key={v} value={v}>{v}</option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={() => setShowClosed((prev) => !prev)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.3rem',
              padding: '0.3rem 0.6rem',
              borderRadius: '6px',
              border: '1px solid #cbd5e1',
              backgroundColor: showClosed ? '#0f172a' : '#ffffff',
              color: showClosed ? '#ffffff' : '#475569',
              fontSize: '0.74rem',
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            {showClosed ? <EyeOff size={13} /> : <Eye size={13} />}
            Closed ({closedTickets.length})
          </button>
        </div>
      </div>

      {/* 2-Panel Split: Your Turn vs Waiting on Others */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
        gap: '1rem',
        alignItems: 'start'
      }}>
        {/* Panel 1: Your Turn */}
        <div style={{
          backgroundColor: '#f8fafc',
          border: '1px solid #e2e8f0',
          borderRadius: '10px',
          padding: '0.85rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.55rem'
        }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingBottom: '0.5rem',
            borderBottom: '2px solid #0284c7'
          }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.82rem', fontWeight: 800, color: '#0f172a' }}>
              <AlertCircle size={15} color="#0284c7" />
              Action Required (Your Turn)
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              {groupBy !== 'none' && myTurnGroups.length > 0 && (
                <button
                  type="button"
                  onClick={() => toggleAllInPanel('my', myTurnGroups)}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#0284c7',
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  {myTurnGroups.every((g) => expandedGroups[`my:${g.key}`]) ? 'Collapse all' : 'Expand all'}
                </button>
              )}
              <span style={{
                fontSize: '0.72rem',
                fontWeight: 700,
                padding: '0.1rem 0.45rem',
                borderRadius: '9999px',
                backgroundColor: '#ffffff',
                color: '#0369a1',
                border: '1px solid #bae6fd'
              }}>
                {myTurnTickets.length}
              </span>
            </div>
          </div>

          {renderPanelContent('my', myTurnTickets, myTurnGroups, 'No requests waiting on you right now.')}
        </div>

        {/* Panel 2: Waiting on Others */}
        <div style={{
          backgroundColor: '#f8fafc',
          border: '1px solid #e2e8f0',
          borderRadius: '10px',
          padding: '0.85rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.55rem'
        }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingBottom: '0.5rem',
            borderBottom: '2px solid #94a3b8'
          }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.82rem', fontWeight: 800, color: '#334155' }}>
              <Hourglass size={15} color="#64748b" />
              {waitingOthersLabel}
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              {groupBy !== 'none' && waitingOthersGroups.length > 0 && (
                <button
                  type="button"
                  onClick={() => toggleAllInPanel('other', waitingOthersGroups)}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#475569',
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  {waitingOthersGroups.every((g) => expandedGroups[`other:${g.key}`]) ? 'Collapse all' : 'Expand all'}
                </button>
              )}
              <span style={{
                fontSize: '0.72rem',
                fontWeight: 700,
                padding: '0.1rem 0.45rem',
                borderRadius: '9999px',
                backgroundColor: '#ffffff',
                color: '#475569',
                border: '1px solid #e2e8f0'
              }}>
                {waitingOthersTickets.length}
              </span>
            </div>
          </div>

          {renderPanelContent('other', waitingOthersTickets, waitingOthersGroups, 'No requests currently with other parties.')}
        </div>
      </div>

      {/* Closed / Rejected Section */}
      {showClosed && closedTickets.length > 0 && (
        <div style={{
          backgroundColor: '#f8fafc',
          border: '1px solid #e2e8f0',
          borderRadius: '10px',
          padding: '0.85rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.6rem'
        }}>
          <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#64748b', paddingBottom: '0.35rem', borderBottom: '1px solid #e2e8f0' }}>
            Closed & Rejected ({closedTickets.length})
          </div>
          {closedTickets.map((t) => (
            <UserTicketCard key={t.id} ticket={t} onSelect={onSelectTicket} onDelete={handleDelete} />
          ))}
        </div>
      )}
    </div>
  );
};
