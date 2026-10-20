import React, { useState } from 'react';
import {
  Archive,
  X,
  RotateCcw,
  Trash2,
  Inbox,
  Clock,
  Calendar,
  AlertTriangle,
  User,
  Building
} from 'lucide-react';
import { Ticket, STATUS_CONFIG } from '../../types/ticket';
import { ticketService } from '../../services/ticketService';
import { renderStatusIcon } from '../../utils/statusIcons';
import { useConfirm } from '../../context/ConfirmContext';
import { useToast } from '../../context/ToastContext';

interface ArchivedTicketsModalProps {
  isOpen: boolean;
  onClose: () => void;
  archivedTickets: Ticket[];
  canHardDelete: boolean; // Solo true para brain@npr.cl
  onSelectTicket?: (ticket: Ticket) => void;
}

export const ArchivedTicketsModal: React.FC<ArchivedTicketsModalProps> = ({
  isOpen,
  onClose,
  archivedTickets,
  canHardDelete,
  onSelectTicket
}) => {
  const { confirm } = useConfirm();
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState('');
  const [actionInProgress, setActionInProgress] = useState<string | null>(null);

  if (!isOpen) return null;

  const filteredTickets = archivedTickets.filter((t) => {
    const q = searchTerm.toLowerCase();
    return (
      t.id.toLowerCase().includes(q) ||
      (t.title && t.title.toLowerCase().includes(q)) ||
      (t.authorName && t.authorName.toLowerCase().includes(q)) ||
      (t.authorEmail && t.authorEmail.toLowerCase().includes(q)) ||
      (t.companyName && t.companyName.toLowerCase().includes(q))
    );
  });

  const handleRestore = async (ticket: Ticket) => {
    const ok = await confirm({
      title: 'Restaurar Ticket',
      message: `¿Deseas reactivar el ticket #${ticket.id} "${ticket.title}" y devolverlo al tablero activo?`,
      confirmText: 'Restaurar',
      cancelText: 'Cancelar',
      type: 'info'
    });

    if (ok) {
      try {
        setActionInProgress(ticket.id);
        await ticketService.restoreTicket(ticket.id);
        toast.success(`Ticket #${ticket.id} restaurado correctamente`, 'Ticket Reactivado');
      } catch (err) {
        console.error('Error restaurando ticket:', err);
        toast.error('No se pudo restaurar el ticket.');
      } finally {
        setActionInProgress(null);
      }
    }
  };

  const handlePermanentDelete = async (ticket: Ticket) => {
    if (!canHardDelete) {
      toast.error('Solo el administrador principal (brain@npr.cl) puede eliminar tickets de forma permanente.');
      return;
    }

    const ok = await confirm({
      title: 'Eliminar Definitivamente',
      message: `¡ATENCIÓN! Estás a punto de borrar definitivamente el ticket #${ticket.id} de la base de datos de Firestore. Esta acción es IRREVERSIBLE. ¿Confirmar eliminación?`,
      confirmText: 'Sí, Eliminar Definitivamente',
      cancelText: 'Cancelar',
      type: 'danger'
    });

    if (ok) {
      try {
        setActionInProgress(ticket.id);
        await ticketService.permanentlyDeleteTicket(ticket.id);
        toast.success(`Ticket #${ticket.id} eliminado de forma definitiva`, 'Eliminado');
      } catch (err) {
        console.error('Error eliminando permanentemente:', err);
        toast.error('Error al eliminar definitivamente el ticket.');
      } finally {
        setActionInProgress(null);
      }
    }
  };

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return 'N/A';
    try {
      const d = new Date(dateStr);
      return `${d.toLocaleDateString()} ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    } catch {
      return dateStr;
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
          maxWidth: '960px',
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
          border: '1px solid #e2e8f0',
          overflow: 'hidden'
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: '1.25rem 1.75rem',
            borderBottom: '1px solid #e2e8f0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: '#f8fafc'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div
              style={{
                width: '42px',
                height: '42px',
                borderRadius: '10px',
                backgroundColor: '#fff7ed',
                border: '1px solid #ffedd5',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#ea580c'
              }}
            >
              <Archive size={22} />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 800, color: '#1e293b' }}>
                  Tickets Archivados
                </h3>
                <span
                  style={{
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    padding: '0.15rem 0.6rem',
                    borderRadius: '9999px',
                    backgroundColor: '#fed7aa',
                    color: '#9a3412'
                  }}
                >
                  {archivedTickets.length} en papelera
                </span>
              </div>
              <p style={{ margin: 0, fontSize: '0.8rem', color: '#64748b', marginTop: '2px' }}>
                Tickets removidos por usuarios o devs. Solo <strong>brain@npr.cl</strong> puede borrarlos físicamente.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            style={{
              background: 'transparent',
              border: 'none',
              cursor: 'pointer',
              color: '#94a3b8',
              padding: '6px',
              borderRadius: '8px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Filter bar */}
        <div style={{ padding: '0.9rem 1.75rem', borderBottom: '1px solid #f1f5f9', backgroundColor: '#ffffff' }}>
          <input
            type="text"
            placeholder="Buscar por ID, título, autor, empresa..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{
              width: '100%',
              padding: '0.55rem 0.9rem',
              fontSize: '0.85rem',
              borderRadius: '8px',
              border: '1px solid #cbd5e1',
              outline: 'none',
              boxSizing: 'border-box'
            }}
          />
        </div>

        {/* Tickets List */}
        <div style={{ padding: '1.25rem 1.75rem', overflowY: 'auto', flex: 1 }}>
          {filteredTickets.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '3.5rem 1rem', color: '#94a3b8' }}>
              <div
                style={{
                  width: '56px',
                  height: '56px',
                  borderRadius: '50%',
                  backgroundColor: '#f1f5f9',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: '1rem',
                  color: '#64748b'
                }}
              >
                <Inbox size={28} />
              </div>
              <h4 style={{ margin: '0 0 0.25rem 0', fontSize: '1.05rem', fontWeight: 700, color: '#334155' }}>
                No hay tickets archivados
              </h4>
              <p style={{ margin: 0, fontSize: '0.85rem' }}>
                Cuando alguien elimine un ticket, se guardará aquí en modo archivo seguro.
              </p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {filteredTickets.map((t) => {
                const conf = STATUS_CONFIG[t.status] || STATUS_CONFIG.abierto;
                const isBusy = actionInProgress === t.id;

                return (
                  <div
                    key={t.id}
                    style={{
                      border: '1px solid #e2e8f0',
                      borderRadius: '12px',
                      padding: '1rem 1.25rem',
                      backgroundColor: '#ffffff',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '1rem',
                      boxShadow: '0 1px 3px rgba(0,0,0,0.03)',
                      transition: 'border-color 0.15s ease'
                    }}
                  >
                    <div style={{ flex: 1, minWidth: '280px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px', flexWrap: 'wrap' }}>
                        <span
                          style={{
                            fontSize: '0.8rem',
                            fontWeight: 800,
                            color: '#0284c7',
                            backgroundColor: '#e0f2fe',
                            padding: '0.15rem 0.5rem',
                            borderRadius: '4px'
                          }}
                        >
                          #{t.id}
                        </span>

                        <span
                          style={{
                            fontSize: '0.7rem',
                            fontWeight: 700,
                            color: conf.color,
                            backgroundColor: conf.bg,
                            border: `1px solid ${conf.border}`,
                            padding: '0.15rem 0.5rem',
                            borderRadius: '6px',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px'
                          }}
                        >
                          {renderStatusIcon(t.status, 11)}
                          {conf.label}
                        </span>

                        {t.companyName && (
                          <span
                            style={{
                              fontSize: '0.7rem',
                              fontWeight: 700,
                              color: '#0f766e',
                              backgroundColor: '#ccfbf1',
                              border: '1px solid #99f6e4',
                              padding: '0.12rem 0.45rem',
                              borderRadius: '4px',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '3px'
                            }}
                          >
                            <Building size={11} /> {t.companyName}
                          </span>
                        )}

                        <span
                          style={{
                            fontSize: '0.68rem',
                            fontWeight: 700,
                            color: '#ea580c',
                            backgroundColor: '#fff7ed',
                            border: '1px solid #ffedd5',
                            padding: '0.12rem 0.45rem',
                            borderRadius: '4px'
                          }}
                        >
                          📦 Archivado: {formatDate(t.archivedAt)} {t.archivedBy ? `por ${t.archivedBy}` : ''}
                        </span>
                      </div>

                      <h4
                        onClick={() => onSelectTicket && onSelectTicket(t)}
                        style={{
                          margin: '0.25rem 0',
                          fontSize: '0.95rem',
                          fontWeight: 700,
                          color: '#1e293b',
                          cursor: onSelectTicket ? 'pointer' : 'default',
                          textDecoration: onSelectTicket ? 'underline' : 'none'
                        }}
                      >
                        {t.title}
                      </h4>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', fontSize: '0.75rem', color: '#64748b', marginTop: '4px', flexWrap: 'wrap' }}>
                        <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <User size={12} /> {t.authorName} ({t.authorEmail})
                        </span>
                        <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <Clock size={12} /> Creado: {formatDate(t.createdAt)}
                        </span>
                      </div>
                    </div>

                    {/* Actions */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleRestore(t)}
                        title="Restaurar y devolver al tablero activo"
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.4rem',
                          padding: '0.45rem 0.85rem',
                          fontSize: '0.78rem',
                          fontWeight: 700,
                          backgroundColor: '#f0fdf4',
                          color: '#15803d',
                          border: '1px solid #bbf7d0',
                          borderRadius: '8px',
                          cursor: isBusy ? 'not-allowed' : 'pointer',
                          transition: 'all 0.15s ease'
                        }}
                        onMouseEnter={(e) => {
                          if (!isBusy) e.currentTarget.style.backgroundColor = '#dcfce7';
                        }}
                        onMouseLeave={(e) => {
                          if (!isBusy) e.currentTarget.style.backgroundColor = '#f0fdf4';
                        }}
                      >
                        <RotateCcw size={14} />
                        <span>Restaurar</span>
                      </button>

                      {canHardDelete && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handlePermanentDelete(t)}
                          title="Eliminar definitivamente de Firestore (Solo brain@npr.cl)"
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.4rem',
                            padding: '0.45rem 0.85rem',
                            fontSize: '0.78rem',
                            fontWeight: 700,
                            backgroundColor: '#fef2f2',
                            color: '#b91c1c',
                            border: '1px solid #fecaca',
                            borderRadius: '8px',
                            cursor: isBusy ? 'not-allowed' : 'pointer',
                            transition: 'all 0.15s ease'
                          }}
                          onMouseEnter={(e) => {
                            if (!isBusy) e.currentTarget.style.backgroundColor = '#fee2e2';
                          }}
                          onMouseLeave={(e) => {
                            if (!isBusy) e.currentTarget.style.backgroundColor = '#fef2f2';
                          }}
                        >
                          <Trash2 size={14} />
                          <span>Borrar Definitivo</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer info */}
        <div
          style={{
            padding: '0.9rem 1.75rem',
            borderTop: '1px solid #e2e8f0',
            backgroundColor: '#f8fafc',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: '0.78rem',
            color: '#64748b'
          }}
        >
          <span>
            {canHardDelete ? (
              <strong style={{ color: '#0369a1' }}>🛡️ Permiso SuperAdmin activo (brain@npr.cl)</strong>
            ) : (
              'Para borrar tickets permanentemente se requiere cuenta brain@npr.cl'
            )}
          </span>
          <button
            type="button"
            onClick={onClose}
            style={{
              padding: '0.4rem 1rem',
              fontSize: '0.8rem',
              fontWeight: 600,
              backgroundColor: '#ffffff',
              border: '1px solid #cbd5e1',
              borderRadius: '6px',
              cursor: 'pointer'
            }}
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};
