import React, { useEffect, useMemo, useState } from 'react';
import { Building2, Calendar, Clock, Euro, History, Layers, Plus, Square, Timer, User as UserIcon } from 'lucide-react';
import { Ticket } from '../../types/ticket';
import { TimeSession } from '../../types/timeSession';
import { DEFAULT_SYSTEM_SETTINGS, SystemSettings } from '../../types/systemConfig';
import { systemSettingsService } from '../../services/systemSettingsService';
import { ticketService } from '../../services/ticketService';
import { timeSessionService } from '../../services/timeSessionService';
import { normalizeCompanyName } from '../../utils/companyUtils';
import {
  buildDailyHeatmapMap,
  buildPunchCardMatrix,
  clipInterval,
  computeDailyNormalizationMap,
  distributeDisjointAcrossSeries,
  formatElapsedClock,
  formatMetricValue,
  getTicketInReviewIntervals,
  getTimeSessionIntervals,
  mergeOverlappingIntervals,
  ResolvedTimeInterval,
  splitIntervalIntoBuckets,
  TimeGranularity,
  toLocalDateKey,
  toLocalWeekKey
} from '../../utils/inReviewTimeUtils';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { TimeSessionModal } from './TimeSessionModal';
import {
  formatBucketLabel,
  PeriodPreset,
  PROJECT_COLORS,
  sumIntervalsNormalized,
  TimeTrackingEntry
} from './timeTrackingUtils';
import { TimeSeriesChart } from './TimeSeriesChart';
import { ProjectBreakdownTree } from './ProjectBreakdownTree';
import { ActivityPatternsGrid } from './ActivityPatternsGrid';

interface TimeTrackingDashboardProps {
  tickets: Ticket[];
  timeSessions?: TimeSession[];
  onSelectTicket?: (ticket: Ticket) => void;
}

