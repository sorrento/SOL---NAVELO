import React, { useState, useEffect } from 'react';
import {
  Sliders,
  X,
  Clock,
  Save,
  CheckCircle2,
  AlertCircle,
  Shield,
  Video
} from 'lucide-react';
import { systemSettingsService } from '../../services/systemSettingsService';
import { SystemSettings, DEFAULT_SYSTEM_SETTINGS, isUserSystemAdmin, SYSTEM_ADMIN_EMAILS } from '../../types/systemConfig';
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
  const [saving, setSaving] = useState(false);

  const canEdit = isUserSystemAdmin(currentUser?.email);

  useEffect(() => {
    if (!isOpen) return;
    const unsub = systemSettingsService.subscribeSettings((data) => {
      setSettings(data);
      setDurationInput(data.videoMaxDurationSeconds || 120);
    });
    return () => unsub();
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) {
      toast.error('No tienes permisos de administrador para cambiar este ajuste.');
      return;
    }

    const val = Number(durationInput);
    if (isNaN(val) || val < 10 || val > 600) {
      toast.warning('Por favor ingresa una duración válida entre 10 y 600 segundos.');
      return;
    }

    try {
      setSaving(true);
      await systemSettingsService.updateVideoMaxDuration(val, currentUser?.email || undefined);
      toast.success(
        `Tiempo máximo de grabación de vídeo actualizado a ${val} segundos.`,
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
          maxWidth: '560px',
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
              <Video size={22} />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <h2 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 800, color: '#0f172a' }}>
                  Configuración de Vídeo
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
                  Sistema
                </span>
              </div>
              <p style={{ margin: '2px 0 0 0', fontSize: '0.8rem', color: '#64748b' }}>
                Ajuste global del tiempo de grabación de pantalla para tickets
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
        <form onSubmit={handleSave} style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {/* Admin Badges & Info */}
          <div
            style={{
              padding: '0.85rem 1rem',
              backgroundColor: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: '10px'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem', fontWeight: 700, color: '#334155', marginBottom: '0.4rem' }}>
              <Shield size={15} color="#0284c7" />
              <span>Administradores con permiso de configuración:</span>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
              {SYSTEM_ADMIN_EMAILS.map((adminEmail) => (
                <span
                  key={adminEmail}
                  style={{
                    fontSize: '0.75rem',
                    fontFamily: 'monospace',
                    padding: '0.2rem 0.55rem',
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

          {/* Preset Buttons */}
          <div>
            <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, color: '#1e293b', marginBottom: '0.5rem' }}>
              Preajustes rápidos:
            </label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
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
                      padding: '0.5rem 0.85rem',
                      borderRadius: '8px',
                      fontSize: '0.8rem',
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
          </div>

          {/* Numeric Input */}
          <div>
            <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, color: '#1e293b', marginBottom: '0.4rem' }}>
              Duración personalizada (segundos):
            </label>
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
                  width: '120px',
                  padding: '0.6rem 0.85rem',
                  fontSize: '1rem',
                  fontWeight: 700,
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  color: '#0f172a',
                  outline: 'none',
                  backgroundColor: canEdit ? '#ffffff' : '#f1f5f9'
                }}
              />
              <span style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 600 }}>
                segundos ({Math.floor(durationInput / 60)}m {durationInput % 60}s)
              </span>
            </div>
            <p style={{ margin: '0.4rem 0 0 0', fontSize: '0.75rem', color: '#64748b' }}>
              Mínimo 10 segundos, máximo 600 segundos (10 minutos).
            </p>
          </div>

          {settings.updatedAt && (
            <div style={{ fontSize: '0.75rem', color: '#94a3b8', fontStyle: 'italic' }}>
              Última modificación: {new Date(settings.updatedAt).toLocaleString()} por {settings.updatedBy || 'admin'}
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
                <span>{saving ? 'Guardando...' : 'Guardar Ajuste'}</span>
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};
