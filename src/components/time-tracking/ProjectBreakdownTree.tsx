import React from 'react';
import { ChevronDown, ChevronRight, Layers, Pause, Pencil, Play, Square, Timer, Trash2 } from 'lucide-react';
import { Ticket } from '../../types/ticket';
import { TimeSession } from '../../types/timeSession';
import { timeSessionService } from '../../services/timeSessionService';
import { formatMetricValue } from '../../utils/inReviewTimeUtils';
import { PROJECT_COLORS, ProjectTreeNode } from './timeTrackingUtils';

interface ProjectBreakdownTreeProps {
  projectTree: ProjectTreeNode[];
  totalMsAll: number;
  unit: 'hours' | 'eur';
  hourlyRateEur: number;
  expandedProjects: Record<string, boolean>;
  setExpandedProjects: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
  expandedSubSections: Record<string, boolean>;
  setExpandedSubSections: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
  onSelectTicket?: (ticket: Ticket) => void;
  onEditSession: (session: TimeSession) => void;
}

export const ProjectBreakdownTree: React.FC<ProjectBreakdownTreeProps> = ({
  projectTree,
  totalMsAll,
  unit,
  hourlyRateEur,
  expandedProjects,
  setExpandedProjects,
  expandedSubSections,
  setExpandedSubSections,
  onSelectTicket,
  onEditSession
}) => {
  return (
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
                                        <span style={{ fontSize: '0.65rem', fontWeight: 700, padding: '1px 5px', borderRadius: '999px', backgroundColor: '#dcfce7', color: '#166534' }}>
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
                                        onClick={() => onEditSession(ses)}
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
  );
};
