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
  const [searchExpanded, setSearchExpanded] = React.useState(false);
  const searchInputRef = React.useRef<HTMLInputElement | null>(null);
  const isSearchVisible = searchExpanded || Boolean(searchTerm);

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

        {/* Animated Collapsible Search */}
        <div
          onClick={() => {
            if (!isSearchVisible) {
              setSearchExpanded(true);
              setTimeout(() => searchInputRef.current?.focus(), 20);
            }
          }}
          style={{
            position: 'relative',
            display: 'flex',
            alignItems: 'center',
            width: isSearchVisible ? '235px' : '30px',
            height: '30px',
            borderRadius: '6px',
            border: isSearchVisible ? '1px solid #cbd5e1' : '1px solid transparent',
            backgroundColor: isSearchVisible ? '#ffffff' : 'transparent',
            overflow: 'hidden',
            transition: 'width 0.22s cubic-bezier(0.4, 0, 0.2, 1), border-color 0.2s ease, background-color 0.2s ease',
            cursor: isSearchVisible ? 'text' : 'pointer'
          }}
          title={!isSearchVisible ? 'Search requests' : undefined}
        >
          <Search
            size={14}
            color="#64748b"
            style={{ position: 'absolute', left: '8px', pointerEvents: 'none', flexShrink: 0 }}
          />
          <input
            ref={searchInputRef}
            className="navelo-kanban-search-input"
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            onBlur={() => {
              if (!searchTerm.trim()) setSearchExpanded(false);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setSearchTerm('');
                setSearchExpanded(false);
                searchInputRef.current?.blur();
              }
            }}
            placeholder="Search #id, vessel, title..."
            tabIndex={isSearchVisible ? 0 : -1}
            style={{
              width: '100%',
              padding: '0.3rem 1.7rem 0.3rem 1.85rem',
              border: 'none',
              backgroundColor: 'transparent',
              fontSize: '0.78rem',
              color: '#64748b',
              outline: 'none',
              opacity: isSearchVisible ? 1 : 0,
              pointerEvents: isSearchVisible ? 'auto' : 'none',
              transition: 'opacity 0.18s ease'
            }}
          />
          <style>{`.navelo-kanban-search-input::placeholder { color: #cbd5e1; opacity: 1; }`}</style>
          {isSearchVisible && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={(e) => {
                e.stopPropagation();
                setSearchTerm('');
                setSearchExpanded(false);
                searchInputRef.current?.blur();
              }}
              title="Close search"
              style={{
                position: 'absolute',
                right: '6px',
                background: 'none',
                border: 'none',
                color: '#94a3b8',
                cursor: 'pointer',
                display: 'flex',
                padding: 0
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
            { id: 'my_turn' as TurnFilter, label: `My Turn (${myTurnCount})`, accent: '#0369a1', accentBg: '#e0f2fe' },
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
                  padding: '0.26rem 0.55rem',
                  borderRadius: '6px',
                  border: active ? '1px solid #e2e8f0' : '1px solid transparent',
                  fontSize: '0.74rem',
                  fontWeight: active ? 600 : 500,
                  cursor: 'pointer',
                  backgroundColor: active ? (btn.accentBg || '#ffffff') : 'transparent',
                  color: active ? (btn.accent || '#334155') : '#64748b',
                  boxShadow: active ? '0 1px 2px rgba(0,0,0,0.04)' : 'none'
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
          title={showClosed ? `Hide Closed / Rejected (${closedCount})` : `Show Closed / Rejected (${closedCount})`}
          aria-label={showClosed ? `Hide Closed / Rejected (${closedCount})` : `Show Closed / Rejected (${closedCount})`}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '0.35rem 0.48rem',
            borderRadius: '6px',
            border: showClosed ? '1px solid #cbd5e1' : '1px solid #e2e8f0',
            backgroundColor: showClosed ? '#e2e8f0' : '#ffffff',
            color: showClosed ? '#334155' : '#64748b',
            cursor: 'pointer'
          }}
        >
          {showClosed ? <EyeOff size={15} /> : <Eye size={15} />}
        </button>
      </div>
    </div>
  );
};
