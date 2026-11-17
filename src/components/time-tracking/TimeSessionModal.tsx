import React, { useEffect, useMemo, useState } from 'react';
import { X, Clock, Save, Calendar } from 'lucide-react';
import { TimeSession } from '../../types/timeSession';
import { ticketService } from '../../services/ticketService';
import { formatMetricValue } from '../../utils/inReviewTimeUtils';

interface TimeSessionModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingSession?: TimeSession | null;
  defaultProject?: string;
  onSaveManual: (data: {
    projectName: string;
    subSection?: string;
    note?: string;
    startedAt: string;
    endedAt: string;
  }) => Promise<void>;
  onUpdateSession?: (
    sessionId: string,
    patch: {
      projectName: string;
      subSection?: string;
      note?: string;
      startedAt: string;
      endedAt?: string;
    }
  ) => Promise<void>;
}

function toLocalDateInput(iso?: string): string {
  const d = iso ? new Date(iso) : new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function toLocalTimeInput(iso?: string): string {
  const d = iso ? new Date(iso) : new Date();
  const h = String(d.getHours()).padStart(2, '0');
  const m = String(d.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

export const TimeSessionModal: React.FC<TimeSessionModalProps> = ({
  isOpen,
  onClose,
  editingSession,
  defaultProject,
  onSaveManual,
  onUpdateSession
}) => {
  const [companies, setCompanies] = useState<string[]>([]);
  const [projectName, setProjectName] = useState('');
  const [customProjectMode, setCustomProjectMode] = useState(false);
  const [subSection, setSubSection] = useState('');
  const [note, setNote] = useState('');
  const [startDate, setStartDate] = useState(() => toLocalDateInput());
  const [startTime, setStartTime] = useState(() => {
    const d = new Date(Date.now() - 60 * 60 * 1000);
    return toLocalTimeInput(d.toISOString());
  });
  const [endDate, setEndDate] = useState(() => toLocalDateInput());
  const [endTime, setEndTime] = useState(() => toLocalTimeInput());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    ticketService.getCompanies().then((list) => {
      setCompanies(list);
      if (!editingSession && !projectName && !defaultProject && list.length > 0) {
        setProjectName(list[0]);
      }
    });
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    if (editingSession) {
      setProjectName(editingSession.projectName);
      setCustomProjectMode(false);
      setSubSection(editingSession.subSection || '');
      setNote(editingSession.note || '');
      setStartDate(toLocalDateInput(editingSession.startedAt));
      setStartTime(toLocalTimeInput(editingSession.startedAt));
      if (editingSession.endedAt) {
        setEndDate(toLocalDateInput(editingSession.endedAt));
        setEndTime(toLocalTimeInput(editingSession.endedAt));
      } else {
        setEndDate(toLocalDateInput());
        setEndTime(toLocalTimeInput());
      }
    } else {
      const now = new Date();
      const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);
      setProjectName(defaultProject && defaultProject !== 'ALL' ? defaultProject : companies[0] || '');
      setCustomProjectMode(false);
      setSubSection('Ticketing externo');
      setNote('');
      setStartDate(toLocalDateInput(oneHourAgo.toISOString()));
      setStartTime(toLocalTimeInput(oneHourAgo.toISOString()));
      setEndDate(toLocalDateInput(now.toISOString()));
      setEndTime(toLocalTimeInput(now.toISOString()));
    }
  }, [isOpen, editingSession, defaultProject]);

  const parsedRange = useMemo(() => {
    if (!startDate || !startTime || !endDate || !endTime) return null;
    const s = new Date(`${startDate}T${startTime}:00`);
    const e = new Date(`${endDate}T${endTime}:00`);
    if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) return null;
    return { startMs: s.getTime(), endMs: e.getTime(), startIso: s.toISOString(), endIso: e.toISOString() };
  }, [startDate, startTime, endDate, endTime]);

  if (!isOpen) return null;

  const durationMs = parsedRange ? parsedRange.endMs - parsedRange.startMs : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanProject = projectName.trim();
    if (!cleanProject) {
      setError('Selecciona o escribe un proyecto.');
      return;
    }

    if (!parsedRange || parsedRange.endMs <= parsedRange.startMs) {
      setError('La fecha/hora de fin debe ser posterior a la de inicio.');
      return;
    }

    try {
      setSaving(true);
      if (editingSession && onUpdateSession) {
        await onUpdateSession(editingSession.id, {
          projectName: cleanProject,
          subSection: subSection.trim() || undefined,
          note: note.trim() || undefined,
          startedAt: parsedRange.startIso,
          endedAt: parsedRange.endIso
        });
      } else {
        await onSaveManual({
          projectName: cleanProject,
          subSection: subSection.trim() || undefined,
          note: note.trim() || undefined,
          startedAt: parsedRange.startIso,
          endedAt: parsedRange.endIso
        });
      }
      onClose();
    } catch (err) {
      console.error(err);
      setError('No se pudo guardar la sesión de tiempo.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1200,
        backgroundColor: 'rgba(15, 23, 42, 0.5)',
        backdropFilter: 'blur(2px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1rem'
      }}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: '480px',
          backgroundColor: '#ffffff',
          borderRadius: '14px',
          boxShadow: '0 20px 50px rgba(15, 23, 42, 0.25)',
          border: '1px solid #e2e8f0',
          overflow: 'hidden'
        }}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '1rem 1.25rem',
            borderBottom: '1px solid #e2e8f0',
            backgroundColor: '#f8fafc'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Clock size={18} color="#2563eb" />
            <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, color: '#0f172a' }}>
              {editingSession ? 'Editar Sesión de Tiempo' : 'Añadir Horas Manuales'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{
              border: 'none',
              background: 'transparent',
              cursor: 'pointer',
              color: '#64748b',
              padding: '4px',
              display: 'flex'
            }}
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
          {/* Proyecto */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.3rem' }}>
              <label style={{ fontSize: '0.78rem', fontWeight: 700, color: '#334155' }}>
                Proyecto *
              </label>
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
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  padding: 0
                }}
              >
                {customProjectMode ? 'Elegir de la lista' : '+ Escribir otro proyecto'}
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
                  padding: '0.5rem 0.7rem',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  fontSize: '0.85rem',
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
                  padding: '0.5rem 0.7rem',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  fontSize: '0.85rem',
                  backgroundColor: '#ffffff',
                  boxSizing: 'border-box'
                }}
              >
                {!companies.includes(projectName) && projectName && (
                  <option value={projectName}>{projectName}</option>
                )}
                {companies.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Subsección + Nota */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '0.3rem' }}>
                Subsección
              </label>
              <input
                type="text"
                value={subSection}
                onChange={(e) => setSubSection(e.target.value)}
                placeholder="Ej: Ticketing externo"
                style={{
                  width: '100%',
                  padding: '0.5rem 0.7rem',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  fontSize: '0.82rem',
                  boxSizing: 'border-box'
                }}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '0.3rem' }}>
                Referencia / Nota
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Ej: JIRA-412 Fix login"
                style={{
                  width: '100%',
                  padding: '0.5rem 0.7rem',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  fontSize: '0.82rem',
                  boxSizing: 'border-box'
                }}
              />
            </div>
          </div>

          {/* Inicio y Fin */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
            <div>
              <label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '0.3rem' }}>
                <Calendar size={13} color="#64748b" />
                Inicio *
              </label>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  required
                  style={{
                    width: '100%',
                    padding: '0.45rem 0.6rem',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    fontSize: '0.82rem',
                    boxSizing: 'border-box'
                  }}
                />
                <input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  required
                  style={{
                    width: '100%',
                    padding: '0.45rem 0.6rem',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    fontSize: '0.82rem',
                    boxSizing: 'border-box'
                  }}
                />
              </div>
            </div>

            <div>
              <label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '0.3rem' }}>
                <Calendar size={13} color="#64748b" />
                Fin *
              </label>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  required
                  style={{
                    width: '100%',
                    padding: '0.45rem 0.6rem',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    fontSize: '0.82rem',
                    boxSizing: 'border-box'
                  }}
                />
                <input
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  required
                  style={{
                    width: '100%',
                    padding: '0.45rem 0.6rem',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    fontSize: '0.82rem',
                    boxSizing: 'border-box'
                  }}
                />
              </div>
            </div>
          </div>

          {/* Preview duración */}
          <div
            style={{
              padding: '0.55rem 0.75rem',
              borderRadius: '8px',
              backgroundColor: durationMs > 0 ? '#eff6ff' : '#fef2f2',
              border: `1px solid ${durationMs > 0 ? '#bfdbfe' : '#fecaca'}`,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              fontSize: '0.8rem',
              fontWeight: 700,
              color: durationMs > 0 ? '#1d4ed8' : '#dc2626'
            }}
          >
            <span>Duración calculada</span>
            <span>{durationMs > 0 ? formatMetricValue(durationMs, 'hours', 50) : 'Rango inválido'}</span>
          </div>

          {error && (
            <div style={{ fontSize: '0.78rem', fontWeight: 600, color: '#dc2626' }}>
              {error}
            </div>
          )}

          {/* Actions */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem', marginTop: '0.25rem' }}>
            <button
              type="button"
              onClick={onClose}
              style={{
                padding: '0.5rem 0.9rem',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                backgroundColor: '#ffffff',
                color: '#475569',
                fontSize: '0.82rem',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving || durationMs <= 0}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '0.5rem 1rem',
                borderRadius: '8px',
                border: 'none',
                backgroundColor: '#2563eb',
                color: '#ffffff',
                fontSize: '0.82rem',
                fontWeight: 700,
                cursor: saving || durationMs <= 0 ? 'not-allowed' : 'pointer',
                opacity: saving || durationMs <= 0 ? 0.6 : 1
              }}
            >
              <Save size={14} />
              <span>{saving ? 'Guardando...' : 'Guardar'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
