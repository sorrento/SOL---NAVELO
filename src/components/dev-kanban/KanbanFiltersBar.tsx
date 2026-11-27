import React from 'react';
import { BellOff, Building2, Eye, EyeOff, Filter, PackageCheck, Rocket, Search, X } from 'lucide-react';
import { Ticket } from '../../types/ticket';
import { normalizeCompanyName } from '../../utils/companyUtils';
import { renderStatusIcon } from '../common/statusIcons';

interface KanbanFiltersBarProps {
  tickets: Ticket[];
  companies: string[];
  availableSubSections: string[];
  topWaitingCompanies: Array<{ name: string; count: number }>;
  companyFilter: string;
  setCompanyFilter: (v: string) => void;
  subSectionFilter: string;
  setSubSectionFilter: (v: string) => void;
  searchTerm: string;
  setSearchTerm: (v: string) => void;
  isSearchFocused: boolean;
  setIsSearchFocused: (v: boolean) => void;
  activityFilter: 'all' | 'waiting_dev' | 'waiting_user';
  setActivityFilter: (v: 'all' | 'waiting_dev' | 'waiting_user') => void;
  totalFilteredCount: number;
  waitingDevCount: number;
  waitingUserCount: number;
  deployTicketsCount: number;
  backlogTicketsCount: number;
  resolvedTicketsCount: number;
  closedTicketsCount: number;
  collapseDeploy: boolean;
  setCollapseDeploy: React.Dispatch<React.SetStateAction<boolean>>;
  showBacklog: boolean;
  setShowBacklog: React.Dispatch<React.SetStateAction<boolean>>;
  collapseResolved: boolean;
  setCollapseResolved: React.Dispatch<React.SetStateAction<boolean>>;
  showClosed: boolean;
  setShowClosed: React.Dispatch<React.SetStateAction<boolean>>;
  isDev: boolean;
  silentDragNotify: boolean;
  onToggleSilentDrag: () => void;
  onOpenBatchDeploy: () => void;
}

