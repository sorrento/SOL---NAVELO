import React from 'react';
import { Activity, Grid } from 'lucide-react';
import { formatMetricValue } from '../../utils/inReviewTimeUtils';
import { DAY_LABELS } from './timeTrackingUtils';

interface ActivityPatternsGridProps {
  punchMatrix: number[][];
  punchMaxMs: number;
  heatmapData: {
    grid: Array<Array<{ dateKey: string; ms: number; label: string; isFuture: boolean }>>;
    maxDayMs: number;
  };
  unit: 'hours' | 'eur';
  hourlyRateEur: number;
}

export const ActivityPatternsGrid: React.FC<ActivityPatternsGridProps> = ({
  punchMatrix,
  punchMaxMs,
  heatmapData,
  unit,
  hourlyRateEur
}) => {
  return (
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
                      style={{ height: '22px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                    >
                      <div
                        style={{
                          width: `${size}px`,
                          height: `${size}px`,
                          borderRadius: '50%',
                          backgroundColor: ms > 0 ? `rgba(37, 99, 235, ${0.25 + ratio * 0.75})` : '#e2e8f0'
                        }}
                      />
                    </div>
                  );
                })}
              </React.Fragment>
            ))}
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
  );
};
