import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Play, Square, Plus, Trash2, Timer, ChevronDown } from 'lucide-react';
import { TimeSession } from '../../types/timeSession';
import { ticketService } from '../../services/ticketService';
import { timeSessionService } from '../../services/timeSessionService';
import { formatElapsedClock, MAX_HISTORICAL_SEGMENT_MS } from '../../utils/inReviewTimeUtils';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

interface HeaderTimerWidgetProps {
  timeSessions: TimeSession[];
}

export const HeaderTimerWidget: React.FC<HeaderTimerWidgetProps> = ({ timeSessions }) => {
  const { currentUser } = useAuth();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [companies, setCompanies] = useState<string[]>([]);
  const [projectName, setProjectName] = useState('');
  const [customProjectMode, setCustomProjectMode] = useState(false);
  const [subSection, setSubSection] = useState('Ticketing externo');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const myActiveTimers = useMemo(() => {
    if (!currentUser) return [];
    return timeSessions
      .filter((s) => !s.endedAt && s.devId === currentUser.id)
      .sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime());
  }, [timeSessions, currentUser]);

  // Tick every second only while there is at least one active timer
  useEffect(() => {
    if (myActiveTimers.length === 0) return;
    setNowMs(Date.now());
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [myActiveTimers.length]);

  useEffect(() => {
    if (!open) return;
    ticketService.getCompanies().then((list) => {
      setCompanies(list);
      if (!projectName && list.length > 0) {
        setProjectName(list[0]);
      }
    });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [open]);

  if (!currentUser) return null;

  const handleStart = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanProject = projectName.trim();
    if (!cleanProject) {
      toast.error('Selecciona o escribe un proyecto.');
      return;
    }
    try {
      setSubmitting(true);
      await timeSessionService.startTimer({
        projectName: cleanProject,
        subSection: subSection.trim() || undefined,
        note: note.trim() || undefined,
        devId: currentUser.id,
        devName: currentUser.name,
        devEmail: currentUser.email
      });
      setNote('');
      toast.success(`Timer iniciado en ${cleanProject}`);
    } catch (err) {
      console.error(err);
      toast.error('No se pudo iniciar el timer.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStop = async (session: TimeSession, e?: React.MouseEvent) => {
    e?.stopPropagation();
    try {
      const startMs = new Date(session.startedAt).getTime();
      const rawElapsed = Date.now() - startMs;
      // Si superó el tope de seguridad de 3h, avisamos al usuario que puede editar la hora fin si fue un olvido
      await timeSessionService.stopTimer(session.id);
      if (rawElapsed > MAX_HISTORICAL_SEGMENT_MS) {
        toast.info('Timer detenido (superó 3h; puedes ajustar la hora de fin en Control de Horas).');
      } else {
        toast.success(`Timer detenido (${session.projectName})`);
      }
    } catch (err) {
      console.error(err);
      toast.error('No se pudo detener el timer.');
    }
  };

  const handleDiscard = async (session: TimeSession, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await timeSessionService.deleteSession(session.id);
      toast.info(`Timer descartado (${session.projectName})`);
    } catch (err) {
      console.error(err);
      toast.error('No se pudo descartar el timer.');
    }
  };

  const primaryTimer = myActiveTimers[0];
  const primaryElapsedMs = primaryTimer
    ? Math.max(0, nowMs - new Date(primaryTimer.startedAt).getTime())
    : 0;

  return (
    <div ref={containerRef} style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
      {myActiveTimers.length === 0 ? (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          title="Iniciar cronómetro para proyecto externo"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '5px',
            padding: '0.38rem 0.65rem',
            borderRadius: '8px',
            border: '1px solid #cbd5e1',
            backgroundColor: '#f8fafc',
            color: '#334155',
            fontSize: '0.76rem',
            fontWeight: 700,
            cursor: 'pointer'
          }}
        >
          <Timer size={14} color="#2563eb" />
          <span>Timer</span>
          <ChevronDown size={12} color="#64748b" />
        </button>
      ) : (
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
            padding: '3px 5px 3px 8px',
            borderRadius: '9px',
            border: '1px solid #bbf7d0',
            backgroundColor: '#f0fdf4',
            color: '#166534'
          }}
        >
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            title="Ver timers activos o iniciar otro"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              border: 'none',
              background: 'transparent',
              padding: 0,
              cursor: 'pointer',
              color: '#166534',
              fontSize: '0.75rem',
              fontWeight: 800
            }}
          >
            <span
              style={{
                width: '7px',
                height: '7px',
                borderRadius: '50%',
                backgroundColor: '#16a34a',
                display: 'inline-block'
              }}
            />
            <span style={{ fontVariantNumeric: 'tabular-nums' }}>
              {formatElapsedClock(primaryElapsedMs)}
            </span>
            <span
              style={{
                maxWidth: '95px',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                fontWeight: 700
              }}
            >
              {myActiveTimers.length > 1
                ? `(${myActiveTimers.length} activos)`
                : primaryTimer.projectName}
            </span>
          </button>

          {myActiveTimers.length === 1 && (
            <button
              type="button"
              onClick={(e) => handleStop(primaryTimer, e)}
              title={`Parar timer (${primaryTimer.projectName})`}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '22px',
                height: '22px',
                borderRadius: '6px',
                border: 'none',
                backgroundColor: '#dc2626',
                color: '#ffffff',
                cursor: 'pointer'
              }}
            >
              <Square size={10} fill="#ffffff" />
            </button>
          )}

          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            title="Iniciar otro timer en paralelo"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '22px',
              height: '22px',
              borderRadius: '6px',
              border: '1px solid #bbf7d0',
              backgroundColor: '#ffffff',
              color: '#166534',
              cursor: 'pointer'
            }}
          >
            <Plus size={12} />
          </button>
        </div>
      )}

      {open && (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 8px)',
            right: 0,
            width: '330px',
            backgroundColor: '#ffffff',
            borderRadius: '12px',
            border: '1px solid #e2e8f0',
            boxShadow: '0 16px 40px rgba(15, 23, 42, 0.18)',
            zIndex: 1100,
            padding: '0.9rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.85rem'
          }}
        >
          {/* Active Timers List */}
          {myActiveTimers.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
              <div style={{ fontSize: '0.72rem', fontWeight: 800, color: '#475569', textTransform: 'uppercase' }}>
                En marcha ({myActiveTimers.length})
              </div>
              {myActiveTimers.map((t) => {
                const elapsed = Math.max(0, nowMs - new Date(t.startedAt).getTime());
                return (
                  <div
                    key={t.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.5rem',
                      padding: '0.5rem 0.6rem',
                      borderRadius: '8px',
                      backgroundColor: '#f0fdf4',
                      border: '1px solid #bbf7d0'
                    }}
                  >
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#0f172a', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {t.projectName}
                      </div>
                      {(t.note || t.subSection) && (
                        <div style={{ fontSize: '0.7rem', color: '#475569', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {[t.subSection, t.note].filter(Boolean).join(' · ')}
                        </div>
                      )}
                    </div>
                    <span style={{ fontSize: '0.78rem', fontWeight: 800, color: '#166534', fontVariantNumeric: 'tabular-nums' }}>
                      {formatElapsedClock(elapsed)}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => handleStop(t, e)}
                      title="Parar y guardar"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        width: '26px',
                        height: '26px',
                        borderRadius: '6px',
                        border: 'none',
                        backgroundColor: '#dc2626',
                        color: '#ffffff',
                        cursor: 'pointer'
                      }}
                    >
                      <Square size={11} fill="#ffffff" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => handleDiscard(t, e)}
                      title="Descartar sin guardar"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        width: '24px',
                        height: '24px',
                        borderRadius: '6px',
                        border: '1px solid #e2e8f0',
                        backgroundColor: '#ffffff',
                        color: '#64748b',
                        cursor: 'pointer'
                      }}
                    >
                      <Trash2 size={11} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* Start New Timer Form */}
          <form onSubmit={handleStart} style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#475569', textTransform: 'uppercase' }}>
                {myActiveTimers.length > 0 ? 'Iniciar otro timer' : 'Nuevo timer'}
              </span>
              <button
                type="button"
                onClick={() => {
                  setCustomProjectMode((v) => !v);
                  if (!customProjectMode) setProjectName('');
                  else if (companies.length > 0) setProjectName(companies[0]);
                }}
                style={{
                  border: 'none',
                  background: 'transparent',
                  color: '#2563eb',
                  fontSize: '0.7rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  padding: 0
                }}
              >
                {customProjectMode ? 'Usar lista' : '+ Otro proyecto'}
              </button>
            </div>

            {customProjectMode || companies.length === 0 ? (
              <input
                type="text"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                placeholder="Nombre del proyecto..."
                required
                style={{
                  width: '100%',
                  padding: '0.42rem 0.6rem',
                  borderRadius: '7px',
                  border: '1px solid #cbd5e1',
                  fontSize: '0.8rem',
                  boxSizing: 'border-box'
                }}
              />
            ) : (
              <select
                value={companies.includes(projectName) ? projectName : ''}
                onChange={(e) => setProjectName(e.target.value)}
                required
                style={{
                  width: '100%',
                  padding: '0.42rem 0.6rem',
                  borderRadius: '7px',
                  border: '1px solid #cbd5e1',
                  fontSize: '0.8rem',
                  backgroundColor: '#ffffff',
                  boxSizing: 'border-box'
                }}
              >
                {companies.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.45rem' }}>
              <input
                type="text"
                value={subSection}
                onChange={(e) => setSubSection(e.target.value)}
                placeholder="Subsección"
                style={{
                  width: '100%',
                  padding: '0.4rem 0.55rem',
                  borderRadius: '7px',
                  border: '1px solid #cbd5e1',
                  fontSize: '0.76rem',
                  boxSizing: 'border-box'
                }}
              />
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Ref / Nota (ej: JIRA-12)"
                style={{
                  width: '100%',
                  padding: '0.4rem 0.55rem',
                  borderRadius: '7px',
                  border: '1px solid #cbd5e1',
                  fontSize: '0.76rem',
                  boxSizing: 'border-box'
                }}
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                width: '100%',
                padding: '0.48rem',
                borderRadius: '8px',
                border: 'none',
                backgroundColor: '#2563eb',
                color: '#ffffff',
                fontSize: '0.8rem',
                fontWeight: 700,
                cursor: submitting ? 'wait' : 'pointer'
              }}
            >
              <Play size={13} fill="#ffffff" />
              <span>{submitting ? 'Iniciando...' : 'Start Timer'}</span>
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