export const KanbanFiltersBar: React.FC<KanbanFiltersBarProps> = ({
  tickets,
  companies,
  availableSubSections,
  topWaitingCompanies,
  companyFilter,
  setCompanyFilter,
  subSectionFilter,
  setSubSectionFilter,
  searchTerm,
  setSearchTerm,
  isSearchFocused,
  setIsSearchFocused,
  activityFilter,
  setActivityFilter,
  totalFilteredCount,
  waitingDevCount,
  waitingUserCount,
  deployTicketsCount,
  backlogTicketsCount,
  resolvedTicketsCount,
  closedTicketsCount,
  collapseDeploy,
  setCollapseDeploy,
  showBacklog,
  setShowBacklog,
  collapseResolved,
  setCollapseResolved,
  showClosed,
  setShowClosed,
  isDev,
  silentDragNotify,
  onToggleSilentDrag,
  onOpenBatchDeploy
}) => {
  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      flexWrap: 'wrap',
      gap: '0.75rem',
      backgroundColor: '#ffffff',
      padding: '0.65rem 1rem',
      borderRadius: '10px',
      border: '1px solid var(--border)'
    }}>
      {/* Left: Company Filter Selector */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-muted)' }}>
          <Building2 size={16} color="#0f766e" />
          <span>Empresa:</span>
        </div>
        <select
          value={companyFilter}
          onChange={(e) => {
            setCompanyFilter(e.target.value);
            setSubSectionFilter('all');
          }}
          style={{
            padding: '0.35rem 0.65rem',
            borderRadius: '6px',
            border: companyFilter !== 'all' ? '1.5px solid #0f766e' : '1px solid #cbd5e1',
            backgroundColor: companyFilter !== 'all' ? '#f0fdfa' : '#ffffff',
            color: companyFilter !== 'all' ? '#0f766e' : '#334155',
            fontSize: '0.8rem',
            fontWeight: 700,
            cursor: 'pointer',
            outline: 'none',
            minWidth: '160px'
          }}
        >
          <option value="all">Todas ({tickets.length})</option>
          {companies.map((comp) => {
            const compCount = tickets.filter((t) => normalizeCompanyName(t.companyName) === normalizeCompanyName(comp)).length;
            return <option key={comp} value={comp}>{comp} ({compCount})</option>;
          })}
          {tickets.some((t) => !t.companyName || !t.companyName.trim()) && (
            <option value="__none__">
              Sin empresa asignada ({tickets.filter((t) => !t.companyName || !t.companyName.trim()).length})
            </option>
          )}
        </select>

        {companyFilter !== 'all' && availableSubSections.length > 0 && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <select
              value={subSectionFilter}
              onChange={(e) => setSubSectionFilter(e.target.value)}
              style={{
                padding: '0.35rem 0.65rem',
                borderRadius: '6px',
                border: subSectionFilter !== 'all' ? '1.5px solid #0d9488' : '1px solid #cbd5e1',
                backgroundColor: subSectionFilter !== 'all' ? '#ccfbf1' : '#ffffff',
                color: subSectionFilter !== 'all' ? '#0f766e' : '#334155',
                fontSize: '0.8rem',
                fontWeight: 700,
                cursor: 'pointer',
                outline: 'none'
              }}
            >
              <option value="all">subs</option>
              {availableSubSections.map((sub) => {
                const subCount = tickets.filter((t) => {
                  if (companyFilter !== 'all') {
                    if (companyFilter === '__none__') {
                      if (t.companyName && t.companyName.trim()) return false;
                    } else if (normalizeCompanyName(t.companyName) !== normalizeCompanyName(companyFilter)) {
                      return false;
                    }
                  }
                  return normalizeCompanyName(t.subSection) === normalizeCompanyName(sub);
                }).length;
                return <option key={sub} value={sub}>{sub} ({subCount})</option>;
              })}
            </select>
          </div>
        )}

        {(companyFilter !== 'all' || subSectionFilter !== 'all') && (
          <button
            type="button"
            onClick={() => {
              setCompanyFilter('all');
              setSubSectionFilter('all');
            }}
            style={{ background: 'none', border: 'none', color: '#64748b', fontSize: '0.75rem', textDecoration: 'underline', cursor: 'pointer', padding: '0 4px' }}
          >
            Limpiar filtros
          </button>
        )}

        {topWaitingCompanies.length > 0 && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap', marginLeft: '0.25rem' }}>
            {topWaitingCompanies.map(({ name, count }) => {
              const isSelected = normalizeCompanyName(companyFilter) === normalizeCompanyName(name) && activityFilter === 'waiting_dev';
              return (
                <button
                  key={name}
                  type="button"
                  title={`Filtrar ${name} con respuesta pendiente (${count})`}
                  onClick={() => {
                    if (isSelected) {
                      setCompanyFilter('all');
                      setActivityFilter('all');
                    } else {
                      setCompanyFilter(name);
                      setActivityFilter('waiting_dev');
                    }
                  }}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '0.25rem 0.6rem',
                    borderRadius: '16px',
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    border: isSelected ? '1px solid #0f766e' : '1px solid #cbd5e1',
                    backgroundColor: isSelected ? '#0f766e' : '#f8fafc',
                    color: isSelected ? '#ffffff' : '#334155',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <span>{name}</span>
                  <span style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    minWidth: '16px',
                    height: '16px',
                    padding: '0 4px',
                    borderRadius: '10px',
                    fontSize: '0.7rem',
                    fontWeight: 700,
                    backgroundColor: isSelected ? 'rgba(255,255,255,0.25)' : '#fef3c7',
                    color: isSelected ? '#ffffff' : '#b45309'
                  }}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Search */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        position: 'relative',
        width: (isSearchFocused || searchTerm.trim()) ? '260px' : '145px',
        transition: 'width 0.25s cubic-bezier(0.4, 0, 0.2, 1)'
      }}>
        <Search size={14} color={isSearchFocused ? '#0284c7' : '#94a3b8'} style={{ position: 'absolute', left: '10px', pointerEvents: 'none', transition: 'color 0.2s ease' }} />
        <input
          type="text"
          placeholder={isSearchFocused || searchTerm.trim() ? 'Buscar #ID, título, autor...' : 'Buscar ticket...'}
          value={searchTerm}
          onFocus={() => setIsSearchFocused(true)}
          onBlur={() => setIsSearchFocused(false)}
          onChange={(e) => setSearchTerm(e.target.value)}
          style={{
            padding: '0.35rem 1.75rem 0.35rem 2rem',
            fontSize: '0.8rem',
            borderRadius: '6px',
            border: isSearchFocused ? '1px solid #0284c7' : searchTerm.trim() ? '1px solid #38bdf8' : '1px solid #cbd5e1',
            backgroundColor: isSearchFocused ? '#ffffff' : searchTerm.trim() ? '#f0f9ff' : '#f8fafc',
            boxShadow: isSearchFocused ? '0 0 0 3px rgba(2, 132, 199, 0.15)' : 'none',
            color: '#334155',
            outline: 'none',
            width: '100%',
            transition: 'all 0.2s ease'
          }}
        />
        {searchTerm.trim() && (
          <button
            type="button"
            onClick={() => setSearchTerm('')}
            title="Limpiar búsqueda"
            style={{ position: 'absolute', right: '6px', background: 'none', border: 'none', cursor: 'pointer', padding: '2px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b' }}
          >
            <X size={13} />
          </button>
        )}
      </div>

      {/* Right: Activity & Column Toggles */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-muted)' }}>
          <Filter size={15} />
          <span>Atención:</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => setActivityFilter('all')}
            title={`Mostrar todos los tickets (${totalFilteredCount})`}
            style={{
              padding: '0.35rem 0.65rem',
              borderRadius: '6px',
              border: activityFilter === 'all' ? '1px solid #0284c7' : '1px solid #e2e8f0',
              backgroundColor: activityFilter === 'all' ? '#e0f2fe' : '#ffffff',
              color: activityFilter === 'all' ? '#0369a1' : '#475569',
              fontSize: '0.8rem',
              fontWeight: 700,
              cursor: 'pointer',
              transition: 'all 0.15s ease'
            }}
          >
            All ({totalFilteredCount})
          </button>

          <button
            type="button"
            onClick={() => setActivityFilter('waiting_dev')}
            title="Tickets esperando acción del desarrollador (último actor: usuario)"
            style={{
              padding: '0.35rem 0.65rem',
              borderRadius: '6px',
              border: activityFilter === 'waiting_dev' ? '1px solid #f59e0b' : '1px solid #e2e8f0',
              backgroundColor: activityFilter === 'waiting_dev' ? '#fef3c7' : '#ffffff',
              color: activityFilter === 'waiting_dev' ? '#b45309' : '#475569',
              fontSize: '0.8rem',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              transition: 'all 0.15s ease'
            }}
          >
            <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#f59e0b', display: 'inline-block' }} />
            Waiting dev
            <span style={{ backgroundColor: activityFilter === 'waiting_dev' ? '#fde68a' : '#f1f5f9', color: '#92400e', padding: '1px 6px', borderRadius: '10px', fontSize: '0.75rem' }}>
              {waitingDevCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActivityFilter('waiting_user')}
            title="Tickets esperando validación o respuesta del usuario"
            style={{
              padding: '0.35rem 0.65rem',
              borderRadius: '6px',
              border: activityFilter === 'waiting_user' ? '1px solid #6366f1' : '1px solid #e2e8f0',
              backgroundColor: activityFilter === 'waiting_user' ? '#eef2ff' : '#ffffff',
              color: activityFilter === 'waiting_user' ? '#4338ca' : '#475569',
              fontSize: '0.8rem',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              transition: 'all 0.15s ease'
            }}
          >
            <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#6366f1', display: 'inline-block' }} />
            Waiting user
            <span style={{ backgroundColor: activityFilter === 'waiting_user' ? '#e0e7ff' : '#f1f5f9', color: '#3730a3', padding: '1px 6px', borderRadius: '10px', fontSize: '0.75rem' }}>
              {waitingUserCount}
            </span>
          </button>
        </div>

        <div style={{ width: '1px', height: '22px', backgroundColor: '#e2e8f0', margin: '0 2px' }} />

        <button
          type="button"
          onClick={() => setCollapseDeploy((prev) => !prev)}
          title={collapseDeploy ? `Expandir columna Ready to Deploy (${deployTicketsCount})` : `Colapsar columna Ready to Deploy (${deployTicketsCount})`}
          style={{
            padding: '0.35rem 0.55rem',
            borderRadius: '6px',
            border: !collapseDeploy ? '1px solid #7c3aed' : '1px dashed #cbd5e1',
            backgroundColor: !collapseDeploy ? '#f5f3ff' : '#ffffff',
            color: !collapseDeploy ? '#6d28d9' : '#64748b',
            fontSize: '0.8rem',
            fontWeight: 700,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '5px',
            transition: 'all 0.15s ease'
          }}
        >
          <PackageCheck size={16} color={!collapseDeploy ? '#7c3aed' : '#64748b'} />
          <span style={{
            backgroundColor: !collapseDeploy ? '#ede9fe' : (deployTicketsCount > 0 ? '#f3e8ff' : '#f1f5f9'),
            color: deployTicketsCount > 0 ? '#7c3aed' : '#64748b',
            padding: '1px 6px',
            borderRadius: '10px',
            fontSize: '0.72rem',
            fontWeight: deployTicketsCount > 0 ? 800 : 600
          }}>
            {deployTicketsCount}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setShowBacklog((prev) => !prev)}
          title={showBacklog ? `Ocultar columna Backlog (${backlogTicketsCount})` : `Ver columna Backlog (${backlogTicketsCount})`}
          style={{
            padding: '0.35rem 0.55rem',
            borderRadius: '6px',
            border: showBacklog ? '1.5px solid #64748b' : '1px dashed #cbd5e1',
            backgroundColor: showBacklog ? '#f1f5f9' : '#ffffff',
            color: showBacklog ? '#1e293b' : '#64748b',
            fontSize: '0.8rem',
            fontWeight: 700,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '5px',
            transition: 'all 0.15s ease'
          }}
        >
          {renderStatusIcon('backlog', 15)}
          <span style={{
            backgroundColor: showBacklog ? '#cbd5e1' : (backlogTicketsCount > 0 ? '#f1f5f9' : '#f8fafc'),
            color: backlogTicketsCount > 0 ? '#1e293b' : '#64748b',
            padding: '1px 6px',
            borderRadius: '10px',
            fontSize: '0.72rem',
            fontWeight: backlogTicketsCount > 0 ? 800 : 600
          }}>
            {backlogTicketsCount}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setCollapseResolved((prev) => !prev)}
          title={collapseResolved ? `Expandir columna Resolved (${resolvedTicketsCount})` : `Colapsar columna Resolved (${resolvedTicketsCount})`}
          style={{
            padding: '0.35rem 0.55rem',
            borderRadius: '6px',
            border: !collapseResolved ? '1px solid #059669' : '1px dashed #cbd5e1',
            backgroundColor: !collapseResolved ? '#ecfdf5' : '#ffffff',
            color: !collapseResolved ? '#047857' : '#64748b',
            fontSize: '0.8rem',
            fontWeight: 700,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '5px',
            transition: 'all 0.15s ease'
          }}
        >
          {renderStatusIcon('resuelto', 15)}
          <span style={{
            backgroundColor: !collapseResolved ? '#d1fae5' : (resolvedTicketsCount > 0 ? '#ecfdf5' : '#f1f5f9'),
            color: resolvedTicketsCount > 0 ? '#059669' : '#64748b',
            padding: '1px 6px',
            borderRadius: '10px',
            fontSize: '0.72rem',
            fontWeight: resolvedTicketsCount > 0 ? 800 : 600
          }}>
            {resolvedTicketsCount}
          </span>
        </button>

        {deployTicketsCount > 0 && isDev && (
          <button
            type="button"
            onClick={onOpenBatchDeploy}
            title={`Desplegar Solución (${deployTicketsCount} tickets pendientes) a producción`}
            style={{
              padding: '0.35rem 0.6rem',
              borderRadius: '6px',
              border: 'none',
              background: 'linear-gradient(135deg, #7c3aed 0%, #6d28d9 100%)',
              color: '#ffffff',
              fontSize: '0.8rem',
              fontWeight: 800,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '5px',
              boxShadow: '0 2px 6px rgba(124, 58, 237, 0.35)',
              transition: 'all 0.15s ease'
            }}
          >
            <Rocket size={15} />
            <span style={{ backgroundColor: 'rgba(255, 255, 255, 0.25)', color: '#ffffff', padding: '1px 6px', borderRadius: '10px', fontSize: '0.72rem', fontWeight: 800 }}>
              {deployTicketsCount}
            </span>
          </button>
        )}

        <button
          type="button"
          onClick={() => setShowClosed((prev) => !prev)}
          title={showClosed ? `Ocultar columna Cerrados (${closedTicketsCount})` : `Ver columna Cerrados (${closedTicketsCount})`}
          style={{
            padding: '0.35rem 0.55rem',
            borderRadius: '6px',
            border: showClosed ? '1px solid #64748b' : '1px dashed #cbd5e1',
            backgroundColor: showClosed ? '#f8fafc' : '#ffffff',
            color: showClosed ? '#334155' : '#64748b',
            fontSize: '0.8rem',
            fontWeight: 700,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '5px',
            transition: 'all 0.15s ease'
          }}
        >
          {showClosed ? <EyeOff size={16} color="#64748b" /> : <Eye size={16} color="#64748b" />}
          <span style={{ backgroundColor: showClosed ? '#e2e8f0' : '#f1f5f9', color: '#475569', padding: '1px 6px', borderRadius: '10px', fontSize: '0.72rem' }}>
            {closedTicketsCount}
          </span>
        </button>

        {isDev && (
          <button
            type="button"
            onClick={onToggleSilentDrag}
            title={silentDragNotify ? 'Modo Silencioso ACTIVO: No se envían emails al arrastrar tickets (clic para desactivar)' : 'Modo Silencioso INACTIVO: Clic para no enviar emails al arrastrar tickets'}
            style={{
              padding: '0.35rem 0.55rem',
              borderRadius: '6px',
              border: silentDragNotify ? '1px solid #f59e0b' : '1px dashed #cbd5e1',
              backgroundColor: silentDragNotify ? '#fffbeb' : '#ffffff',
              color: silentDragNotify ? '#b45309' : '#64748b',
              fontSize: '0.8rem',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'all 0.15s ease'
            }}
          >
            <BellOff size={16} color={silentDragNotify ? '#d97706' : '#94a3b8'} />
          </button>
        )}
      </div>
    </div>
  );
};
