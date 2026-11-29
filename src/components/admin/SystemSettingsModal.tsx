import React, { useState, useEffect } from 'react';
import {
  Sliders,
  X,
  Clock,
  Save,
  CheckCircle2,
  AlertCircle,
  Shield,
  Video,
  Sparkles,
  RotateCcw,
  Euro,
  History
} from 'lucide-react';
import { systemSettingsService } from '../../services/systemSettingsService';
import { ticketService } from '../../services/ticketService';
import {
  SystemSettings,
  DEFAULT_SYSTEM_SETTINGS,
  DEFAULT_COPY_PROMPT_PREFIX,
  isUserSystemAdmin,
  SYSTEM_ADMIN_EMAILS
} from '../../types/systemConfig';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

interface SystemSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const PRESET_DURATIONS = [
  { label: '30 seg', value: 30 },
  { label: '60 seg (1 min)', value: 60 },
  { label: '120 seg (2 min)', value: 120, badge: 'Recomendado' },
  { label: '180 seg (3 min)', value: 180 },
  { label: '300 seg (5 min)', value: 300 }
];

export const SystemSettingsModal: React.FC<SystemSettingsModalProps> = ({
  isOpen,
  onClose
}) => {
  const { currentUser } = useAuth();
  const { toast } = useToast();

  const [settings, setSettings] = useState<SystemSettings>(DEFAULT_SYSTEM_SETTINGS);
  const [durationInput, setDurationInput] = useState<number>(120);
  const [promptInput, setPromptInput] = useState<string>(DEFAULT_COPY_PROMPT_PREFIX);
  const [hourlyRateInput, setHourlyRateInput] = useState<number>(50);
  const [saving, setSaving] = useState(false);
  const [backfilling, setBackfilling] = useState(false);
  const [backfillProgress, setBackfillProgress] = useState<{ done: number; total: number } | null>(null);
  const [backfillResult, setBackfillResult] = useState<string | null>(null);

  const canEdit = currentUser?.role === 'owner' || currentUser?.role === 'tech' || isUserSystemAdmin(currentUser?.email);

  useEffect(() => {
    if (!isOpen) return;
    const unsub = systemSettingsService.subscribeSettings((data) => {
      setSettings(data);
      setDurationInput(data.videoMaxDurationSeconds || 120);
      setPromptInput(data.copyPromptPrefix ?? DEFAULT_COPY_PROMPT_PREFIX);
      setHourlyRateInput(typeof data.hourlyRateEur === 'number' ? data.hourlyRateEur : 50);
    });
    return () => unsub();
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) {
      toast.error('No tienes permisos de desarrollador o administrador para cambiar este ajuste.');
      return;
    }

    const val = Number(durationInput);
    if (isNaN(val) || val < 10 || val > 600) {
      toast.warning('Por favor ingresa una duración válida entre 10 y 600 segundos.');
      return;
    }

    const rateVal = Number(hourlyRateInput);
    if (isNaN(rateVal) || rateVal < 0) {
      toast.warning('Por favor ingresa una tarifa por hora válida (0 o mayor).');
      return;
    }

    try {
      setSaving(true);
      await systemSettingsService.updateSettings(
        {
          videoMaxDurationSeconds: val,
          copyPromptPrefix: promptInput.trim(),
          hourlyRateEur: rateVal
        },
        currentUser?.email || undefined
      );
      toast.success(
        'Configuración del sistema y prompt de análisis actualizados correctamente.',
        'Configuración guardada'
      );
      onClose();
    } catch (err: any) {
      console.error('Error guardando configuración:', err);
      toast.error('Error al guardar la configuración en la base de datos.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.65)',
        backdropFilter: 'blur(4px)',
        zIndex: 9999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1rem',
        animation: 'fadeIn 0.15s ease-out'
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        style={{
          backgroundColor: '#ffffff',
          borderRadius: '16px',
          width: '100%',
          maxWidth: '620px',
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
          border: '1px solid #e2e8f0',
          overflow: 'hidden'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          style={{
            padding: '1.25rem 1.5rem',
            borderBottom: '1px solid #e2e8f0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: 'linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
            <div
              style={{
                width: '42px',
                height: '42px',
                borderRadius: '10px',
                backgroundColor: '#0284c7',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 4px 6px -1px rgba(2, 132, 199, 0.3)'
              }}
            >
              <Sliders size={22} />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <h2 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 800, color: '#0f172a' }}>
                  Configuración del Sistema
                </h2>
                <span
                  style={{
                    fontSize: '0.7rem',
                    fontWeight: 700,
                    padding: '0.15rem 0.5rem',
                    borderRadius: '9999px',
                    backgroundColor: '#e0f2fe',
                    color: '#0369a1',
                    border: '1px solid #bae6fd'
                  }}
                >
                  Firebase
                </span>
              </div>
              <p style={{ margin: '2px 0 0 0', fontSize: '0.8rem', color: '#64748b' }}>
                Ajustes globales de Ticketator (prompts para LLM y duración de vídeo)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              color: '#64748b',
              padding: '0.5rem',
              borderRadius: '8px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'background-color 0.15s ease'
            }}
            onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#e2e8f0')}
            onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
          >
            <X size={20} />
          </button>
        </div>

        {/* Body Form */}
        <form
          onSubmit={handleSave}
          style={{
            padding: '1.5rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '1.25rem',
            overflowY: 'auto'
          }}
        >
          {/* Admin Badges & Info */}
          <div
            style={{
              padding: '0.75rem 1rem',
              backgroundColor: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: '10px'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
              <Shield size={15} color="#0284c7" />
              <span>Acceso de edición para desarrolladores y administradores:</span>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
              {SYSTEM_ADMIN_EMAILS.map((adminEmail) => (
                <span
                  key={adminEmail}
                  style={{
                    fontSize: '0.72rem',
                    fontFamily: 'monospace',
                    padding: '0.2rem 0.5rem',
                    borderRadius: '6px',
                    backgroundColor: '#e0f2fe',
                    color: '#0369a1',
                    border: '1px solid #bae6fd',
                    fontWeight: 600
                  }}
                >
                  {adminEmail}
                </span>
              ))}
            </div>
          </div>

          {/* Prompt de análisis para copiar texto */}
          <div
            style={{
              padding: '1rem',
              backgroundColor: '#f0f9ff',
              border: '1px solid #bae6fd',
              borderRadius: '10px',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.6rem'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.85rem', fontWeight: 800, color: '#0369a1' }}>
                <Sparkles size={16} color="#0284c7" />
                <span>Prompt al copiar texto para análisis (LLM)</span>
              </label>

              <button
                type="button"
                disabled={!canEdit}
                onClick={() => setPromptInput(DEFAULT_COPY_PROMPT_PREFIX)}
                title="Restablecer prompt inicial por defecto"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  background: 'none',
                  border: 'none',
                  color: '#0284c7',
                  fontSize: '0.72rem',
                  fontWeight: 600,
                  cursor: canEdit ? 'pointer' : 'not-allowed',
                  padding: '2px 6px',
                  borderRadius: '4px'
                }}
              >
                <RotateCcw size={12} />
                <span>Restablecer por defecto</span>
              </button>
            </div>

            <p style={{ margin: 0, fontSize: '0.76rem', color: '#0c4a6e', lineHeight: 1.4 }}>
              Este texto se añade automáticamente antes de la descripción o transcripción al presionar el botón <b>Copiar</b> en el ticket, ideal para pegarlo en tu asistente de IA y afinar el análisis.
            </p>

            <textarea
              rows={3}
              disabled={!canEdit}
              value={promptInput}
              onChange={(e) => setPromptInput(e.target.value)}
              placeholder="Escribe el prompt aquí..."
              style={{
                width: '100%',
                padding: '0.65rem 0.85rem',
                fontSize: '0.85rem',
                fontWeight: 500,
                borderRadius: '8px',
                border: '1px solid #7dd3fc',
                color: '#0f172a',
                outline: 'none',
                backgroundColor: canEdit ? '#ffffff' : '#f8fafc',
                resize: 'vertical',
                lineHeight: 1.45,
                boxShadow: '0 1px 2px rgba(0,0,0,0.03)'
              }}
            />

            <div style={{ fontSize: '0.7rem', color: '#0284c7', fontStyle: 'italic' }}>
              Nota: Tras este texto se agregará automáticamente un separador <code>---</code> antes de la transcripción.
            </div>
          </div>

          {/* Sección de Video: Preset Buttons */}
          <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '0.5rem' }}>
              <Video size={16} color="#0284c7" />
              <label style={{ fontSize: '0.85rem', fontWeight: 800, color: '#1e293b' }}>
                Duración máxima de grabación de pantalla:
              </label>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.75rem' }}>
              {PRESET_DURATIONS.map((preset) => {
                const isSelected = durationInput === preset.value;
                return (
                  <button
                    key={preset.value}
                    type="button"
                    disabled={!canEdit}
                    onClick={() => setDurationInput(preset.value)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      padding: '0.45rem 0.75rem',
                      borderRadius: '8px',
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      cursor: canEdit ? 'pointer' : 'not-allowed',
                      border: isSelected ? '2px solid #0284c7' : '1px solid #cbd5e1',
                      backgroundColor: isSelected ? '#eff6ff' : '#ffffff',
                      color: isSelected ? '#0284c7' : '#334155',
                      boxShadow: isSelected ? '0 2px 4px rgba(2, 132, 199, 0.15)' : 'none',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <Clock size={13} />
                    <span>{preset.label}</span>
                    {preset.badge && (
                      <span
                        style={{
                          fontSize: '0.65rem',
                          backgroundColor: '#dcfce7',
                          color: '#15803d',
                          padding: '1px 5px',
                          borderRadius: '10px',
                          fontWeight: 800
                        }}
                      >
                        {preset.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <input
                type="number"
                min={10}
                max={600}
                step={5}
                disabled={!canEdit}
                value={durationInput}
                onChange={(e) => setDurationInput(Number(e.target.value))}
                style={{
                  width: '100px',
                  padding: '0.5rem 0.75rem',
                  fontSize: '0.9rem',
                  fontWeight: 700,
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  color: '#0f172a',
                  outline: 'none',
                  backgroundColor: canEdit ? '#ffffff' : '#f1f5f9'
                }}
              />
              <span style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 600 }}>
                segundos ({Math.floor(durationInput / 60)}m {durationInput % 60}s)
              </span>
            </div>
          </div>

          {/* Tarifa por hora y reconstrucción histórica */}
          <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: '1rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '0.2rem' }}>
                  <Euro size={16} color="#059669" />
                  <label style={{ fontSize: '0.85rem', fontWeight: 800, color: '#1e293b' }}>
                    Precio / hora de desarrollo (€):
                  </label>
                </div>
                <p style={{ margin: 0, fontSize: '0.75rem', color: '#64748b' }}>
                  Se usa en el panel de Control de Horas para calcular el coste estimado por proyecto.
                </p>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <input
                  type="number"
                  min={0}
                  step={1}
                  disabled={!canEdit}
                  value={hourlyRateInput}
                  onChange={(e) => setHourlyRateInput(Number(e.target.value))}
                  style={{
                    width: '96px',
                    padding: '0.45rem 0.65rem',
                    fontSize: '0.9rem',
                    fontWeight: 700,
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    color: '#0f172a',
                    backgroundColor: canEdit ? '#ffffff' : '#f1f5f9'
                  }}
                />
                <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#475569' }}>€/h</span>
              </div>
            </div>

            <div
              style={{
                padding: '0.85rem 1rem',
                backgroundColor: '#f8fafc',
                border: '1px solid #e2e8f0',
                borderRadius: '10px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '0.75rem'
              }}
            >
              <div style={{ flex: '1 1 240px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.82rem', fontWeight: 800, color: '#1e293b' }}>
                  <History size={15} color="#7c3aed" />
                  <span>Consolidar histórico "In Review"</span>
                </div>
                <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.73rem', color: '#64748b', lineHeight: 1.35 }}>
                  Reconstruye los tramos pasados desde el historial de estados (cortando períodos &gt; 3h a 3h) y los guarda en cada ticket.
                </p>
                {backfillResult && (
                  <p style={{ margin: '0.35rem 0 0 0', fontSize: '0.74rem', fontWeight: 700, color: '#059669' }}>
                    {backfillResult}
                  </p>
                )}
              </div>
              <button
                type="button"
                disabled={!canEdit || backfilling}
                onClick={async () => {
                  try {
                    setBackfilling(true);
                    setBackfillResult(null);
                    setBackfillProgress(null);
                    const res = await ticketService.backfillHistoricalInReviewSegments({
                      force: true,
                      onProgress: (done, total) => setBackfillProgress({ done, total })
                    });
                    const msg = `Consolidados ${res.updated} tickets (${res.cappedCount} tramos >3h cortados).`;
                    setBackfillResult(msg);
                    toast.success(msg, 'Histórico consolidado');
                  } catch (err) {
                    console.error('Error en backfill:', err);
                    toast.error('No se pudo consolidar el histórico.');
                  } finally {
                    setBackfilling(false);
                  }
                }}
                style={{
                  padding: '0.45rem 0.85rem',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  borderRadius: '8px',
                  border: '1px solid #c4b5fd',
                  backgroundColor: '#f5f3ff',
                  color: '#6d28d9',
                  cursor: !canEdit || backfilling ? 'not-allowed' : 'pointer'
                }}
              >
                {backfilling
                  ? backfillProgress
                    ? `Procesando ${backfillProgress.done}/${backfillProgress.total}...`
                    : 'Procesando...'
                  : 'Reconstruir histórico'}
              </button>
            </div>
          </div>

          {settings.updatedAt && (
            <div style={{ fontSize: '0.73rem', color: '#94a3b8', fontStyle: 'italic' }}>
              Última modificación guardada: {new Date(settings.updatedAt).toLocaleString()} por {settings.updatedBy || 'admin'}
            </div>
          )}

          {/* Footer Actions */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', paddingTop: '0.75rem', borderTop: '1px solid #e2e8f0' }}>
            <button
              type="button"
              onClick={onClose}
              style={{
                padding: '0.55rem 1.15rem',
                fontSize: '0.85rem',
                fontWeight: 600,
                color: '#475569',
                backgroundColor: '#ffffff',
                border: '1px solid #cbd5e1',
                borderRadius: '8px',
                cursor: 'pointer'
              }}
            >
              Cancelar
            </button>
            {canEdit && (
              <button
                type="submit"
                disabled={saving}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                  padding: '0.55rem 1.25rem',
                  fontSize: '0.85rem',
                  fontWeight: 700,
                  color: '#ffffff',
                  backgroundColor: '#0284c7',
                  border: 'none',
                  borderRadius: '8px',
                  cursor: saving ? 'wait' : 'pointer',
                  boxShadow: '0 4px 6px -1px rgba(2, 132, 199, 0.25)'
                }}
              >
                <Save size={15} />
                <span>{saving ? 'Guardando...' : 'Guardar Ajustes'}</span>
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};
