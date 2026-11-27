import React from 'react';
import { BarChart3 } from 'lucide-react';
import { formatMetricValue, TimeGranularity } from '../../utils/inReviewTimeUtils';

interface TimeSeriesChartProps {
  selectedProject: string;
  granularity: TimeGranularity;
  setGranularity: (g: TimeGranularity) => void;
  unit: 'hours' | 'eur';
  hourlyRateEur: number;
  timeSeries: {
    rows: Array<{ key: string; label: string; breakdown: Record<string, number>; total: number }>;
    seriesList: Array<{ name: string; color: string }>;
    maxTotal: number;
  };
}

export const TimeSeriesChart: React.FC<TimeSeriesChartProps> = ({
  selectedProject,
  granularity,
  setGranularity,
  unit,
  hourlyRateEur,
  timeSeries
}) => {
  return (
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
                          style={{ height: `${segPct}%`, backgroundColor: s.color, width: '100%' }}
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
  );
};
