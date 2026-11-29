import React from 'react';
import { Ship, Search, X, Eye, EyeOff, Layers, Wrench, Package, Utensils } from 'lucide-react';
import { TicketCategory } from '../../types/ticket';
import { Role } from '../../types/user';

export type TurnFilter = 'all' | 'my_turn' | 'captain' | 'owner' | 'tech';

interface KanbanFiltersBarProps {
  vessels: string[];
  vesselFilter: string;
  setVesselFilter: (v: string) => void;
  categoryFilter: string;
  setCategoryFilter: (v: string) => void;
  searchTerm: string;
  setSearchTerm: (v: string) => void;
  turnFilter: TurnFilter;
  setTurnFilter: (v: TurnFilter) => void;
  currentRole?: Role;
  myTurnCount: number;
  captainCount: number;
  ownerCount: number;
  techCount: number;
  totalFilteredCount: number;
  showClosed: boolean;
  setShowClosed: React.Dispatch<React.SetStateAction<boolean>>;
  closedCount: number;
}

export const KanbanFiltersBar: React.FC<KanbanFiltersBarProps> = ({
  vessels,
  vesselFilter,
  setVesselFilter,
  categoryFilter,
  setCategoryFilter,
  searchTerm,
  setSearchTerm,
  turnFilter,
  setTurnFilter,
  myTurnCount,
  captainCount,
  ownerCount,
  techCount,
  totalFilteredCount,
  showClosed,
  setShowClosed,
  closedCount
}) => {
  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      flexWrap: 'wrap',
      gap: '0.75rem',
      backgroundColor: '#ffffff',
      padding: '0.7rem 1rem',
      borderRadius: '10px',
      border: '1px solid var(--border)'
    }}>
      {/* Left: Vessel + Category + Search */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.82rem', fontWeight: 700, color: '#475569' }}>
          <Ship size={15} color="#0284c7" />
          <select
            aria-label="Filter by Vessel"
            value={vesselFilter}
            onChange={(e) => setVesselFilter(e.target.value)}
            style={{
              padding: '0.35rem 0.6rem',
              borderRadius: '6px',
              border: vesselFilter !== 'all' ? '1.5px solid #0284c7' : '1px solid #cbd5e1',
              backgroundColor: vesselFilter !== 'all' ? '#f0f9ff' : '#ffffff',
              color: vesselFilter !== 'all' ? '#0369a1' : '#334155',
              fontSize: '0.8rem',
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            <option value="all">All Vessels ({vessels.length})</option>
            {vessels.map((v) => (
              <option key={v} value={v}>{v}</option>
            ))}
          </select>
        </div>

        <div style={{ display: 'flex', backgroundColor: '#f1f5f9', padding: '0.2rem', borderRadius: '8px', gap: '2px' }}>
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
                  padding: '0.32rem 0.5rem',
                  borderRadius: '6px',
                  border: 'none',
                  cursor: 'pointer',
                  backgroundColor: active ? '#0f172a' : 'transparent',
                  color: active ? '#ffffff' : '#475569'
                }}
              >
                {cat.icon}
              </button>
            );
          })}
        </div>

        {/* Search */}
        <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
          <Search size={14} color="#94a3b8" style={{ position: 'absolute', left: '0.6rem', pointerEvents: 'none' }} />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search #id, vessel, title..."
            style={{
              padding: '0.35rem 1.8rem 0.35rem 1.9rem',
              borderRadius: '6px',
              border: '1px solid #cbd5e1',
              fontSize: '0.8rem',
              width: '190px'
            }}
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              style={{
                position: 'absolute',
                right: '0.4rem',
                background: 'none',
                border: 'none',
                color: '#94a3b8',
                cursor: 'pointer',
                display: 'flex'
              }}
            >
              <X size={13} />
            </button>
          )}
        </div>
      </div>

      {/* Right: 3-Way Turn Filter Pills + Closed Toggle */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', backgroundColor: '#f1f5f9', padding: '0.2rem', borderRadius: '8px', gap: '2px', flexWrap: 'wrap' }}>
          {[
            { id: 'all' as TurnFilter, label: `All (${totalFilteredCount})` },
            { id: 'my_turn' as TurnFilter, label: `My Turn (${myTurnCount})`, highlight: '#0284c7' },
            { id: 'owner' as TurnFilter, label: `Owner (${ownerCount})` },
            { id: 'tech' as TurnFilter, label: `Tech (${techCount})` },
            { id: 'captain' as TurnFilter, label: `Captain (${captainCount})` }
          ].map((btn) => {
            const active = turnFilter === btn.id;
            return (
              <button
                key={btn.id}
                type="button"
                onClick={() => setTurnFilter(btn.id)}
                style={{
                  padding: '0.28rem 0.55rem',
                  borderRadius: '6px',
                  border: 'none',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  backgroundColor: active ? (btn.highlight || '#0f172a') : 'transparent',
                  color: active ? '#ffffff' : '#475569'
                }}
              >
                {btn.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setShowClosed((prev) => !prev)}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.3rem',
            padding: '0.32rem 0.6rem',
            borderRadius: '6px',
            border: '1px solid #cbd5e1',
            backgroundColor: showClosed ? '#0f172a' : '#f8fafc',
            color: showClosed ? '#ffffff' : '#475569',
            fontSize: '0.75rem',
            fontWeight: 700,
            cursor: 'pointer'
          }}
        >
          {showClosed ? <EyeOff size={13} /> : <Eye size={13} />}
          Closed / Rejected ({closedCount})
        </button>
      </div>
    </div>
  );
};