export const TimeTrackingDashboard: React.FC<TimeTrackingDashboardProps> = ({
  tickets,
  timeSessions = [],
  onSelectTicket
}) => {
  const { currentUser } = useAuth();
  const { toast } = useToast();
  const [settings, setSettings] = useState<SystemSettings>(DEFAULT_SYSTEM_SETTINGS);
  const [unit, setUnit] = useState<'hours' | 'eur'>('hours');
  const [granularity, setGranularity] = useState<TimeGranularity>('month');
  const [periodPreset, setPeriodPreset] = useState<PeriodPreset>('90d');
  const [customStart, setCustomStart] = useState<string>('');
  const [customEnd, setCustomEnd] = useState<string>('');
  const [selectedProject, setSelectedProject] = useState<string>('ALL');
  const [selectedSubSection, setSelectedSubSection] = useState<string>('ALL');
  const [selectedDev, setSelectedDev] = useState<string>('ALL');
  const [expandedProjects, setExpandedProjects] = useState<Record<string, boolean>>({});
  const [expandedSubSections, setExpandedSubSections] = useState<Record<string, boolean>>({});
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [backfilling, setBackfilling] = useState(false);
  const [isSessionModalOpen, setIsSessionModalOpen] = useState(false);
  const [editingSession, setEditingSession] = useState<TimeSession | null>(null);

  useEffect(() => {
    const unsub = systemSettingsService.subscribeSettings(setSettings);
    return () => unsub();
  }, []);

  const hasActiveExternalTimers = useMemo(() => timeSessions.some((s) => !s.endedAt), [timeSessions]);

  useEffect(() => {
    const intervalMs = hasActiveExternalTimers ? 1000 : 60_000;
    const timer = setInterval(() => setNowMs(Date.now()), intervalMs);
    return () => clearInterval(timer);
  }, [hasActiveExternalTimers]);

  const hourlyRateEur = settings.hourlyRateEur ?? 50;
  const unconsolidatedCount = useMemo(() => tickets.filter((t) => !Array.isArray(t.inReviewSegments)).length, [tickets]);

  const projectOptions = useMemo(() => {
    const set = new Set<string>();
    tickets.forEach((t) => set.add(normalizeCompanyName(t.companyName) || 'Sin proyecto'));
    timeSessions.forEach((s) => set.add(normalizeCompanyName(s.projectName) || s.projectName.trim() || 'Sin proyecto'));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [tickets, timeSessions]);

  const subSectionOptions = useMemo(() => {
    const set = new Set<string>();
    tickets.forEach((t) => {
      const proj = normalizeCompanyName(t.companyName) || 'Sin proyecto';
      if (selectedProject !== 'ALL' && proj !== selectedProject) return;
      set.add(t.subSection?.trim() || 'Sin subsección');
    });
    timeSessions.forEach((s) => {
      const proj = normalizeCompanyName(s.projectName) || s.projectName.trim() || 'Sin proyecto';
      if (selectedProject !== 'ALL' && proj !== selectedProject) return;
      set.add(s.subSection?.trim() || 'Ticketing externo');
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [tickets, timeSessions, selectedProject]);

  const devOptions = useMemo(() => {
    const set = new Set<string>();
    tickets.forEach((t) => { if (t.assignedDevName?.trim()) set.add(t.assignedDevName.trim()); });
    timeSessions.forEach((s) => { if (s.devName?.trim()) set.add(s.devName.trim()); });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [tickets, timeSessions]);

  useEffect(() => {
    if (selectedSubSection !== 'ALL' && !subSectionOptions.includes(selectedSubSection)) {
      setSelectedSubSection('ALL');
    }
  }, [subSectionOptions, selectedSubSection]);

  const { rangeStartMs, rangeEndMs } = useMemo(() => {
    const end = nowMs;
    if (periodPreset === '30d') return { rangeStartMs: end - 30 * 24 * 60 * 60 * 1000, rangeEndMs: end };
    if (periodPreset === '90d') return { rangeStartMs: end - 90 * 24 * 60 * 60 * 1000, rangeEndMs: end };
    if (periodPreset === 'year') {
      const d = new Date(end);
      return { rangeStartMs: new Date(d.getFullYear(), 0, 1).getTime(), rangeEndMs: end };
    }
    if (periodPreset === 'custom') {
      const s = customStart ? new Date(`${customStart}T00:00:00`).getTime() : 0;
      const e = customEnd ? new Date(`${customEnd}T23:59:59`).getTime() : end;
      return { rangeStartMs: Number.isFinite(s) ? s : 0, rangeEndMs: Number.isFinite(e) ? e : end };
    }
    return { rangeStartMs: 0, rangeEndMs: end };
  }, [periodPreset, customStart, customEnd, nowMs]);

  const ticketEntries = useMemo(() => {
    const entries: TimeTrackingEntry[] = [];
    const clipAll = (rawIntervals: ResolvedTimeInterval[]) => {
      const clipped: ResolvedTimeInterval[] = [];
      let totalMs = 0;
      for (const iv of rawIntervals) {
        const c = clipInterval(iv, rangeStartMs, rangeEndMs);
        if (c) {
          clipped.push(c);
          totalMs += c.endMs - c.startMs;
        }
      }
      return { clipped, totalMs };
    };

    for (const ticket of tickets) {
      const project = normalizeCompanyName(ticket.companyName) || 'Sin proyecto';
      const subSection = ticket.subSection?.trim() || 'Sin subsección';
      const devName = ticket.assignedDevName?.trim() || '';
      if (selectedProject !== 'ALL' && project !== selectedProject) continue;
      if (selectedSubSection !== 'ALL' && subSection !== selectedSubSection) continue;
      if (selectedDev !== 'ALL' && devName !== selectedDev) continue;

      const { clipped, totalMs } = clipAll(getTicketInReviewIntervals(ticket, nowMs));
      if (totalMs > 0 || (ticket.status === 'en_revision' && periodPreset !== 'custom')) {
        entries.push({ kind: 'ticket', id: ticket.id, ticket, project, subSection, intervals: clipped, totalMs });
      }
    }

    for (const session of timeSessions) {
      const project = normalizeCompanyName(session.projectName) || session.projectName.trim() || 'Sin proyecto';
      const subSection = session.subSection?.trim() || 'Ticketing externo';
      const devName = session.devName?.trim() || '';
      if (selectedProject !== 'ALL' && project !== selectedProject) continue;
      if (selectedSubSection !== 'ALL' && subSection !== selectedSubSection) continue;
      if (selectedDev !== 'ALL' && devName !== selectedDev) continue;

      const { clipped, totalMs } = clipAll(getTimeSessionIntervals(session, nowMs));
      if (totalMs > 0 || (!session.endedAt && periodPreset !== 'custom')) {
        entries.push({ kind: 'session', id: session.id, session, project, subSection, intervals: clipped, totalMs });
      }
    }

    return entries;
  }, [tickets, timeSessions, selectedProject, selectedSubSection, selectedDev, rangeStartMs, rangeEndMs, nowMs, periodPreset]);

  const allFilteredIntervals = useMemo(() => mergeOverlappingIntervals(ticketEntries.flatMap((e) => e.intervals)), [ticketEntries]);
  const dailyNormMap = useMemo(() => computeDailyNormalizationMap(allFilteredIntervals), [allFilteredIntervals]);

  const totalMsAll = useMemo(
    () => Object.values(dailyNormMap).reduce((total, info) => total + Math.min(info.rawMs, info.capMs), 0),
    [dailyNormMap]
  );

  const activeInReviewCount = useMemo(
    () =>
      ticketEntries.filter(
        (e) =>
          (e.kind === 'ticket' && e.ticket?.status === 'en_revision' && !e.ticket?.inReviewPaused) ||
          (e.kind === 'session' && !e.session?.endedAt)
      ).length,
    [ticketEntries]
  );

  const pausedInReviewCount = useMemo(
    () => ticketEntries.filter((e) => e.kind === 'ticket' && e.ticket?.status === 'en_revision' && e.ticket?.inReviewPaused).length,
    [ticketEntries]
  );

  const activeExternalTimers = useMemo(() => timeSessions.filter((s) => !s.endedAt), [timeSessions]);

  const projectTree = useMemo(() => {
    const map = new Map<string, { project: string; subSections: Map<string, TimeTrackingEntry[]> }>();

    for (const entry of ticketEntries) {
      if (entry.totalMs <= 0) continue;
      let projNode = map.get(entry.project);
      if (!projNode) {
        projNode = { project: entry.project, subSections: new Map() };
        map.set(entry.project, projNode);
      }
      const items = projNode.subSections.get(entry.subSection) || [];
      items.push(entry);
      projNode.subSections.set(entry.subSection, items);
    }

    return Array.from(map.values())
      .map((p) => {
        const subSections = Array.from(p.subSections.entries())
          .map(([subSection, items]) => ({
            subSection,
            totalMs: sumIntervalsNormalized(items.flatMap((it) => it.intervals), dailyNormMap),
            items: [...items].sort((a, b) => b.totalMs - a.totalMs)
          }))
          .sort((a, b) => b.totalMs - a.totalMs);
        const projMergedMs = sumIntervalsNormalized(
          Array.from(p.subSections.values()).flatMap((items) => items.flatMap((it) => it.intervals)),
          dailyNormMap
        );
        return { project: p.project, totalMs: projMergedMs, subSections };
      })
      .sort((a, b) => b.totalMs - a.totalMs);
  }, [ticketEntries, dailyNormMap]);

  const timeSeries = useMemo(() => {
    const groupBySubSection = selectedProject !== 'ALL';
    const bucketMap = new Map<string, Record<string, number>>();
    const seriesTotals = new Map<string, number>();

    const slices = distributeDisjointAcrossSeries(
      ticketEntries.map((entry) => ({
        seriesKey: groupBySubSection ? entry.subSection : entry.project,
        intervals: entry.intervals
      }))
    );

    for (const slice of slices) {
      const dayParts = splitIntervalIntoBuckets(slice.startMs, slice.endMs, 'day');
      for (const dp of dayParts) {
        const scale = dailyNormMap[dp.key]?.scale ?? 1;
        const weightedMs = dp.ms * slice.weight * scale;
        let targetKey = dp.key;
        if (granularity === 'month') {
          const [y, m] = dp.key.split('-');
          targetKey = `${y}-${m}`;
        } else if (granularity === 'week') {
          const [y, m, d] = dp.key.split('-').map(Number);
          targetKey = toLocalWeekKey(new Date(y, m - 1, d).getTime());
        }
        const row = bucketMap.get(targetKey) || {};
        row[slice.seriesKey] = (row[slice.seriesKey] || 0) + weightedMs;
        bucketMap.set(targetKey, row);
        seriesTotals.set(slice.seriesKey, (seriesTotals.get(slice.seriesKey) || 0) + weightedMs);
      }
    }

    const sortedKeys = Array.from(bucketMap.keys()).sort();
    const visibleKeys = granularity === 'day' && sortedKeys.length > 31 ? sortedKeys.slice(sortedKeys.length - 31) : sortedKeys;
    const seriesList = Array.from(seriesTotals.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([name], idx) => ({ name, color: PROJECT_COLORS[idx % PROJECT_COLORS.length] }));

    const rows = visibleKeys.map((key) => {
      const breakdown = bucketMap.get(key) || {};
      const total = Object.values(breakdown).reduce((a, b) => a + b, 0);
      return { key, label: formatBucketLabel(key, granularity), breakdown, total };
    });

    const maxTotal = rows.reduce((m, r) => Math.max(m, r.total), 0);
    return { rows, seriesList, maxTotal };
  }, [ticketEntries, granularity, selectedProject, dailyNormMap]);

  const punchMatrix = useMemo(() => buildPunchCardMatrix(allFilteredIntervals, dailyNormMap), [allFilteredIntervals, dailyNormMap]);
  const punchMaxMs = useMemo(() => punchMatrix.reduce((max, row) => Math.max(max, ...row), 0), [punchMatrix]);

  const heatmapData = useMemo(() => {
    const dailyMap = buildDailyHeatmapMap(allFilteredIntervals, dailyNormMap);
    const weeks = 32;
    const endDate = new Date(nowMs);
    const endDay = new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate());
    const dayOfWeek = endDay.getDay();
    const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const currentWeekMonday = new Date(endDay.getFullYear(), endDay.getMonth(), endDay.getDate() + diffToMonday);
    const startMonday = new Date(currentWeekMonday.getFullYear(), currentWeekMonday.getMonth(), currentWeekMonday.getDate() - (weeks - 1) * 7);

    const grid: Array<Array<{ dateKey: string; ms: number; label: string; isFuture: boolean }>> = [];
    let maxDayMs = 0;

    for (let w = 0; w < weeks; w++) {
      const col: Array<{ dateKey: string; ms: number; label: string; isFuture: boolean }> = [];
      for (let d = 0; d < 7; d++) {
        const cellDate = new Date(startMonday.getFullYear(), startMonday.getMonth(), startMonday.getDate() + w * 7 + d);
        const dateKey = toLocalDateKey(cellDate.getTime());
        const ms = dailyMap[dateKey] || 0;
        if (ms > maxDayMs) maxDayMs = ms;
        col.push({
          dateKey,
          ms,
          label: cellDate.toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' }),
          isFuture: cellDate.getTime() > endDay.getTime()
        });
      }
      grid.push(col);
    }

    return { grid, maxDayMs };
  }, [allFilteredIntervals, dailyNormMap, nowMs]);

  const handleBackfillNow = async (force = false) => {
    if (backfilling) return;
    try {
      setBackfilling(true);
      const res = await ticketService.backfillHistoricalInReviewSegments({ force });
      toast.success(`Consolidados ${res.updated} tickets (${res.cappedCount} tramos >3h cortados a 3h).`, 'Histórico reconstruido');
    } catch (err) {
      console.error(err);
      toast.error('Error al reconstruir el histórico.');
    } finally {
      setBackfilling(false);
    }
  };

  const ticketsWithTimeCount = useMemo(() => ticketEntries.filter((e) => e.totalMs > 0).length, [ticketEntries]);
  const avgMsPerTicket = ticketsWithTimeCount > 0 ? totalMsAll / ticketsWithTimeCount : 0;

  return (
    <div style={{ maxWidth: '1400px', margin: '0 auto', padding: '1.25rem 1.5rem 3rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.35rem', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Clock size={22} color="#2563eb" />
            <span>Control de Horas de Desarrollo (In Review)</span>
          </h1>
          <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.82rem', color: '#64748b' }}>
            Acumulado por proyecto y subsección, distribución temporal y patrón horario de trabajo.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => { setEditingSession(null); setIsSessionModalOpen(true); }}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '0.42rem 0.78rem', borderRadius: '8px', border: '1px solid #bfdbfe', backgroundColor: '#eff6ff', color: '#1d4ed8', fontSize: '0.76rem', fontWeight: 700, cursor: 'pointer' }}
          >
            <Plus size={14} />
            <span>Añadir horas manuales</span>
          </button>

          <button
            type="button"
            disabled={backfilling}
            onClick={() => handleBackfillNow(true)}
            title="Reconstruye todos los tramos históricos con el tope de 3h por tramo"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '0.42rem 0.75rem', borderRadius: '8px', border: '1px solid #ddd6fe', backgroundColor: '#f5f3ff', color: '#6d28d9', fontSize: '0.76rem', fontWeight: 700, cursor: backfilling ? 'wait' : 'pointer' }}
          >
            <History size={14} />
            <span>{backfilling ? 'Recalculando...' : 'Recalcular histórico (3h)'}</span>
          </button>

          <div style={{ display: 'inline-flex', backgroundColor: '#f1f5f9', padding: '3px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
            <button
              type="button"
              onClick={() => setUnit('hours')}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '0.4rem 0.85rem', borderRadius: '6px', border: 'none', fontSize: '0.8rem', fontWeight: 700, cursor: 'pointer', backgroundColor: unit === 'hours' ? '#ffffff' : 'transparent', color: unit === 'hours' ? '#0f172a' : '#64748b', boxShadow: unit === 'hours' ? '0 1px 2px rgba(0,0,0,0.08)' : 'none' }}
            >
              <Clock size={14} />
              <span>Horas</span>
            </button>
            <button
              type="button"
              onClick={() => setUnit('eur')}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '0.4rem 0.85rem', borderRadius: '6px', border: 'none', fontSize: '0.8rem', fontWeight: 700, cursor: 'pointer', backgroundColor: unit === 'eur' ? '#ffffff' : 'transparent', color: unit === 'eur' ? '#059669' : '#64748b', boxShadow: unit === 'eur' ? '0 1px 2px rgba(0,0,0,0.08)' : 'none' }}
            >
              <Euro size={14} />
              <span>Euros ({hourlyRateEur} €/h)</span>
            </button>
          </div>
        </div>
      </div>

      {activeExternalTimers.length > 0 && (
        <div style={{ backgroundColor: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '10px', padding: '0.75rem 1rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontSize: '0.8rem', fontWeight: 800, color: '#166534' }}>
            <Timer size={16} />
            <span>Timers externos activos ({activeExternalTimers.length})</span>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
            {activeExternalTimers.map((s) => {
              const elapsed = Math.max(0, nowMs - new Date(s.startedAt).getTime());
              return (
                <div key={s.id} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.55rem', padding: '0.4rem 0.65rem', borderRadius: '8px', backgroundColor: '#ffffff', border: '1px solid #86efac', fontSize: '0.78rem' }}>
                  <span style={{ fontWeight: 800, color: '#0f172a' }}>{s.projectName}</span>
                  {s.note && <span style={{ color: '#475569' }}>· {s.note}</span>}
                  <span style={{ fontWeight: 700, color: '#64748b', fontSize: '0.72rem' }}>({s.devName})</span>
                  <span style={{ fontWeight: 800, color: '#166534', fontVariantNumeric: 'tabular-nums' }}>{formatElapsedClock(elapsed)}</span>
                  <button
                    type="button"
                    onClick={() => timeSessionService.stopTimer(s.id)}
                    title="Parar timer"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '2px 7px', borderRadius: '6px', border: 'none', backgroundColor: '#dc2626', color: '#ffffff', fontSize: '0.7rem', fontWeight: 700, cursor: 'pointer' }}
                  >
                    <Square size={9} fill="#ffffff" />
                    <span>Stop</span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {unconsolidatedCount > 0 && (
        <div style={{ backgroundColor: '#f5f3ff', border: '1px solid #ddd6fe', borderRadius: '10px', padding: '0.75rem 1rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.8rem', color: '#5b21b6', fontWeight: 600 }}>
            <History size={16} />
            <span>Hay <strong>{unconsolidatedCount}</strong> tickets históricos sin consolidar. Puedes reconstruir sus períodos en revisión (limitados a 3h máx. por tramo).</span>
          </div>
          <button
            type="button"
            disabled={backfilling}
            onClick={() => handleBackfillNow(false)}
            style={{ padding: '0.4rem 0.85rem', borderRadius: '6px', border: 'none', backgroundColor: '#7c3aed', color: '#ffffff', fontSize: '0.78rem', fontWeight: 700, cursor: backfilling ? 'wait' : 'pointer' }}
          >
            {backfilling ? 'Consolidando...' : 'Consolidar histórico ahora'}
          </button>
        </div>
      )}

      {/* Barra de Filtros */}
      <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '0.85rem 1rem', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.75rem', boxShadow: '0 1px 2px rgba(0,0,0,0.03)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <Building2 size={14} color="#64748b" />
          <select value={selectedProject} onChange={(e) => setSelectedProject(e.target.value)} style={{ padding: '0.4rem 0.65rem', borderRadius: '7px', border: '1px solid #cbd5e1', fontSize: '0.8rem', fontWeight: 600, color: '#0f172a' }}>
            <option value="ALL">Todos los proyectos</option>
            {projectOptions.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <Layers size={14} color="#64748b" />
          <select value={selectedSubSection} onChange={(e) => setSelectedSubSection(e.target.value)} style={{ padding: '0.4rem 0.65rem', borderRadius: '7px', border: '1px solid #cbd5e1', fontSize: '0.8rem', fontWeight: 600, color: '#0f172a' }}>
            <option value="ALL">Todas las subsecciones</option>
            {subSectionOptions.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <UserIcon size={14} color="#64748b" />
          <select value={selectedDev} onChange={(e) => setSelectedDev(e.target.value)} style={{ padding: '0.4rem 0.65rem', borderRadius: '7px', border: '1px solid #cbd5e1', fontSize: '0.8rem', fontWeight: 600, color: '#0f172a' }}>
            <option value="ALL">Todos los devs</option>
            {devOptions.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginLeft: 'auto', flexWrap: 'wrap' }}>
          <Calendar size={14} color="#64748b" />
          {([
            { id: '30d', label: '30 días' },
            { id: '90d', label: '90 días' },
            { id: 'year', label: 'Este año' },
            { id: 'all', label: 'Todo' },
            { id: 'custom', label: 'Rango' }
          ] as Array<{ id: PeriodPreset; label: string }>).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPeriodPreset(p.id)}
              style={{
                padding: '0.35rem 0.7rem',
                borderRadius: '6px',
                fontSize: '0.76rem',
                fontWeight: 700,
                cursor: 'pointer',
                border: periodPreset === p.id ? '1.5px solid #2563eb' : '1px solid #cbd5e1',
                backgroundColor: periodPreset === p.id ? '#eff6ff' : '#ffffff',
                color: periodPreset === p.id ? '#1d4ed8' : '#475569'
              }}
            >
              {p.label}
            </button>
          ))}
          {periodPreset === 'custom' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <input type="date" value={customStart} onChange={(e) => setCustomStart(e.target.value)} style={{ padding: '0.3rem 0.5rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.76rem' }} />
              <span style={{ color: '#94a3b8', fontSize: '0.75rem' }}>—</span>
              <input type="date" value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} style={{ padding: '0.3rem 0.5rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.76rem' }} />
            </div>
          )}
        </div>
      </div>

      {/* KPIs */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '0.9rem' }}>
        <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '1rem 1.15rem' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>Total Acumulado ({unit === 'eur' ? 'Coste' : 'Horas'})</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 800, color: unit === 'eur' ? '#059669' : '#0f172a', marginTop: '0.25rem' }}>{formatMetricValue(totalMsAll, unit, hourlyRateEur)}</div>
          <div style={{ fontSize: '0.74rem', color: '#64748b', marginTop: '0.15rem' }}>{unit === 'hours' ? `Equivalente a ${formatMetricValue(totalMsAll, 'eur', hourlyRateEur)}` : `Equivalente a ${formatMetricValue(totalMsAll, 'hours', hourlyRateEur)}`}</div>
        </div>

        <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '1rem 1.15rem' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>Tickets con actividad</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a', marginTop: '0.25rem' }}>{ticketsWithTimeCount}</div>
          <div style={{ fontSize: '0.74rem', color: '#64748b', marginTop: '0.15rem' }}>En {projectTree.length} {projectTree.length === 1 ? 'proyecto' : 'proyectos'}</div>
        </div>

        <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '1rem 1.15rem' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>Media por ticket</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a', marginTop: '0.25rem' }}>{formatMetricValue(avgMsPerTicket, unit, hourlyRateEur)}</div>
          <div style={{ fontSize: '0.74rem', color: '#64748b', marginTop: '0.15rem' }}>Basado en tiempo neto en revisión</div>
        </div>

        <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '1rem 1.15rem' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>Ahora mismo en revisión</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 800, color: activeInReviewCount > 0 ? '#d97706' : '#0f172a', marginTop: '0.25rem' }}>{activeInReviewCount} activos</div>
          <div style={{ fontSize: '0.74rem', color: '#64748b', marginTop: '0.15rem' }}>{pausedInReviewCount} pausados manualmente</div>
        </div>
      </div>

      <TimeSeriesChart
        selectedProject={selectedProject}
        granularity={granularity}
        setGranularity={setGranularity}
        unit={unit}
        hourlyRateEur={hourlyRateEur}
        timeSeries={timeSeries}
      />

      <ProjectBreakdownTree
        projectTree={projectTree}
        totalMsAll={totalMsAll}
        unit={unit}
        hourlyRateEur={hourlyRateEur}
        expandedProjects={expandedProjects}
        setExpandedProjects={setExpandedProjects}
        expandedSubSections={expandedSubSections}
        setExpandedSubSections={setExpandedSubSections}
        onSelectTicket={onSelectTicket}
        onEditSession={(ses) => {
          setEditingSession(ses);
          setIsSessionModalOpen(true);
        }}
      />

      <ActivityPatternsGrid
        punchMatrix={punchMatrix}
        punchMaxMs={punchMaxMs}
        heatmapData={heatmapData}
        unit={unit}
        hourlyRateEur={hourlyRateEur}
      />

      <TimeSessionModal
        isOpen={isSessionModalOpen}
        onClose={() => {
          setIsSessionModalOpen(false);
          setEditingSession(null);
        }}
        editingSession={editingSession}
        defaultProject={selectedProject}
        onSaveManual={async (data) => {
          if (!currentUser) return;
          await timeSessionService.addManualSession({
            ...data,
            devId: currentUser.id,
            devName: currentUser.name,
            devEmail: currentUser.email
          });
          toast.success(`Sesión manual añadida en ${data.projectName}`);
        }}
        onUpdateSession={async (sessionId, patch) => {
          await timeSessionService.updateSession(sessionId, patch);
          toast.success('Sesión actualizada');
        }}
      />
    </div>
  );
};
