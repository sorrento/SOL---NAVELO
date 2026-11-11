import React from 'react';
import { HelpCircle, PackageCheck, Tag, CheckCircle2, AlertTriangle, RefreshCw, BellOff } from 'lucide-react';
import { Ticket, TicketStatus, STATUS_CONFIG } from '../../../types/ticket';
import { renderStatusIcon } from '../../../utils/statusIcons';

interface TicketStatusActionsProps {
  ticket: Ticket;
  isDev: boolean;
  updatingStatus: boolean;
  silentStatusNotify: boolean;
  setSilentStatusNotify: (val: boolean | ((prev: boolean) => boolean)) => void;
  onOpenClarification: (mode: 'view' | 'answer') => void;
  onStatusChange: (newStatus: TicketStatus) => void;
}

export const TicketStatusActions: React.FC<TicketStatusActionsProps> = ({
  ticket,
  isDev,
  updatingStatus,
  silentStatusNotify,
  setSilentStatusNotify,
  onOpenClarification,
  onStatusChange
}) => {
  return (
    <>
      {/* Action Banner for Clarifications / Requiere Info */}
      {ticket.status === 'requiere_info' && ticket.activeClarification && (
        <div
          style={{
            backgroundColor: '#fff7ed',
            border: '1.5px solid #fed7aa',
            borderRadius: '10px',
            padding: '1.1rem',
            boxShadow: '0 2px 4px rgba(234, 88, 12, 0.08)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <HelpCircle size={18} color="#c2410c" />
              <strong style={{ fontSize: '0.9rem', color: '#9a3412' }}>
                {!isDev ? 'Acción requerida: El desarrollador necesita aclaraciones' : 'Esperando aclaraciones del usuario'}
              </strong>
            </div>
            {ticket.activeClarification?.questions && (
              <span
                style={{
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  backgroundColor: '#ffedd5',
                  color: '#c2410c',
                  padding: '2px 8px',
                  borderRadius: '12px'
                }}
              >
                {ticket.activeClarification.questions.length} preguntas
              </span>
            )}
          </div>
          <p style={{ fontSize: '0.8rem', color: '#c2410c', margin: '0 0 0.85rem 0', lineHeight: 1.45 }}>
            {!isDev
              ? 'El equipo técnico ha dejado un análisis detallado y preguntas clave para continuar con la solución. Abre el panel para responder cómodamente.'
              : 'Has solicitado aclaraciones al usuario. Puedes revisar el análisis y el estado de sus respuestas.'}
          </p>
          <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => onOpenClarification(!isDev ? 'answer' : 'view')}
              style={{
                padding: '0.5rem 1rem',
                fontSize: '0.82rem',
                fontWeight: 700,
                borderRadius: '6px',
                border: 'none',
                backgroundColor: '#ea580c',
                color: 'white',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                boxShadow: '0 1px 2px rgba(234, 88, 12, 0.25)'
              }}
            >
              <HelpCircle size={15} />
              {!isDev ? 'Abrir análisis y responder preguntas' : 'Ver análisis y estado de respuestas'}
            </button>
          </div>
        </div>
      )}

      {/* Informational Banner for Ready to Deploy */}
      {!isDev && ticket.status === 'pendiente_despliegue' && (
        <div
          style={{
            backgroundColor: '#f5f3ff',
            border: '1.5px solid #ddd6fe',
            borderRadius: '10px',
            padding: '1.1rem',
            boxShadow: '0 2px 4px rgba(124, 58, 237, 0.06)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '0.4rem' }}>
            <PackageCheck size={18} color="#7c3aed" />
            <strong style={{ fontSize: '0.9rem', color: '#5b21b6' }}>
              Solución lista · Pendiente de despliegue
            </strong>
          </div>
          <p style={{ fontSize: '0.8rem', color: '#6d28d9', margin: 0, lineHeight: 1.5 }}>
            El equipo técnico ya ha completado la solución para este ticket. Los cambios se aplicarán en la próxima actualización de la aplicación. Te avisaremos en cuanto esté desplegado para que puedas validarlo.
          </p>
        </div>
      )}

      {/* Action Banner for User Validation & Deploy Info */}
      {ticket.status === 'validar_usuario' && (
        <div
          style={{
            backgroundColor: '#f0fdf4',
            border: '1.5px solid #86efac',
            borderRadius: '10px',
            padding: '1.1rem',
            boxShadow: '0 2px 4px rgba(22, 163, 74, 0.08)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '0.5rem' }}>
            <span style={{ fontSize: '1.2rem' }}>👉</span>
            <strong style={{ fontSize: '0.9rem', color: '#166534' }}>
              {!isDev ? 'Acción requerida: Valida la solución' : 'Ticket en Validación de Usuario (Desplegado)'}
            </strong>
          </div>
          <p style={{ fontSize: '0.8rem', color: '#15803d', margin: '0 0 0.85rem 0', lineHeight: 1.45 }}>
            {!isDev
              ? 'El equipo técnico ha preparado una solución. Por favor, pruébala y confírmanos si está resuelto o si aún presenta incidencias.'
              : 'El ticket se encuentra esperando la confirmación y validación por parte del usuario.'}
          </p>

          {/* Versión desplegada si está disponible */}
          {ticket.deployVersion && (
            <div
              style={{
                backgroundColor: '#ffffff',
                border: '1px solid #bbf7d0',
                borderRadius: '8px',
                padding: '0.55rem 0.75rem',
                marginBottom: '0.85rem',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                flexWrap: 'wrap'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.74rem', fontWeight: 700, color: '#166534' }}>
                <Tag size={13} color="#16a34a" />
                <span>Versión a verificar:</span>
              </div>
              <div
                style={{
                  fontSize: '0.78rem',
                  fontFamily: 'monospace',
                  fontWeight: 600,
                  color: '#14532d',
                  backgroundColor: '#dcfce7',
                  padding: '3px 8px',
                  borderRadius: '6px',
                  border: '1px solid #bbf7d0'
                }}
              >
                {ticket.deployVersion.split(/\r?\n/).map(l => l.trim()).filter(Boolean).join(' • ')}
              </div>
            </div>
          )}

          <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              disabled={updatingStatus}
              onClick={() => onStatusChange('resuelto')}
              style={{
                padding: '0.5rem 0.9rem',
                fontSize: '0.8rem',
                fontWeight: 700,
                borderRadius: '6px',
                border: 'none',
                backgroundColor: '#16a34a',
                color: 'white',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                boxShadow: '0 1px 2px rgba(0,0,0,0.1)'
              }}
            >
              <CheckCircle2 size={15} /> Todo correcto (Marcar Resuelto)
            </button>
            <button
              type="button"
              disabled={updatingStatus}
              onClick={() => onStatusChange('abierto')}
              style={{
                padding: '0.5rem 0.9rem',
                fontSize: '0.8rem',
                fontWeight: 700,
                borderRadius: '6px',
                border: '1px solid #fca5a5',
                backgroundColor: '#fff1f2',
                color: '#be123c',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px'
              }}
            >
              <AlertTriangle size={15} /> Sigue fallando (Reabrir Ticket)
            </button>
          </div>
        </div>
      )}

      {/* Status Selector (Full for Devs, Contextual/Restricted for Users) */}
      <div style={{ backgroundColor: '#f8fafc', padding: '1rem', borderRadius: '8px', border: '1px solid var(--border)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.6rem', flexWrap: 'wrap', gap: '0.5rem' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-main)', margin: 0, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            <RefreshCw size={12} /> {isDev ? 'Change Ticket Status (Dev Mode)' : 'Estado del Ticket'}
          </label>

          <label
            title="Si está marcado, se cambiará el estado sin enviar notificación por email"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              fontSize: '0.72rem',
              color: silentStatusNotify ? '#d97706' : '#64748b',
              fontWeight: silentStatusNotify ? 700 : 500,
              cursor: 'pointer',
              userSelect: 'none',
              padding: '2px 6px',
              borderRadius: '5px',
              backgroundColor: silentStatusNotify ? '#fffbeb' : 'transparent',
              border: silentStatusNotify ? '1px solid #fde68a' : '1px solid transparent',
              transition: 'all 0.15s ease'
            }}
          >
            <input
              type="checkbox"
              checked={silentStatusNotify}
              onChange={(e) => setSilentStatusNotify(e.target.checked)}
              style={{ cursor: 'pointer', accentColor: '#d97706' }}
            />
            <BellOff size={12} color={silentStatusNotify ? '#d97706' : '#94a3b8'} />
            <span>No avisar (sin email)</span>
          </label>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
          {(Object.keys(STATUS_CONFIG) as TicketStatus[]).map((st) => {
            const conf = STATUS_CONFIG[st];
            const isActive = ticket.status === st;

            // Non-devs can only actively switch between 'abierto' (reopen) and 'resuelto' (satisfied)
            const canChangeToThis = isDev || st === 'abierto' || st === 'resuelto';

            return (
              <button
                key={st}
                type="button"
                disabled={updatingStatus || (!isDev && !canChangeToThis)}
                onClick={() => onStatusChange(st)}
                title={!isDev && !canChangeToThis ? 'Solo los desarrolladores pueden asignar este estado' : ''}
                style={{
                  padding: '0.4rem 0.7rem',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  borderRadius: '6px',
                  border: isActive ? `1.5px solid ${conf.color}` : '1px solid #cbd5e1',
                  backgroundColor: isActive ? conf.bg : 'white',
                  color: isActive ? conf.color : (!isDev && !canChangeToThis ? '#94a3b8' : '#475569'),
                  cursor: (!isDev && !canChangeToThis) ? 'not-allowed' : 'pointer',
                  opacity: (!isDev && !canChangeToThis && !isActive) ? 0.5 : 1,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  transition: 'all 0.15s ease'
                }}
              >
                {renderStatusIcon(st, 13)}
                {conf.label}
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
};

