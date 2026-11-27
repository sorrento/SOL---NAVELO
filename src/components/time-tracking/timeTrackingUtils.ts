import { Ticket } from '../../types/ticket';
import { TimeSession } from '../../types/timeSession';
import {
  computeDailyNormalizationMap,
  mergeOverlappingIntervals,
  ResolvedTimeInterval,
  splitIntervalIntoBuckets,
  TimeGranularity
} from '../../utils/inReviewTimeUtils';

export type PeriodPreset = '30d' | '90d' | 'year' | 'all' | 'custom';

export interface TimeTrackingEntry {
  kind: 'ticket' | 'session';
  id: string;
  ticket?: Ticket;
  session?: TimeSession;
  project: string;
  subSection: string;
  intervals: ResolvedTimeInterval[];
  totalMs: number;
}

export interface ProjectTreeNode {
  project: string;
  totalMs: number;
  subSections: Array<{
    subSection: string;
    totalMs: number;
    items: TimeTrackingEntry[];
  }>;
}

export const PROJECT_COLORS = [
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

export const DAY_LABELS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const MONTH_SHORT = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

export function formatBucketLabel(key: string, granularity: TimeGranularity): string {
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

export function sumIntervalsNormalized(
  intervals: ResolvedTimeInterval[],
  dailyNormMap: ReturnType<typeof computeDailyNormalizationMap>
): number {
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
}
