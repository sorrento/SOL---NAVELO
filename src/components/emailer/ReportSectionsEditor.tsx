import React from 'react';
import {
  EmailerReportSections,
  EmailerStatusLight,
  EmailerStatusBullet,
  EmailerExpectedAction,
  ProjectMilestone,
  MilestoneStatus,
  DelayOwnerType
} from '../../types/emailer';
import { Plus, Trash2, AlertCircle, CheckCircle, Clock, FileEdit, Sparkles, Milestone } from 'lucide-react';

interface ReportSectionsEditorProps {
  sections: EmailerReportSections;
  onChange: (updated: EmailerReportSections) => void;
  companyName: string;
}

export const ReportSectionsEditor: React.FC<ReportSectionsEditorProps> = ({
  sections,
  onChange,
  companyName
}) => {
  // Helpers to update individual fields
  const handleStatusLightChange = (light: EmailerStatusLight) => {
    let defaultMsg = 'Todo OK';
    if (light === 'yellow') defaultMsg = 'Poner atención';
    if (light === 'red') defaultMsg = 'Atención requerida';

    onChange({
      ...sections,
      statusLight: light,
      statusMessage: defaultMsg,
      subject: `[Reporte NPR] [${light.toUpperCase()}] ${defaultMsg} - ${companyName}`
    });
  };

  // Milestones Timeline
  const handleAddMilestone = () => {
    const newM: ProjectMilestone = {
      id: `ms_${Date.now()}`,
      title: `Hito ${(sections.milestones?.length || 0) + 1}: `,
      targetDate: 'Semana X',
      status: 'pending'
    };
    onChange({
      ...sections,
      milestones: [...(sections.milestones || []), newM]
    });
  };

  const handleUpdateMilestone = (index: number, updated: Partial<ProjectMilestone>) => {
    const list = [...(sections.milestones || [])];
    list[index] = { ...list[index], ...updated };
    onChange({
      ...sections,
      milestones: list
    });
  };

  const handleRemoveMilestone = (index: number) => {
    const list = (sections.milestones || []).filter((_, i) => i !== index);
    onChange({
      ...sections,
      milestones: list
    });
  };

  // Status Bullets
  const handleBulletChange = (index: number, field: keyof EmailerStatusBullet, val: string) => {
    const next = [...sections.statusBullets];
    next[index] = { ...next[index], [field]: val };
    onChange({ ...sections, statusBullets: next });
  };

  const handleAddBullet = () => {
    onChange({
      ...sections,
      statusBullets: [...sections.statusBullets, { title: 'Nuevo hito', description: 'Detalle del avance' }]
    });
  };

  const handleRemoveBullet = (index: number) => {
    onChange({
      ...sections,
      statusBullets: sections.statusBullets.filter((_, i) => i !== index)
    });
  };

  // Expected Actions
  const handleActionChange = (index: number, field: keyof EmailerExpectedAction, val: string) => {
    const next = [...sections.expectedActions];
    next[index] = { ...next[index], [field]: val };
    onChange({ ...sections, expectedActions: next });
  };

  const handleAddAction = () => {
    onChange({
      ...sections,
      expectedActions: [...sections.expectedActions, { action: 'Nueva tarea requerida', dueDate: 'Próxima semana' }]
    });
  };

  const handleRemoveAction = (index: number) => {
    onChange({
      ...sections,
      expectedActions: sections.expectedActions.filter((_, i) => i !== index)
    });
  };

  // String arrays: Blockers, PastWeek, NextWeek, Deviations
  const handleListChange = (key: 'blockers' | 'pastWeekWork' | 'nextWeekWork' | 'scheduleDeviations', index: number, val: string) => {
    const next = [...sections[key]];
    next[index] = val;
    onChange({ ...sections, [key]: next });
  };

  const handleAddListItem = (key: 'blockers' | 'pastWeekWork' | 'nextWeekWork' | 'scheduleDeviations') => {
    onChange({ ...sections, [key]: [...sections[key], ''] });
  };

  const handleRemoveListItem = (key: 'blockers' | 'pastWeekWork' | 'nextWeekWork' | 'scheduleDeviations', index: number) => {
    onChange({ ...sections, [key]: sections[key].filter((_, i) => i !== index) });
  };

  const milestones = sections.milestones || [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* 1. Semáforo y Título */}
      <div style={{
        backgroundColor: '#ffffff',
        borderRadius: '12px',
        border: '1px solid #e2e8f0',
        padding: '1.25rem',
        boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.05)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
          <span style={{ fontSize: '0.85rem', fontWeight: 800, color: '#334155', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
            Estado y Semáforo del Reporte
          </span>

          {/* Traffic Light Selector */}
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button
              type="button"
              onClick={() => handleStatusLightChange('green')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '5px',
                padding: '0.35rem 0.75rem',
                borderRadius: '8px',
                fontSize: '0.78rem',
                fontWeight: 700,
                cursor: 'pointer',
                border: sections.statusLight === 'green' ? '2px solid #10b981' : '1px solid #e2e8f0',
                backgroundColor: sections.statusLight === 'green' ? '#ecfdf5' : '#ffffff',
                color: sections.statusLight === 'green' ? '#065f46' : '#64748b'
              }}
            >
              🟢 Verde (Todo OK)
            </button>

            <button
              type="button"
              onClick={() => handleStatusLightChange('yellow')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '5px',
                padding: '0.35rem 0.75rem',
                borderRadius: '8px',
                fontSize: '0.78rem',
                fontWeight: 700,
                cursor: 'pointer',
                border: sections.statusLight === 'yellow' ? '2px solid #f59e0b' : '1px solid #e2e8f0',
                backgroundColor: sections.statusLight === 'yellow' ? '#fffbeb' : '#ffffff',
                color: sections.statusLight === 'yellow' ? '#92400e' : '#64748b'
              }}
            >
              🟡 Amarillo (Atención)
            </button>

            <button
              type="button"
              onClick={() => handleStatusLightChange('red')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '5px',
                padding: '0.35rem 0.75rem',
                borderRadius: '8px',
                fontSize: '0.78rem',
                fontWeight: 700,
                cursor: 'pointer',
                border: sections.statusLight === 'red' ? '2px solid #ef4444' : '1px solid #e2e8f0',
                backgroundColor: sections.statusLight === 'red' ? '#fef2f2' : '#ffffff',
                color: sections.statusLight === 'red' ? '#991b1b' : '#64748b'
              }}
            >
              🔴 Rojo (Crítico)
            </button>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '0.75rem' }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#475569', marginBottom: '0.25rem' }}>
              Mensaje de Estado (Ej: Todo OK, Poner atención)
            </label>
            <input
              type="text"
              value={sections.statusMessage}
              onChange={(e) => onChange({ ...sections, statusMessage: e.target.value })}
              style={{
                width: '100%',
                padding: '0.5rem 0.75rem',
                borderRadius: '6px',
                border: '1px solid #cbd5e1',
                fontSize: '0.85rem'
              }}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#475569', marginBottom: '0.25rem' }}>
              Asunto del Correo (Estandarizado)
            </label>
            <input
              type="text"
              value={sections.subject}
              onChange={(e) => onChange({ ...sections, subject: e.target.value })}
              style={{
                width: '100%',
                padding: '0.5rem 0.75rem',
                borderRadius: '6px',
                border: '1px solid #cbd5e1',
                fontSize: '0.85rem'
              }}
            />
          </div>
        </div>
      </div>

      {/* 2. Timeline / Roadmap de Hitos del Proyecto */}
      <div style={{
        backgroundColor: '#ffffff',
        borderRadius: '12px',
        border: '1px solid #e2e8f0',
        padding: '1.25rem',
        boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.05)'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <Milestone size={18} color="#0284c7" />
            <div>
              <span style={{ fontSize: '0.85rem', fontWeight: 800, color: '#0f172a', textTransform: 'uppercase' }}>
                Timeline del Proyecto (Línea de Tiempo & Hitos)
              </span>
              <span style={{ fontSize: '0.72rem', color: '#64748b', display: 'block' }}>
                Si un tercero o cliente retrasa un hito, regístralo aquí con la nueva fecha y responsable.
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={handleAddMilestone}
            style={{
              padding: '0.35rem 0.75rem',
              backgroundColor: '#e0f2fe',
              color: '#0284c7',
              border: '1px solid #bae6fd',
              borderRadius: '6px',
              fontSize: '0.75rem',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '4px'
            }}
          >
            <Plus size={13} /> Añadir Hito
          </button>
        </div>

        {milestones.length === 0 ? (
          <div style={{ padding: '1rem', textAlign: 'center', color: '#94a3b8', fontSize: '0.8rem', backgroundColor: '#f8fafc', borderRadius: '8px' }}>
            No hay hitos en el timeline. Haz clic en <strong>+ Añadir Hito</strong> para armar el roadmap del proyecto.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {milestones.map((m, idx) => (
              <div
                key={m.id || idx}
                style={{
                  backgroundColor: m.status === 'delayed' ? '#fff5f5' : m.status === 'completed' ? '#f0fdf4' : '#f8fafc',
                  border: m.status === 'delayed' ? '1px solid #fca5a5' : '1px solid #e2e8f0',
                  borderRadius: '8px',
                  padding: '0.75rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.5rem'
                }}
              >
                <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 140px auto', gap: '0.5rem', alignItems: 'center' }}>
                  <input
                    type="text"
                    placeholder="Título de Hito (Ej: Hito 3: Conexión ERP)"
                    value={m.title}
                    onChange={(e) => handleUpdateMilestone(idx, { title: e.target.value })}
                    style={{
                      padding: '0.45rem 0.65rem',
                      borderRadius: '6px',
                      border: '1px solid #cbd5e1',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      backgroundColor: '#ffffff'
                    }}
                  />
                  <input
                    type="text"
                    placeholder="Fecha Original (Ej: Sem 8 - 15 Oct)"
                    value={m.targetDate}
                    onChange={(e) => handleUpdateMilestone(idx, { targetDate: e.target.value })}
                    style={{
                      padding: '0.45rem 0.65rem',
                      borderRadius: '6px',
                      border: '1px solid #cbd5e1',
                      fontSize: '0.8rem',
                      backgroundColor: '#ffffff'
                    }}
                  />
                  <select
                    value={m.status}
                    onChange={(e) => handleUpdateMilestone(idx, { status: e.target.value as MilestoneStatus })}
                    style={{
                      padding: '0.45rem 0.65rem',
                      borderRadius: '6px',
                      border: '1px solid #cbd5e1',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      backgroundColor: '#ffffff',
                      color: m.status === 'completed' ? '#166534' : m.status === 'delayed' ? '#991b1b' : '#1d4ed8'
                    }}
                  >
                    <option value="pending">⚪ Pendiente</option>
                    <option value="in_progress">🔵 En Curso</option>
                    <option value="completed">🟢 Completado</option>
                    <option value="delayed">🔴 Retrasado</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => handleRemoveMilestone(idx)}
                    style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', padding: '4px' }}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>

                {/* Sub-panel si el hito está retrasado */}
                {m.status === 'delayed' && (
                  <div style={{
                    backgroundColor: '#ffffff',
                    border: '1px dashed #fca5a5',
                    borderRadius: '6px',
                    padding: '0.6rem',
                    display: 'grid',
                    gridTemplateColumns: '1fr 140px 1.5fr',
                    gap: '0.5rem',
                    alignItems: 'center'
                  }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: 700, color: '#991b1b', marginBottom: '2px' }}>
                        Responsable del Retraso:
                      </label>
                      <select
                        value={m.delayOwner || 'third_party'}
                        onChange={(e) => handleUpdateMilestone(idx, { delayOwner: e.target.value as DelayOwnerType })}
                        style={{
                          width: '100%',
                          padding: '0.35rem 0.5rem',
                          borderRadius: '4px',
                          border: '1px solid #cbd5e1',
                          fontSize: '0.75rem',
                          fontWeight: 700
                        }}
                      >
                        <option value="third_party">🏢 Tercero (Proveedor Externo)</option>
                        <option value="client">👤 Cliente (Accesos / Datos)</option>
                        <option value="npr">⚙️ NPR Dev</option>
                      </select>
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: 700, color: '#991b1b', marginBottom: '2px' }}>
                        Nueva Fecha Estimada:
                      </label>
                      <input
                        type="text"
                        placeholder="Ej: Sem 10 (29 Oct)"
                        value={m.revisedDate || ''}
                        onChange={(e) => handleUpdateMilestone(idx, { revisedDate: e.target.value })}
                        style={{
                          width: '100%',
                          padding: '0.35rem 0.5rem',
                          borderRadius: '4px',
                          border: '1px solid #fca5a5',
                          fontSize: '0.75rem',
                          backgroundColor: '#fff5f5',
                          fontWeight: 700,
                          color: '#b91c1c'
                        }}
                      />
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: 700, color: '#991b1b', marginBottom: '2px' }}>
                        Nombre Tercero & Motivo:
                      </label>
                      <div style={{ display: 'flex', gap: '4px' }}>
                        {m.delayOwner === 'third_party' && (
                          <input
                            type="text"
                            placeholder="Nombre Tercero (ej: ERP Visual Trans)"
                            value={m.delayOwnerName || ''}
                            onChange={(e) => handleUpdateMilestone(idx, { delayOwnerName: e.target.value })}
                            style={{
                              width: '45%',
                              padding: '0.35rem 0.5rem',
                              borderRadius: '4px',
                              border: '1px solid #cbd5e1',
                              fontSize: '0.75rem'
                            }}
                          />
                        )}
                        <input
                          type="text"
                          placeholder="Motivo del bloqueo / demora..."
                          value={m.delayReason || ''}
                          onChange={(e) => handleUpdateMilestone(idx, { delayReason: e.target.value })}
                          style={{
                            flex: 1,
                            padding: '0.35rem 0.5rem',
                            borderRadius: '4px',
                            border: '1px solid #cbd5e1',
                            fontSize: '0.75rem'
                          }}
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 3. Abstract / Resumen */}
      <div style={{
        backgroundColor: '#ffffff',
        borderRadius: '12px',
        border: '1px solid #e2e8f0',
        padding: '1.25rem',
        boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.05)'
      }}>
        <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 800, color: '#0284c7', marginBottom: '0.35rem', textTransform: 'uppercase' }}>
          Abstract / Resumen Ejecutivo (1 Párrafo)
        </label>
        <textarea
          rows={3}
          value={sections.abstract}
          onChange={(e) => onChange({ ...sections, abstract: e.target.value })}
          placeholder="Resumen conciso para lectura en 15 segundos..."
          style={{
            width: '100%',
            padding: '0.75rem',
            borderRadius: '8px',
            border: '1px solid #cbd5e1',
            fontSize: '0.875rem',
            lineHeight: 1.5
          }}
        />
      </div>

      {/* 4. Status Bullets */}
      <div style={{
        backgroundColor: '#ffffff',
        borderRadius: '12px',
        border: '1px solid #e2e8f0',
        padding: '1.25rem',
        boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.05)'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
          <span style={{ fontSize: '0.85rem', fontWeight: 800, color: '#0f172a', textTransform: 'uppercase' }}>
            1. Status del Proyecto (Bullets Numerados con Título en Negrita)
          </span>
          <button
            type="button"
            onClick={handleAddBullet}
            style={{
              padding: '0.3rem 0.6rem',
              backgroundColor: '#f1f5f9',
              border: '1px solid #cbd5e1',
              borderRadius: '6px',
              fontSize: '0.75rem',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '4px'
            }}
          >
            <Plus size={13} /> Añadir Bullet
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          {sections.statusBullets.map((bullet, idx) => (
            <div key={idx} style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
              <span style={{ fontSize: '0.85rem', fontWeight: 800, color: '#64748b', width: '20px' }}>
                {idx + 1}.
              </span>
              <input
                type="text"
                placeholder="Título en Negrita (Ej: Módulo de Facturación)"
                value={bullet.title}
                onChange={(e) => handleBulletChange(idx, 'title', e.target.value)}
                style={{
                  width: '32%',
                  padding: '0.45rem 0.65rem',
                  borderRadius: '6px',
                  border: '1px solid #cbd5e1',
                  fontSize: '0.8rem',
                  fontWeight: 700
                }}
              />
              <input
                type="text"
                placeholder="Descripción del estado..."
                value={bullet.description}
                onChange={(e) => handleBulletChange(idx, 'description', e.target.value)}
                style={{
                  flex: 1,
                  padding: '0.45rem 0.65rem',
                  borderRadius: '6px',
                  border: '1px solid #cbd5e1',
                  fontSize: '0.8rem'
                }}
              />
              <button
                type="button"
                onClick={() => handleRemoveBullet(idx)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#ef4444',
                  cursor: 'pointer',
                  padding: '4px'
                }}
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* 5. Acciones Esperadas por Ellos */}
      <div style={{
        backgroundColor: '#f0fdf4',
        borderRadius: '12px',
        border: '1px solid #bbf7d0',
        padding: '1.25rem'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
          <span style={{ fontSize: '0.85rem', fontWeight: 800, color: '#166534', textTransform: 'uppercase' }}>
            2. Acciones Esperadas por Ellos & Fechas
          </span>
          <button
            type="button"
            onClick={handleAddAction}
            style={{
              padding: '0.3rem 0.6rem',
              backgroundColor: '#ffffff',
              border: '1px solid #86efac',
              borderRadius: '6px',
              fontSize: '0.75rem',
              fontWeight: 700,
              color: '#166534',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '4px'
            }}
          >
            <Plus size={13} /> Añadir Acción
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          {sections.expectedActions.map((act, idx) => (
            <div key={idx} style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
              <input
                type="text"
                placeholder="Acción / Decisión pendiente del cliente..."
                value={act.action}
                onChange={(e) => handleActionChange(idx, 'action', e.target.value)}
                style={{
                  flex: 1,
                  padding: '0.45rem 0.65rem',
                  borderRadius: '6px',
                  border: '1px solid #cbd5e1',
                  fontSize: '0.8rem',
                  backgroundColor: '#ffffff'
                }}
              />
              <input
                type="text"
                placeholder="Fecha límite (Ej: 15 Oct)"
                value={act.dueDate || ''}
                onChange={(e) => handleActionChange(idx, 'dueDate', e.target.value)}
                style={{
                  width: '140px',
                  padding: '0.45rem 0.65rem',
                  borderRadius: '6px',
                  border: '1px solid #cbd5e1',
                  fontSize: '0.8rem',
                  backgroundColor: '#ffffff'
                }}
              />
              <button
                type="button"
                onClick={() => handleRemoveAction(idx)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#ef4444',
                  cursor: 'pointer',
                  padding: '4px'
                }}
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* 6. Bloqueantes */}
      <div style={{
        backgroundColor: '#fef2f2',
        borderRadius: '12px',
        border: '1px solid #fecaca',
        padding: '1.25rem'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
          <span style={{ fontSize: '0.85rem', fontWeight: 800, color: '#991b1b', textTransform: 'uppercase' }}>
            3. Bloqueantes (Blockers)
          </span>
          <button
            type="button"
            onClick={() => handleAddListItem('blockers')}
            style={{
              padding: '0.3rem 0.6rem',
              backgroundColor: '#ffffff',
              border: '1px solid #fca5a5',
              borderRadius: '6px',
              fontSize: '0.75rem',
              fontWeight: 700,
              color: '#991b1b',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '4px'
            }}
          >
            <Plus size={13} /> Añadir Bloqueante
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          {sections.blockers.length === 0 ? (
            <span style={{ fontSize: '0.8rem', color: '#16a34a', fontWeight: 600 }}>
              ✓ Sin bloqueantes activos
            </span>
          ) : (
            sections.blockers.map((blk, idx) => (
              <div key={idx} style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <input
                  type="text"
                  placeholder="Detalle del bloqueante o dependencia..."
                  value={blk}
                  onChange={(e) => handleListChange('blockers', idx, e.target.value)}
                  style={{
                    flex: 1,
                    padding: '0.45rem 0.65rem',
                    borderRadius: '6px',
                    border: '1px solid #cbd5e1',
                    fontSize: '0.8rem',
                    backgroundColor: '#ffffff'
                  }}
                />
                <button
                  type="button"
                  onClick={() => handleRemoveListItem('blockers', idx)}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#ef4444',
                    cursor: 'pointer',
                    padding: '4px'
                  }}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* 7. Trabajo Semana Pasada & Próxima Semana en Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
        {/* Pasada */}
        <div style={{
          backgroundColor: '#ffffff',
          borderRadius: '12px',
          border: '1px solid #e2e8f0',
          padding: '1.25rem'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
            <span style={{ fontSize: '0.82rem', fontWeight: 800, color: '#334155', textTransform: 'uppercase' }}>
              4. Trabajo Semana Pasada
            </span>
            <button
              type="button"
              onClick={() => handleAddListItem('pastWeekWork')}
              style={{
                padding: '0.25rem 0.5rem',
                backgroundColor: '#f1f5f9',
                border: '1px solid #cbd5e1',
                borderRadius: '6px',
                fontSize: '0.72rem',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              + Añadir
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
            {sections.pastWeekWork.map((item, idx) => (
              <div key={idx} style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                <input
                  type="text"
                  value={item}
                  onChange={(e) => handleListChange('pastWeekWork', idx, e.target.value)}
                  placeholder="Hito completado..."
                  style={{
                    flex: 1,
                    padding: '0.4rem 0.6rem',
                    borderRadius: '6px',
                    border: '1px solid #cbd5e1',
                    fontSize: '0.8rem'
                  }}
                />
                <button
                  type="button"
                  onClick={() => handleRemoveListItem('pastWeekWork', idx)}
                  style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer' }}
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Próxima */}
        <div style={{
          backgroundColor: '#ffffff',
          borderRadius: '12px',
          border: '1px solid #e2e8f0',
          padding: '1.25rem'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
            <span style={{ fontSize: '0.82rem', fontWeight: 800, color: '#334155', textTransform: 'uppercase' }}>
              5. Trabajo Próxima Semana
            </span>
            <button
              type="button"
              onClick={() => handleAddListItem('nextWeekWork')}
              style={{
                padding: '0.25rem 0.5rem',
                backgroundColor: '#f1f5f9',
                border: '1px solid #cbd5e1',
                borderRadius: '6px',
                fontSize: '0.72rem',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              + Añadir
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
            {sections.nextWeekWork.map((item, idx) => (
              <div key={idx} style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                <input
                  type="text"
                  value={item}
                  onChange={(e) => handleListChange('nextWeekWork', idx, e.target.value)}
                  placeholder="Compromiso siguiente semana..."
                  style={{
                    flex: 1,
                    padding: '0.4rem 0.6rem',
                    borderRadius: '6px',
                    border: '1px solid #cbd5e1',
                    fontSize: '0.8rem'
                  }}
                />
                <button
                  type="button"
                  onClick={() => handleRemoveListItem('nextWeekWork', idx)}
                  style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer' }}
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 8. Desviaciones */}
      <div style={{
        backgroundColor: '#ffffff',
        borderRadius: '12px',
        border: '1px solid #e2e8f0',
        padding: '1.25rem'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
          <span style={{ fontSize: '0.82rem', fontWeight: 800, color: '#854d0e', textTransform: 'uppercase' }}>
            6. Desviaciones respecto a Planificación
          </span>
          <button
            type="button"
            onClick={() => handleAddListItem('scheduleDeviations')}
            style={{
              padding: '0.25rem 0.5rem',
              backgroundColor: '#fefce8',
              border: '1px solid #fef08a',
              borderRadius: '6px',
              fontSize: '0.72rem',
              fontWeight: 700,
              color: '#854d0e',
              cursor: 'pointer'
            }}
          >
            + Añadir
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
          {sections.scheduleDeviations.length === 0 ? (
            <span style={{ fontSize: '0.8rem', color: '#16a34a', fontWeight: 600 }}>
              ✓ Alineado al cronograma acordado
            </span>
          ) : (
            sections.scheduleDeviations.map((dev, idx) => (
              <div key={idx} style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                <input
                  type="text"
                  value={dev}
                  onChange={(e) => handleListChange('scheduleDeviations', idx, e.target.value)}
                  placeholder="Detalle de desviación o ajuste..."
                  style={{
                    flex: 1,
                    padding: '0.4rem 0.6rem',
                    borderRadius: '6px',
                    border: '1px solid #cbd5e1',
                    fontSize: '0.8rem'
                  }}
                />
                <button
                  type="button"
                  onClick={() => handleRemoveListItem('scheduleDeviations', idx)}
                  style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer' }}
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
