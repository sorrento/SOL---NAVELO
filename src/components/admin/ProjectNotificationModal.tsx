import React, { useState, useEffect } from 'react';
import {
  Bell,
  X,
  Building2,
  Check,
  Shield,
  Search,
  Sparkles,
  Info,
  CheckCircle2,
  Trash2,
  Loader2
} from 'lucide-react';
import { ticketService } from '../../services/ticketService';
import { projectNotificationService } from '../../services/projectNotificationService';
import {
  PARTNER_NOTIFICATION_OPTIONS,
  ProjectNotificationConfig
} from '../../types/projectNotification';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
import { useConfirm } from '../../context/ConfirmContext';

interface ProjectNotificationModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ProjectNotificationModal: React.FC<ProjectNotificationModalProps> = ({
  isOpen,
  onClose
}) => {
  const { toast } = useToast();
  const { confirm } = useConfirm();
  const { currentUser, isDev } = useAuth();
  const [companies, setCompanies] = useState<string[]>([]);
  const [settings, setSettings] = useState<Record<string, ProjectNotificationConfig>>({});
  const [searchTerm, setSearchTerm] = useState('');
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [deletingCompany, setDeletingCompany] = useState<string | null>(null);

  const loadCompaniesList = () => {
    ticketService.getCompanies().then((list) => {
      setCompanies(list);
    });
  };

  // Load companies
  useEffect(() => {
    if (!isOpen) return;
    loadCompaniesList();
  }, [isOpen]);

  const handleDeleteCompany = async (companyName: string) => {
    const confirmed = await confirm({
      title: `¿Eliminar empresa "${companyName}"?`,
      message: `Esta acción quitará "${companyName}" de la lista activa de empresas y selectores del sistema.\n\n¿Deseas desasignar también esta empresa de los tickets que la tengan asociada?`,
      confirmText: 'Sí, desasignar de tickets',
      cancelText: 'Sólo quitar de la lista',
      type: 'danger'
    });

    setDeletingCompany(companyName);
    try {
      await ticketService.deleteCompany(companyName, confirmed);
      toast.success(
        confirmed
          ? `Empresa "${companyName}" eliminada y desasignada de sus tickets`
          : `Empresa "${companyName}" eliminada de la lista activa`,
        'Empresa eliminada'
      );
      loadCompaniesList();
    } catch (err) {
      toast.error('Error al eliminar la empresa', 'Error');
    } finally {
      setDeletingCompany(null);
    }
  };

  // Subscribe to real-time notification configs
  useEffect(() => {
    if (!isOpen) return;
    const unsub = projectNotificationService.subscribeSettings((data) => {
      setSettings(data);
    });
    return () => unsub();
  }, [isOpen]);

  if (!isOpen) return null;

  const filteredCompanies = companies.filter((c) =>
    c.toLowerCase().includes(searchTerm.toLowerCase().trim())
  );

  const handleTogglePartner = async (companyName: string, partnerEmail: string) => {
    const cleanId = companyName.toLowerCase().trim().replace(/[^a-z0-9]/g, '_');
    const currentConfig = settings[cleanId];
    const currentCc = currentConfig?.ccEmails || [];

    const isCurrentlyChecked = currentCc.some(
      (e) => e.toLowerCase() === partnerEmail.toLowerCase()
    );

    let nextCc: string[];
    if (isCurrentlyChecked) {
      nextCc = currentCc.filter((e) => e.toLowerCase() !== partnerEmail.toLowerCase());
    } else {
      nextCc = [...currentCc, partnerEmail.toLowerCase()];
    }

    // Optimistic UI update
    setSettings((prev) => ({
      ...prev,
      [cleanId]: {
        id: cleanId,
        companyName,
        ccEmails: nextCc,
        updatedAt: new Date().toISOString(),
        updatedBy: currentUser?.email || 'user'
      }
    }));

    setSavingKey(`${cleanId}_${partnerEmail}`);
    try {
      await projectNotificationService.updateProjectCcEmails(
        companyName,
        nextCc,
        currentUser?.email || undefined
      );
      toast.success(
        isCurrentlyChecked
          ? `Copia removida para ${partnerEmail} en ${companyName}`
          : `Copia (CC) activada para ${partnerEmail} en ${companyName}`,
        'Configuración guardada'
      );
    } catch (err) {
      console.error('Error actualizando copia socio:', err);
      toast.error('No se pudo guardar la configuración en la base de datos.');
    } finally {
      setSavingKey(null);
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
          maxWidth: '720px',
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
              <Bell size={22} />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <h2 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 800, color: '#0f172a' }}>
                  Copia a Socios por Proyecto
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
                  CC Automático
                </span>
              </div>
              <p style={{ margin: '2px 0 0 0', fontSize: '0.8rem', color: '#64748b' }}>
                Configura a qué socios (Boss / Bladerunner) informar por correo al crear o haber actividad en tickets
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

        {/* Info Banner */}
        <div
          style={{
            margin: '1rem 1.5rem 0.5rem 1.5rem',
            padding: '0.75rem 1rem',
            backgroundColor: '#f0f9ff',
            borderRadius: '10px',
            border: '1px solid #bae6fd',
            display: 'flex',
            alignItems: 'flex-start',
            gap: '0.75rem'
          }}
        >
          <Info size={18} color="#0284c7" style={{ flexShrink: 0, marginTop: '2px' }} />
          <div style={{ fontSize: '0.8rem', color: '#0369a1', lineHeight: '1.4' }}>
            <strong>¿Cómo funciona?</strong> Cuando un ticket pertenezca a la empresa o proyecto marcado, los socios seleccionados recibirán automáticamente una copia (<code style={{ backgroundColor: '#e0f2fe', padding: '1px 4px', borderRadius: '4px' }}>cc</code>) en los correos de creación del ticket, cambios de estado y comentarios nuevos.
          </div>
        </div>

        {/* Search Input */}
        <div style={{ padding: '0.75rem 1.5rem 0.5rem 1.5rem' }}>
          <div
            style={{
              position: 'relative',
              display: 'flex',
              alignItems: 'center'
            }}
          >
            <Search
              size={16}
              style={{
                position: 'absolute',
                left: '0.85rem',
                color: '#94a3b8'
              }}
            />
            <input
              type="text"
              placeholder="Buscar proyecto o empresa..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{
                width: '100%',
                padding: '0.6rem 0.85rem 0.6rem 2.4rem',
                fontSize: '0.85rem',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                outline: 'none',
                boxSizing: 'border-box',
                transition: 'border-color 0.15s ease'
              }}
              onFocus={(e) => (e.currentTarget.style.borderColor = '#0284c7')}
              onBlur={(e) => (e.currentTarget.style.borderColor = '#cbd5e1')}
            />
          </div>
        </div>

        {/* Table / List */}
        <div
          style={{
            flex: 1,
            overflowY: 'auto',
            padding: '0.5rem 1.5rem 1.5rem 1.5rem'
          }}
        >
          <div
            style={{
              border: '1px solid #e2e8f0',
              borderRadius: '12px',
              overflow: 'hidden'
            }}
          >
            {/* Table Header */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'minmax(180px, 1fr) 140px 140px 50px',
                backgroundColor: '#f8fafc',
                padding: '0.75rem 1rem',
                borderBottom: '1px solid #e2e8f0',
                fontSize: '0.75rem',
                fontWeight: 800,
                color: '#475569',
                textTransform: 'uppercase',
                letterSpacing: '0.04em'
              }}
            >
              <div>Proyecto / Empresa</div>
              {PARTNER_NOTIFICATION_OPTIONS.map((partner) => (
                <div key={partner.email} style={{ textAlign: 'center' }}>
                  {partner.avatarIcon} {partner.name}
                  <div style={{ fontSize: '0.65rem', fontWeight: 600, color: '#94a3b8', textTransform: 'lowercase' }}>
                    {partner.email}
                  </div>
                </div>
              ))}
              <div style={{ textAlign: 'center' }}>Acción</div>
            </div>

            {/* Empty State */}
            {filteredCompanies.length === 0 && (
              <div
                style={{
                  padding: '2.5rem 1rem',
                  textAlign: 'center',
                  color: '#64748b',
                  fontSize: '0.85rem'
                }}
              >
                No se encontraron proyectos que coincidan con la búsqueda.
              </div>
            )}

            {/* Rows */}
            {filteredCompanies.map((company, index) => {
              const cleanId = company.toLowerCase().trim().replace(/[^a-z0-9]/g, '_');
              const config = settings[cleanId];
              const ccList = (config?.ccEmails || []).map((e) => e.toLowerCase());
              const isDeletingThis = deletingCompany === company;

              return (
                <div
                  key={company}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'minmax(180px, 1fr) 140px 140px 50px',
                    alignItems: 'center',
                    padding: '0.75rem 1rem',
                    backgroundColor: index % 2 === 0 ? '#ffffff' : '#fafafa',
                    borderBottom:
                      index < filteredCompanies.length - 1 ? '1px solid #f1f5f9' : 'none',
                    transition: 'background-color 0.15s ease'
                  }}
                >
                  {/* Company Name */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                    <div
                      style={{
                        width: '30px',
                        height: '30px',
                        borderRadius: '6px',
                        backgroundColor: '#f1f5f9',
                        color: '#475569',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}
                    >
                      <Building2 size={16} />
                    </div>
                    <div>
                      <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#1e293b' }}>
                        {company}
                      </span>
                      {ccList.length > 0 && (
                        <div style={{ fontSize: '0.7rem', color: '#0284c7', fontWeight: 600 }}>
                          {ccList.length} socio{ccList.length > 1 ? 's' : ''} en copia
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Partner Checkboxes */}
                  {PARTNER_NOTIFICATION_OPTIONS.map((partner) => {
                    const isChecked = ccList.includes(partner.email.toLowerCase());
                    const isSaving = savingKey === `${cleanId}_${partner.email}`;

                    return (
                      <div
                        key={partner.email}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center'
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => handleTogglePartner(company, partner.email)}
                          disabled={isSaving}
                          title={
                            isChecked
                              ? `Desactivar copia a ${partner.name}`
                              : `Copiar a ${partner.name} (${partner.email})`
                          }
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '0.35rem',
                            padding: '0.4rem 0.75rem',
                            borderRadius: '8px',
                            border: isChecked
                              ? '1px solid #0284c7'
                              : '1px solid #cbd5e1',
                            backgroundColor: isChecked ? '#e0f2fe' : '#ffffff',
                            color: isChecked ? '#0369a1' : '#64748b',
                            fontSize: '0.75rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                            transition: 'all 0.15s ease',
                            opacity: isSaving ? 0.6 : 1
                          }}
                        >
                          {isChecked ? (
                            <>
                              <CheckCircle2 size={14} color="#0284c7" />
                              <span>En copia</span>
                            </>
                          ) : (
                            <span>Desactivado</span>
                          )}
                        </button>
                      </div>
                    );
                  })}

                  {/* Delete Button */}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <button
                      type="button"
                      disabled={isDeletingThis}
                      onClick={() => handleDeleteCompany(company)}
                      title={`Eliminar empresa "${company}" de la lista`}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: '#94a3b8',
                        cursor: isDeletingThis ? 'not-allowed' : 'pointer',
                        padding: '6px',
                        borderRadius: '6px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        transition: 'all 0.15s ease'
                      }}
                      onMouseEnter={(e) => {
                        if (!isDeletingThis) {
                          e.currentTarget.style.color = '#ef4444';
                          e.currentTarget.style.backgroundColor = '#fee2e2';
                        }
                      }}
                      onMouseLeave={(e) => {
                        if (!isDeletingThis) {
                          e.currentTarget.style.color = '#94a3b8';
                          e.currentTarget.style.backgroundColor = 'transparent';
                        }
                      }}
                    >
                      {isDeletingThis ? <Loader2 size={15} className="spin" /> : <Trash2 size={15} />}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div
          style={{
            padding: '0.85rem 1.5rem',
            borderTop: '1px solid #e2e8f0',
            backgroundColor: '#f8fafc',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#64748b', fontSize: '0.75rem' }}>
            <Shield size={14} color="#0284c7" />
            <span>Visible exclusivamente para directores y desarrolladores NPR</span>
          </div>

          <button
            type="button"
            onClick={onClose}
            style={{
              padding: '0.5rem 1.25rem',
              backgroundColor: '#0284c7',
              color: '#ffffff',
              border: 'none',
              borderRadius: '8px',
              fontSize: '0.8rem',
              fontWeight: 700,
              cursor: 'pointer',
              boxShadow: '0 2px 4px rgba(2, 132, 199, 0.25)',
              transition: 'background-color 0.15s ease'
            }}
            onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#0369a1')}
            onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = '#0284c7')}
          >
            Listo
          </button>
        </div>
      </div>
    </div>
  );
};
