import React, { useEffect, useMemo, useState } from 'react';
import {
  Clock,
  Euro,
  ChevronDown,
  ChevronRight,
  Calendar,
  BarChart3,
  Activity,
  Grid,
  History,
  Pause,
  Play,
  Building2,
  Layers,
  User as UserIcon,
  Plus,
  Square,
  Pencil,
  Trash2,
  Timer
} from 'lucide-react';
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

interface TimeTrackingDashboardProps {
  tickets: Ticket[];
  timeSessions?: TimeSession[];
  onSelectTicket?: (ticket: Ticket) => void;
}

type PeriodPreset = '30d' | '90d' | 'year' | 'all' | 'custom';

const PROJECT_COLORS = [
  '#2563eb',
  '#059669',
  '#d97706',
  '#7c3aed',
  '#db2777',
  '#0891b2',
  '#ea580c',
  '#4f46e5',
  '#16a34a',
  '#dc2626'
];

const DAY_LABELS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const MONTH_SHORT = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

function formatBucketLabel(key: string, granularity: TimeGranularity): string {
  if (granularity === 'month') {
    const [y, m] = key.split('-');
    const idx = Number(m) - 1;
    return `${MONTH_SHORT[idx] || m} ${y.slice(2)}`;
  }
  if (granularity === 'week') {
    const [, m, d] = key.split('-');
    return `Sem ${d}/${m}`;
  }
  const [, m, d] = key.split('-');
  return `${d}/${m}`;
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

  const hasActiveExternalTimers = useMemo(
    () => timeSessions.some((s) => !s.endedAt),
    [timeSessions]
  );

  // Actualizar reloj "hasta ahora" cada segundo si hay timers externos activos, o cada minuto para tickets en revisión
  useEffect(() => {
    const intervalMs = hasActiveExternalTimers ? 1000 : 60_000;
    const timer = setInterval(() => setNowMs(Date.now()), intervalMs);
    return () => clearInterval(timer);
  }, [hasActiveExternalTimers]);

  const hourlyRateEur = settings.hourlyRateEur ?? 50;

  const unconsolidatedCount = useMemo(
    () => tickets.filter((t) => !Array.isArray(t.inReviewSegments)).length,
    [tickets]
  );

  // Listas de filtros (tickets + sesiones externas)
  const projectOptions = useMemo(() => {
    const set = new Set<string>();
    tickets.forEach((t) => {
      const name = normalizeCompanyName(t.companyName) || 'Sin proyecto';
      set.add(name);
    });
    timeSessions.forEach((s) => {
      const name = normalizeCompanyName(s.projectName) || s.projectName.trim() || 'Sin proyecto';
      set.add(name);
    });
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
    tickets.forEach((t) => {
      if (t.assignedDevName?.trim()) set.add(t.assignedDevName.trim());
    });
    timeSessions.forEach((s) => {
      if (s.devName?.trim()) set.add(s.devName.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [tickets, timeSessions]);

  useEffect(() => {
    if (selectedSubSection !== 'ALL' && !subSectionOptions.includes(selectedSubSection)) {
      setSelectedSubSection('ALL');
    }
  }, [subSectionOptions, selectedSubSection]);

  // Rango temporal efectivo [rangeStartMs, rangeEndMs]
  const { rangeStartMs, rangeEndMs } = useMemo(() => {
    const end = nowMs;
    if (periodPreset === '30d') {
      return { rangeStartMs: end - 30 * 24 * 60 * 60 * 1000, rangeEndMs: end };
    }
    if (periodPreset === '90d') {
      return { rangeStartMs: end - 90 * 24 * 60 * 60 * 1000, rangeEndMs: end };
    }
    if (periodPreset === 'year') {
      const d = new Date(end);
      return { rangeStartMs: new Date(d.getFullYear(), 0, 1).getTime(), rangeEndMs: end };
    }
    if (periodPreset === 'custom') {
      const s = customStart ? new Date(`${customStart}T00:00:00`).getTime() : 0;
      const e = customEnd ? new Date(`${customEnd}T23:59:59`).getTime() : end;
      return {
        rangeStartMs: Number.isFinite(s) ? s : 0,
        rangeEndMs: Number.isFinite(e) ? e : end
      };
    }
    return { rangeStartMs: 0, rangeEndMs: end };
  }, [periodPreset, customStart, customEnd, nowMs]);

  // Entradas unificadas (tickets + sesiones externas) con sus intervalos recortados al rango
  const ticketEntries = useMemo(() => {
    const entries: Array<{
      kind: 'ticket' | 'session';
      id: string;
      ticket?: Ticket;
      session?: TimeSession;
      project: string;
      subSection: string;
      intervals: ResolvedTimeInterval[];
      totalMs: number;
    }> = [];

    for (const ticket of tickets) {
      const project = normalizeCompanyName(ticket.companyName) || 'Sin proyecto';
      const subSection = ticket.subSection?.trim() || 'Sin subsección';
      const devName = ticket.assignedDevName?.trim() || '';

      if (selectedProject !== 'ALL' && project !== selectedProject) continue;
      if (selectedSubSection !== 'ALL' && subSection !== selectedSubSection) continue;
      if (selectedDev !== 'ALL' && devName !== selectedDev) continue;

      const rawIntervals = getTicketInReviewIntervals(ticket, nowMs);
      const clipped: ResolvedTimeInterval[] = [];
      let totalMs = 0;
      for (const iv of rawIntervals) {
        const c = clipInterval(iv, rangeStartMs, rangeEndMs);
        if (c) {
          clipped.push(c);
          totalMs += c.endMs - c.startMs;
        }
      }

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

      const rawIntervals = getTimeSessionIntervals(session, nowMs);
      const clipped: ResolvedTimeInterval[] = [];
      let totalMs = 0;
      for (const iv of rawIntervals) {
        const c = clipInterval(iv, rangeStartMs, rangeEndMs);
        if (c) {
          clipped.push(c);
          totalMs += c.endMs - c.startMs;
        }
      }

      if (totalMs > 0 || (!session.endedAt && periodPreset !== 'custom')) {
        entries.push({ kind: 'session', id: session.id, session, project, subSection, intervals: clipped, totalMs });
      }
    }

    return entries;
  }, [tickets, timeSessions, selectedProject, selectedSubSection, selectedDev, rangeStartMs, rangeEndMs, nowMs, periodPreset]);

  const allFilteredIntervals = useMemo(
    () => mergeOverlappingIntervals(ticketEntries.flatMap((e) => e.intervals)),
    [ticketEntries]
  );

  const dailyNormMap = useMemo(
    () => computeDailyNormalizationMap(allFilteredIntervals),
    [allFilteredIntervals]
  );

  const sumIntervalsNormalized = (intervals: ResolvedTimeInterval[]) => {
    const merged = mergeOverlappingIntervals(intervals);
    let total = 0;
    for (const iv of merged) {
      const dayParts = splitIntervalIntoBuckets(iv.startMs, iv.endMs, 'day');
      for (const dp of dayParts) {
        const scale = dailyNormMap[dp.key]?.scale ?? 1;
        total += dp.ms * scale;
      }
    }
    return total;
  };

  const totalMsAll = useMemo(() => {
    let total = 0;
    for (const info of Object.values(dailyNormMap)) {
      total += Math.min(info.rawMs, info.capMs);
    }
    return total;
  }, [dailyNormMap]);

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
    () =>
      ticketEntries.filter(
        (e) => e.kind === 'ticket' && e.ticket?.status === 'en_revision' && e.ticket?.inReviewPaused
      ).length,
    [ticketEntries]
  );

  const activeExternalTimers = useMemo(
    () => timeSessions.filter((s) => !s.endedAt),
    [timeSessions]
  );

  // Acumulado por Proyecto -> Subsección -> Tickets
  const projectTree = useMemo(() => {
    const map = new Map<
      string,
      {
        project: string;
        totalMs: number;
        subSections: Map<
          string,
          {
            subSection: string;
            totalMs: number;
            items: typeof ticketEntries;
          }
        >;
      }
    >();

    for (const entry of ticketEntries) {
      if (entry.totalMs <= 0) continue;
      let projNode = map.get(entry.project);
      if (!projNode) {
        projNode = { project: entry.project, totalMs: 0, subSections: new Map() };
        map.set(entry.project, projNode);
      }
      projNode.totalMs += entry.totalMs;

      let subNode = projNode.subSections.get(entry.subSection);
      if (!subNode) {
        subNode = { subSection: entry.subSection, totalMs: 0, items: [] };
        projNode.subSections.set(entry.subSection, subNode);
      }
      subNode.totalMs += entry.totalMs;
      subNode.items.push(entry);
    }

    return Array.from(map.values())
      .map((p) => {
        const subSections = Array.from(p.subSections.values())
          .map((s) => {
            const subMergedMs = sumIntervalsNormalized(s.items.flatMap((it) => it.intervals));
            return {
              ...s,
              totalMs: subMergedMs,
              items: [...s.items].sort((a, b) => b.totalMs - a.totalMs)
            };
          })
          .sort((a, b) => b.totalMs - a.totalMs);
        const projMergedMs = sumIntervalsNormalized(
          Array.from(p.subSections.values()).flatMap((s) => s.items.flatMap((it) => it.intervals))
        );
        return {
          project: p.project,
          totalMs: projMergedMs,
          subSections
        };
      })
      .sort((a, b) => b.totalMs - a.totalMs);
  }, [ticketEntries, dailyNormMap]);

  // Distribución temporal (Mes / Semana / Día) apilada por proyecto (o subsección si hay proyecto único), con normalización diaria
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
        let row = bucketMap.get(targetKey);
        if (!row) {
          row = {};
          bucketMap.set(targetKey, row);
        }
        row[slice.seriesKey] = (row[slice.seriesKey] || 0) + weightedMs;
        seriesTotals.set(slice.seriesKey, (seriesTotals.get(slice.seriesKey) || 0) + weightedMs);
      }
    }

    const sortedKeys = Array.from(bucketMap.keys()).sort();
    // Limitar a últimos 24 buckets si hay demasiados días
    const visibleKeys = granularity === 'day' && sortedKeys.length > 31
      ? sortedKeys.slice(sortedKeys.length - 31)
      : sortedKeys;

    const seriesList = Array.from(seriesTotals.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([name], idx) => ({
        name,
        color: PROJECT_COLORS[idx % PROJECT_COLORS.length]
      }));

    const rows = visibleKeys.map((key) => {
      const breakdown = bucketMap.get(key) || {};
      const total = Object.values(breakdown).reduce((a, b) => a + b, 0);
      return { key, label: formatBucketLabel(key, granularity), breakdown, total };
    });

    const maxTotal = rows.reduce((m, r) => Math.max(m, r.total), 0);
    return { rows, seriesList, maxTotal };
  }, [ticketEntries, granularity, selectedProject, dailyNormMap]);

  const punchMatrix = useMemo(
    () => buildPunchCardMatrix(allFilteredIntervals, dailyNormMap),
    [allFilteredIntervals, dailyNormMap]
  );

  const punchMaxMs = useMemo(() => {
    let max = 0;
    for (const row of punchMatrix) {
      for (const val of row) {
        if (val > max) max = val;
      }
    }
    return max;
  }, [punchMatrix]);

  const heatmapData = useMemo(() => {
    const dailyMap = buildDailyHeatmapMap(allFilteredIntervals, dailyNormMap);
    // Últimas 26 semanas (~6 meses) o 52 semanas: usamos 32 semanas para buena legibilidad sin scroll horizontal excesivo
    const weeks = 32;
    const endDate = new Date(nowMs);
    const endDay = new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate());
    // Lunes de la semana actual
    const dayOfWeek = endDay.getDay();
    const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const currentWeekMonday = new Date(endDay.getFullYear(), endDay.getMonth(), endDay.getDate() + diffToMonday);
    const startMonday = new Date(
      currentWeekMonday.getFullYear(),
      currentWeekMonday.getMonth(),
      currentWeekMonday.getDate() - (weeks - 1) * 7
    );

    const grid: Array<Array<{ dateKey: string; ms: number; label: string; isFuture: boolean }>> = [];
    let maxDayMs = 0;

    for (let w = 0; w < weeks; w++) {
      const col: Array<{ dateKey: string; ms: number; label: string; isFuture: boolean }> = [];
      for (let d = 0; d < 7; d++) {
        const cellDate = new Date(
          startMonday.getFullYear(),
          startMonday.getMonth(),
          startMonday.getDate() + w * 7 + d
        );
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
  }, [allFilteredIntervals, nowMs]);

  const handleBackfillNow = async (force = false) => {
    if (backfilling) return;
    try {
      setBackfilling(true);
      const res = await ticketService.backfillHistoricalInReviewSegments({ force });
      toast.success(
        `Consolidados ${res.updated} tickets (${res.cappedCount} tramos >3h cortados a 3h).`,
        'Histórico reconstruido'
      );
    } catch (err) {
      console.error(err);
      toast.error('Error al reconstruir el histórico.');
    } finally {
      setBackfilling(false);
    }
  };

  const ticketsWithTimeCount = useMemo(
    () => ticketEntries.filter((e) => e.totalMs > 0).length,
    [ticketEntries]
  );

  const avgMsPerTicket = ticketsWithTimeCount > 0 ? totalMsAll / ticketsWithTimeCount : 0;

  return (
    <div style={{ maxWidth: '1400px', margin: '0 auto', padding: '1.25rem 1.5rem 3rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* Header + Banner consolidación */}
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

        {/* Selector Horas vs Euros + Recalcular + Añadir Manual */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => {
              setEditingSession(null);
              setIsSessionModalOpen(true);
            }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              padding: '0.42rem 0.78rem',
              borderRadius: '8px',
              border: '1px solid #bfdbfe',
              backgroundColor: '#eff6ff',
              color: '#1d4ed8',
              fontSize: '0.76rem',
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            <Plus size={14} />
            <span>Añadir horas manuales</span>
          </button>

          <button
            type="button"
            disabled={backfilling}
            onClick={() => handleBackfillNow(true)}
            title="Reconstruye todos los tramos históricos con el tope de 3h por tramo"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              padding: '0.42rem 0.75rem',
              borderRadius: '8px',
              border: '1px solid #ddd6fe',
              backgroundColor: '#f5f3ff',
              color: '#6d28d9',
              fontSize: '0.76rem',
              fontWeight: 700,
              cursor: backfilling ? 'wait' : 'pointer'
            }}
          >
            <History size={14} />
            <span>{backfilling ? 'Recalculando...' : 'Recalcular histórico (3h)'}</span>
          </button>

          <div style={{ display: 'inline-flex', backgroundColor: '#f1f5f9', padding: '3px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
          <button
            type="button"
            onClick={() => setUnit('hours')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              padding: '0.4rem 0.85rem',
              borderRadius: '6px',
              border: 'none',
              fontSize: '0.8rem',
              fontWeight: 700,
              cursor: 'pointer',
              backgroundColor: unit === 'hours' ? '#ffffff' : 'transparent',
              color: unit === 'hours' ? '#0f172a' : '#64748b',
              boxShadow: unit === 'hours' ? '0 1px 2px rgba(0,0,0,0.08)' : 'none'
            }}
          >
            <Clock size={14} />
            <span>Horas</span>
          </button>
          <button
            type="button"
            onClick={() => setUnit('eur')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              padding: '0.4rem 0.85rem',
              borderRadius: '6px',
              border: 'none',
              fontSize: '0.8rem',
              fontWeight: 700,
              cursor: 'pointer',
              backgroundColor: unit === 'eur' ? '#ffffff' : 'transparent',
              color: unit === 'eur' ? '#059669' : '#64748b',
              boxShadow: unit === 'eur' ? '0 1px 2px rgba(0,0,0,0.08)' : 'none'
            }}
          >
            <Euro size={14} />
            <span>Euros ({hourlyRateEur} €/h)</span>
          </button>
          </div>
        </div>
      </div>

      {activeExternalTimers.length > 0 && (
        <div
          style={{
            backgroundColor: '#f0fdf4',
            border: '1px solid #bbf7d0',
            borderRadius: '10px',
            padding: '0.75rem 1rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.5rem'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontSize: '0.8rem', fontWeight: 800, color: '#166534' }}>
            <Timer size={16} />
            <span>Timers externos activos ({activeExternalTimers.length})</span>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
            {activeExternalTimers.map((s) => {
              const elapsed = Math.max(0, nowMs - new Date(s.startedAt).getTime());
              return (
                <div
                  key={s.id}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.55rem',
                    padding: '0.4rem 0.65rem',
                    borderRadius: '8px',
                    backgroundColor: '#ffffff',
                    border: '1px solid #86efac',
                    fontSize: '0.78rem'
                  }}
                >
                  <span style={{ fontWeight: 800, color: '#0f172a' }}>{s.projectName}</span>
                  {s.note && <span style={{ color: '#475569' }}>· {s.note}</span>}
                  <span style={{ fontWeight: 700, color: '#64748b', fontSize: '0.72rem' }}>({s.devName})</span>
                  <span style={{ fontWeight: 800, color: '#166534', fontVariantNumeric: 'tabular-nums' }}>
                    {formatElapsedClock(elapsed)}
                  </span>
                  <button
                    type="button"
                    onClick={() => timeSessionService.stopTimer(s.id)}
                    title="Parar timer"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      padding: '2px 7px',
                      borderRadius: '6px',
                      border: 'none',
                      backgroundColor: '#dc2626',
                      color: '#ffffff',
                      fontSize: '0.7rem',
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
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
        <div
          style={{
            backgroundColor: '#f5f3ff',
            border: '1px solid #ddd6fe',
            borderRadius: '10px',
            padding: '0.75rem 1rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.75rem'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.8rem', color: '#5b21b6', fontWeight: 600 }}>
            <History size={16} />
            <span>
              Hay <strong>{unconsolidatedCount}</strong> tickets históricos sin consolidar. Puedes reconstruir sus períodos en revisión (limitados a 3h máx. por tramo).
            </span>
          </div>
          <button
            type="button"
            disabled={backfilling}
            onClick={() => handleBackfillNow(false)}
            style={{
              padding: '0.4rem 0.85rem',
              borderRadius: '6px',
              border: 'none',
              backgroundColor: '#7c3aed',
              color: '#ffffff',
              fontSize: '0.78rem',
              fontWeight: 700,
              cursor: backfilling ? 'wait' : 'pointer'
            }}
          >
            {backfilling ? 'Consolidando...' : 'Consolidar histórico ahora'}
          </button>
        </div>
      )}

      {/* Barra de Filtros */}
      <div
        style={{
          backgroundColor: '#ffffff',
          border: '1px solid #e2e8f0',
          borderRadius: '12px',
          padding: '0.85rem 1rem',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: '0.75rem',
          boxShadow: '0 1px 2px rgba(0,0,0,0.03)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <Building2 size={14} color="#64748b" />
          <select
            value={selectedProject}
            onChange={(e) => setSelectedProject(e.target.value)}
            style={{ padding: '0.4rem 0.65rem', borderRadius: '7px', border: '1px solid #cbd5e1', fontSize: '0.8rem', fontWeight: 600, color: '#0f172a' }}
          >
            <option value="ALL">Todos los proyectos</option>
            {projectOptions.map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <Layers size={14} color="#64748b" />
          <select
            value={selectedSubSection}
            onChange={(e) => setSelectedSubSection(e.target.value)}
            style={{ padding: '0.4rem 0.65rem', borderRadius: '7px', border: '1px solid #cbd5e1', fontSize: '0.8rem', fontWeight: 600, color: '#0f172a' }}
          >
            <option value="ALL">Todas las subsecciones</option>
            {subSectionOptions.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <UserIcon size={14} color="#64748b" />
          <select
            value={selectedDev}
            onChange={(e) => setSelectedDev(e.target.value)}
            style={{ padding: '0.4rem 0.65rem', borderRadius: '7px', border: '1px solid #cbd5e1', fontSize: '0.8rem', fontWeight: 600, color: '#0f172a' }}
          >
            <option value="ALL">Todos los devs</option>
            {devOptions.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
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
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                style={{ padding: '0.3rem 0.5rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.76rem' }}
              />
              <span style={{ color: '#94a3b8', fontSize: '0.75rem' }}>—</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                style={{ padding: '0.3rem 0.5rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.76rem' }}
              />
            </div>
          )}
        </div>
      </div>

      {/* KPIs */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '0.9rem' }}>
        <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '1rem 1.15rem' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
            Total Acumulado ({unit === 'eur' ? 'Coste' : 'Horas'})
          </div>
          <div style={{ fontSize: '1.75rem', fontWeight: 800, color: unit === 'eur' ? '#059669' : '#0f172a', marginTop: '0.25rem' }}>
            {formatMetricValue(totalMsAll, unit, hourlyRateEur)}
          </div>
          <div style={{ fontSize: '0.74rem', color: '#64748b', marginTop: '0.15rem' }}>
            {unit === 'hours' ? `Equivalente a ${formatMetricValue(totalMsAll, 'eur', hourlyRateEur)}` : `Equivalente a ${formatMetricValue(totalMsAll, 'hours', hourlyRateEur)}`}
          </div>
        </div>

        <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '1rem 1.15rem' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
            Tickets con actividad
          </div>
          <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a', marginTop: '0.25rem' }}>
            {ticketsWithTimeCount}
          </div>
          <div style={{ fontSize: '0.74rem', color: '#64748b', marginTop: '0.15rem' }}>
            En {projectTree.length} {projectTree.length === 1 ? 'proyecto' : 'proyectos'}
          </div>
        </div>

        <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '1rem 1.15rem' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
            Media por ticket
          </div>
          <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a', marginTop: '0.25rem' }}>
            {formatMetricValue(avgMsPerTicket, unit, hourlyRateEur)}
          </div>
          <div style={{ fontSize: '0.74rem', color: '#64748b', marginTop: '0.15rem' }}>
            Basado en tiempo neto en revisión
          </div>
        </div>

        <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '1rem 1.15rem' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
            Ahora mismo en revisión
          </div>
          <div style={{ fontSize: '1.75rem', fontWeight: 800, color: activeInReviewCount > 0 ? '#d97706' : '#0f172a', marginTop: '0.25rem' }}>
            {activeInReviewCount} activos
          </div>
          <div style={{ fontSize: '0.74rem', color: '#64748b', marginTop: '0.15rem' }}>
            {pausedInReviewCount} pausados manualmente
          </div>
        </div>
      </div>

      {/* Distribución temporal: Mes / Semana / Día */}
      <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '1.15rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <BarChart3 size={18} color="#2563eb" />
            <h2 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, color: '#0f172a' }}>
              Distribución temporal ({selectedProject !== 'ALL' ? `Subsecciones de ${selectedProject}` : 'Por proyecto'})
            </h2>
          </div>

          <div style={{ display: 'inline-flex', backgroundColor: '#f1f5f9', padding: '3px', borderRadius: '8px' }}>
            {([
              { id: 'month', label: 'Meses' },
              { id: 'week', label: 'Semanas' },
              { id: 'day', label: 'Días' }
            ] as Array<{ id: TimeGranularity; label: string }>).map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setGranularity(g.id)}
                style={{
                  padding: '0.32rem 0.75rem',
                  borderRadius: '6px',
                  border: 'none',
                  fontSize: '0.76rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  backgroundColor: granularity === g.id ? '#ffffff' : 'transparent',
                  color: granularity === g.id ? '#0f172a' : '#64748b',
                  boxShadow: granularity === g.id ? '0 1px 2px rgba(0,0,0,0.08)' : 'none'
                }}
              >
                {g.label}
              </button>
            ))}
          </div>
        </div>

        {timeSeries.rows.length === 0 ? (
          <div style={{ padding: '2rem', textAlign: 'center', color: '#94a3b8', fontSize: '0.85rem' }}>
            No hay horas registradas en el rango seleccionado.
          </div>
        ) : (
          <>
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: '6px', height: '190px', padding: '0.5rem 0.25rem 0', overflowX: 'auto' }}>
              {timeSeries.rows.map((row) => {
                const heightPct = timeSeries.maxTotal > 0 ? (row.total / timeSeries.maxTotal) * 100 : 0;
                return (
                  <div
                    key={row.key}
                    title={`${row.label}: ${formatMetricValue(row.total, unit, hourlyRateEur)}`}
                    style={{
                      flex: '1 1 28px',
                      minWidth: '28px',
                      maxWidth: '64px',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      height: '100%',
                      justifyContent: 'flex-end'
                    }}
                  >
                    <span style={{ fontSize: '0.64rem', fontWeight: 700, color: '#475569', marginBottom: '3px', whiteSpace: 'nowrap' }}>
                      {formatMetricValue(row.total, unit, hourlyRateEur)}
                    </span>
                    <div
                      style={{
                        width: '100%',
                        height: `${Math.max(4, heightPct * 0.78)}%`,
                        display: 'flex',
                        flexDirection: 'column-reverse',
                        borderRadius: '5px 5px 2px 2px',
                        overflow: 'hidden',
                        backgroundColor: '#f1f5f9'
                      }}
                    >
                      {timeSeries.seriesList.map((s) => {
                        const val = row.breakdown[s.name] || 0;
                        if (val <= 0 || row.total <= 0) return null;
                        const segPct = (val / row.total) * 100;
                        return (
                          <div
                            key={s.name}
                            title={`${s.name}: ${formatMetricValue(val, unit, hourlyRateEur)}`}
                            style={{
                              height: `${segPct}%`,
                              backgroundColor: s.color,
                              width: '100%'
                            }}
                          />
                        );
                      })}
                    </div>
                    <span style={{ fontSize: '0.65rem', color: '#64748b', marginTop: '4px', whiteSpace: 'nowrap' }}>
                      {row.label}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Leyenda */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', marginTop: '0.85rem', paddingTop: '0.75rem', borderTop: '1px solid #f1f5f9' }}>
              {timeSeries.seriesList.map((s) => (
                <div key={s.name} style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '0.74rem', fontWeight: 600, color: '#334155' }}>
                  <span style={{ width: '10px', height: '10px', borderRadius: '3px', backgroundColor: s.color, display: 'inline-block' }} />
                  <span>{s.name}</span>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Acumulado por Proyecto y Subsección */}
      <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '1.15rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '0.9rem' }}>
          <Layers size={18} color="#2563eb" />
          <h2 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, color: '#0f172a' }}>
            Acumulado por Proyecto y Subsección
          </h2>
        </div>

        {projectTree.length === 0 ? (
          <div style={{ padding: '1.5rem', textAlign: 'center', color: '#94a3b8', fontSize: '0.85rem' }}>
            Sin datos en el rango seleccionado.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {projectTree.map((proj, pIdx) => {
              const isProjOpen = Boolean(expandedProjects[proj.project]);
              const pct = totalMsAll > 0 ? Math.round((proj.totalMs / totalMsAll) * 100) : 0;
              const projColor = PROJECT_COLORS[pIdx % PROJECT_COLORS.length];

              return (
                <div key={proj.project} style={{ border: '1px solid #e2e8f0', borderRadius: '9px', overflow: 'hidden' }}>
                  <button
                    type="button"
                    onClick={() => setExpandedProjects((prev) => ({ ...prev, [proj.project]: !prev[proj.project] }))}
                    style={{
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.75rem',
                      padding: '0.7rem 0.9rem',
                      backgroundColor: '#f8fafc',
                      border: 'none',
                      cursor: 'pointer',
                      textAlign: 'left'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', minWidth: 0 }}>
                      {isProjOpen ? <ChevronDown size={16} color="#475569" /> : <ChevronRight size={16} color="#475569" />}
                      <span style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: projColor, flexShrink: 0 }} />
                      <span style={{ fontWeight: 800, fontSize: '0.9rem', color: '#0f172a' }}>{proj.project}</span>
                      <span style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: 600 }}>
                        ({proj.subSections.length} {proj.subSections.length === 1 ? 'subsección' : 'subsecciones'})
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                      <div style={{ width: '120px', height: '7px', backgroundColor: '#e2e8f0', borderRadius: '999px', overflow: 'hidden' }}>
                        <div style={{ width: `${pct}%`, height: '100%', backgroundColor: projColor }} />
                      </div>
                      <span style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 700, minWidth: '34px', textAlign: 'right' }}>{pct}%</span>
                      <span style={{ fontSize: '0.9rem', fontWeight: 800, color: unit === 'eur' ? '#059669' : '#0f172a', minWidth: '72px', textAlign: 'right' }}>
                        {formatMetricValue(proj.totalMs, unit, hourlyRateEur)}
                      </span>
                    </div>
                  </button>

                  {isProjOpen && (
                    <div style={{ padding: '0.4rem 0.9rem 0.7rem 2rem', display: 'flex', flexDirection: 'column', gap: '0.4rem', backgroundColor: '#ffffff' }}>
                      {proj.subSections.map((sub) => {
                        const subKey = `${proj.project}::${sub.subSection}`;
                        const isSubOpen = Boolean(expandedSubSections[subKey]);
                        const subPct = proj.totalMs > 0 ? Math.round((sub.totalMs / proj.totalMs) * 100) : 0;

                        return (
                          <div key={subKey} style={{ borderLeft: `2px solid ${projColor}`, paddingLeft: '0.75rem' }}>
                            <button
                              type="button"
                              onClick={() => setExpandedSubSections((prev) => ({ ...prev, [subKey]: !prev[subKey] }))}
                              style={{
                                width: '100%',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                padding: '0.4rem 0.25rem',
                                background: 'none',
                                border: 'none',
                                cursor: 'pointer',
                                textAlign: 'left'
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                {isSubOpen ? <ChevronDown size={14} color="#64748b" /> : <ChevronRight size={14} color="#64748b" />}
                                <span style={{ fontSize: '0.84rem', fontWeight: 700, color: '#334155' }}>{sub.subSection}</span>
                                <span style={{ fontSize: '0.72rem', color: '#94a3b8' }}>({sub.items.length} entradas)</span>
                              </div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                <span style={{ fontSize: '0.72rem', color: '#64748b' }}>{subPct}% del proyecto</span>
                                <span style={{ fontSize: '0.84rem', fontWeight: 800, color: unit === 'eur' ? '#059669' : '#1e293b', minWidth: '68px', textAlign: 'right' }}>
                                  {formatMetricValue(sub.totalMs, unit, hourlyRateEur)}
                                </span>
                              </div>
                            </button>

                            {isSubOpen && (
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', marginTop: '0.25rem', paddingLeft: '1.1rem' }}>
                                {sub.items.map((item) => {
                                  if (item.kind === 'ticket' && item.ticket) {
                                    const tk = item.ticket;
                                    return (
                                      <div
                                        key={item.id}
                                        onClick={() => onSelectTicket?.(tk)}
                                        style={{
                                          display: 'flex',
                                          alignItems: 'center',
                                          justifyContent: 'space-between',
                                          gap: '0.5rem',
                                          padding: '0.35rem 0.55rem',
                                          borderRadius: '6px',
                                          backgroundColor: '#f8fafc',
                                          cursor: onSelectTicket ? 'pointer' : 'default',
                                          fontSize: '0.78rem'
                                        }}
                                      >
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', minWidth: 0 }}>
                                          <span style={{ color: '#0f172a', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                            {tk.title}
                                          </span>
                                          {tk.status === 'en_revision' && (
                                            <span
                                              style={{
                                                display: 'inline-flex',
                                                alignItems: 'center',
                                                gap: '3px',
                                                fontSize: '0.65rem',
                                                fontWeight: 700,
                                                padding: '1px 5px',
                                                borderRadius: '999px',
                                                backgroundColor: tk.inReviewPaused ? '#f1f5f9' : '#fffbeb',
                                                color: tk.inReviewPaused ? '#64748b' : '#b45309'
                                              }}
                                            >
                                              {tk.inReviewPaused ? <Pause size={9} /> : <Play size={9} />}
                                              {tk.inReviewPaused ? 'Pausado' : 'Activo'}
                                            </span>
                                          )}
                                        </div>
                                        <span style={{ fontWeight: 700, color: '#334155', flexShrink: 0 }}>
                                          {formatMetricValue(item.totalMs, unit, hourlyRateEur)}
                                        </span>
                                      </div>
                                    );
                                  }

                                  const ses = item.session;
                                  if (!ses) return null;
                                  const isRunning = !ses.endedAt;
                                  const startLabel = new Date(ses.startedAt).toLocaleString('es-ES', {
                                    day: '2-digit',
                                    month: '2-digit',
                                    hour: '2-digit',
                                    minute: '2-digit'
                                  });

                                  return (
                                    <div
                                      key={item.id}
                                      style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'space-between',
                                        gap: '0.5rem',
                                        padding: '0.35rem 0.55rem',
                                        borderRadius: '6px',
                                        backgroundColor: isRunning ? '#f0fdf4' : '#f8fafc',
                                        border: isRunning ? '1px solid #bbf7d0' : '1px solid transparent',
                                        fontSize: '0.78rem'
                                      }}
                                    >
                                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', minWidth: 0 }}>
                                        <span
                                          style={{
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: '3px',
                                            fontSize: '0.65rem',
                                            fontWeight: 700,
                                            padding: '1px 6px',
                                            borderRadius: '999px',
                                            backgroundColor: ses.source === 'manual' ? '#e0e7ff' : '#dbeafe',
                                            color: ses.source === 'manual' ? '#4338ca' : '#1d4ed8',
                                            flexShrink: 0
                                          }}
                                        >
                                          <Timer size={9} />
                                          {ses.source === 'manual' ? 'Manual' : 'Timer'}
                                        </span>
                                        <span style={{ color: '#0f172a', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                          {ses.note || 'Sesión externa'}
                                        </span>
                                        <span style={{ color: '#64748b', fontSize: '0.7rem', flexShrink: 0 }}>
                                          {startLabel} · {ses.devName}
                                        </span>
                                        {isRunning && (
                                          <span
                                            style={{
                                              fontSize: '0.65rem',
                                              fontWeight: 700,
                                              padding: '1px 5px',
                                              borderRadius: '999px',
                                              backgroundColor: '#dcfce7',
                                              color: '#166534'
                                            }}
                                          >
                                            En marcha
                                          </span>
                                        )}
                                      </div>

                                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexShrink: 0 }}>
                                        {isRunning && (
                                          <button
                                            type="button"
                                            onClick={() => timeSessionService.stopTimer(ses.id)}
                                            title="Detener timer"
                                            style={{
                                              display: 'inline-flex',
                                              alignItems: 'center',
                                              justifyContent: 'center',
                                              width: '20px',
                                              height: '20px',
                                              borderRadius: '5px',
                                              border: 'none',
                                              backgroundColor: '#dc2626',
                                              color: '#ffffff',
                                              cursor: 'pointer'
                                            }}
                                          >
                                            <Square size={9} fill="#ffffff" />
                                          </button>
                                        )}
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setEditingSession(ses);
                                            setIsSessionModalOpen(true);
                                          }}
                                          title="Editar sesión"
                                          style={{
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            width: '22px',
                                            height: '22px',
                                            borderRadius: '5px',
                                            border: '1px solid #e2e8f0',
                                            backgroundColor: '#ffffff',
                                            color: '#475569',
                                            cursor: 'pointer'
                                          }}
                                        >
                                          <Pencil size={11} />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => timeSessionService.deleteSession(ses.id)}
                                          title="Eliminar sesión"
                                          style={{
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            width: '22px',
                                            height: '22px',
                                            borderRadius: '5px',
                                            border: '1px solid #e2e8f0',
                                            backgroundColor: '#ffffff',
                                            color: '#dc2626',
                                            cursor: 'pointer'
                                          }}
                                        >
                                          <Trash2 size={11} />
                                        </button>
                                        <span style={{ fontWeight: 700, color: '#334155', minWidth: '54px', textAlign: 'right' }}>
                                          {formatMetricValue(item.totalMs, unit, hourlyRateEur)}
                                        </span>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Punch Card (7x24) + Heatmap estilo GitHub */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(460px, 1fr))', gap: '1.1rem' }}>
        {/* Punch Card */}
        <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '1.15rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '0.85rem' }}>
            <Activity size={18} color="#2563eb" />
            <h2 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, color: '#0f172a' }}>
              Punch Card (Día × Hora)
            </h2>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '36px repeat(24, minmax(14px, 1fr))', alignItems: 'center', gap: '2px', minWidth: '420px' }}>
              {punchMatrix.map((row, dayIdx) => (
                <React.Fragment key={DAY_LABELS[dayIdx]}>
                  <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#64748b' }}>
                    {DAY_LABELS[dayIdx]}
                  </div>
                  {row.map((ms, hourIdx) => {
                    const ratio = punchMaxMs > 0 ? ms / punchMaxMs : 0;
                    const size = ms > 0 ? Math.max(5, Math.round(Math.sqrt(ratio) * 16)) : 3;
                    return (
                      <div
                        key={hourIdx}
                        title={`${DAY_LABELS[dayIdx]} ${String(hourIdx).padStart(2, '0')}:00 — ${formatMetricValue(ms, unit, hourlyRateEur)}`}
                        style={{
                          height: '22px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center'
                        }}
                      >
                        <div
                          style={{
                            width: `${size}px`,
                            height: `${size}px`,
                            borderRadius: '50%',
                            backgroundColor: ms > 0
                              ? `rgba(37, 99, 235, ${0.25 + ratio * 0.75})`
                              : '#e2e8f0'
                          }}
                        />
                      </div>
                    );
                  })}
                </React.Fragment>
              ))}
              {/* Eje X horas */}
              <div />
              {Array.from({ length: 24 }, (_, h) => (
                <div key={h} style={{ fontSize: '0.6rem', color: '#94a3b8', textAlign: 'center' }}>
                  {h % 3 === 0 ? `${h}h` : ''}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Heatmap Calendario estilo GitHub */}
        <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '1.15rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.85rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Grid size={18} color="#059669" />
              <h2 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, color: '#0f172a' }}>
                Heatmap de Actividad (Últimas 32 semanas)
              </h2>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.68rem', color: '#64748b' }}>
              <span>Menos</span>
              {['#f1f5f9', '#bbf7d0', '#4ade80', '#16a34a', '#166534'].map((c) => (
                <span key={c} style={{ width: '10px', height: '10px', borderRadius: '2px', backgroundColor: c, display: 'inline-block' }} />
              ))}
              <span>Más</span>
            </div>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <div style={{ display: 'flex', gap: '4px', minWidth: '420px' }}>
              <div style={{ display: 'grid', gridTemplateRows: 'repeat(7, 13px)', gap: '3px', paddingRight: '4px' }}>
                {['L', '', 'X', '', 'V', '', 'D'].map((lbl, idx) => (
                  <div key={idx} style={{ fontSize: '0.62rem', color: '#94a3b8', lineHeight: '13px', fontWeight: 600 }}>
                    {lbl}
                  </div>
                ))}
              </div>
              <div style={{ display: 'flex', gap: '3px' }}>
                {heatmapData.grid.map((weekCol, wIdx) => (
                  <div key={wIdx} style={{ display: 'grid', gridTemplateRows: 'repeat(7, 13px)', gap: '3px' }}>
                    {weekCol.map((cell) => {
                      let bg = '#f1f5f9';
                      if (!cell.isFuture && cell.ms > 0 && heatmapData.maxDayMs > 0) {
                        const r = cell.ms / heatmapData.maxDayMs;
                        if (r > 0.75) bg = '#166534';
                        else if (r > 0.5) bg = '#16a34a';
                        else if (r > 0.25) bg = '#4ade80';
                        else bg = '#bbf7d0';
                      }
                      return (
                        <div
                          key={cell.dateKey}
                          title={cell.isFuture ? '' : `${cell.label}: ${formatMetricValue(cell.ms, unit, hourlyRateEur)}`}
                          style={{
                            width: '13px',
                            height: '13px',
                            borderRadius: '2.5px',
                            backgroundColor: cell.isFuture ? 'transparent' : bg,
                            border: cell.isFuture ? 'none' : '1px solid rgba(15, 23, 42, 0.04)'
                          }}
                        />
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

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
