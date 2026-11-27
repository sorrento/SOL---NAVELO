import React, { useState } from 'react';
import { Ticket } from '../../types/ticket';
import { Rocket, CheckSquare, Square, X, AlertCircle, Info, Building2, User, Send, Tag } from 'lucide-react';

interface BatchDeployModalProps {
  isOpen: boolean;
  onClose: () => void;
  readyTickets: Ticket[];
  onConfirmDeploy: (selectedTickets: Ticket[], releaseNotes: string, deployVersion?: string) => Promise<void>;
  initialCompany?: string;
}

export const BatchDeployModal: React.FC<BatchDeployModalProps> = ({
  isOpen,
  onClose,
  readyTickets,
  onConfirmDeploy,
  initialCompany,
}) => {
  // Extraer las aplicaciones/empresas disponibles en los tickets listos
  const availableCompanies = React.useMemo(() => {
    const set = new Set<string>();
    readyTickets.forEach(t => {
      set.add(t.companyName?.trim() || 'Sin App');
    });
    return Array.from(set).sort();
  }, [readyTickets]);

  // Si hay una empresa inicial válida úsala; sino la primera de la lista disponible
  const [selectedCompany, setSelectedCompany] = useState<string>(() => {
    if (initialCompany && initialCompany !== 'all' && initialCompany !== '__none__' && availableCompanies.includes(initialCompany)) {
      return initialCompany;
    }
    return availableCompanies[0] || 'all';
  });

  // Al cambiar la app seleccionada o cambiar readyTickets, seleccionar automáticamente los tickets correspondientes a esa app
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => {
    const initialComp = (initialCompany && initialCompany !== 'all' && initialCompany !== '__none__' && availableCompanies.includes(initialCompany))
      ? initialCompany
      : (availableCompanies[0] || 'all');
    
    if (initialComp === 'all') {
      return new Set(readyTickets.map(t => t.id));
    }
    return new Set(
      readyTickets
        .filter(t => (t.companyName?.trim() || 'Sin App') === initialComp)
        .map(t => t.id)
    );
  });

  // Efecto para auto-seleccionar los tickets de la app elegida
  const handleSelectCompany = (comp: string) => {
    setSelectedCompany(comp);
    if (comp === 'all') {
      setSelectedIds(new Set(readyTickets.map(t => t.id)));
    } else {
      setSelectedIds(new Set(
        readyTickets
          .filter(t => (t.companyName?.trim() || 'Sin App') === comp)
          .map(t => t.id)
      ));
    }
  };

  const [releaseNotes, setReleaseNotes] = useState('');
  const [deployVersion, setDeployVersion] = useState('');
  const [isDeploying, setIsDeploying] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  // Filtrar los tickets visibles según la empresa elegida
  const displayedTickets = selectedCompany === 'all'
    ? readyTickets
    : readyTickets.filter(t => (t.companyName?.trim() || 'Sin App') === selectedCompany);

  const toggleSelect = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const selectAll = () => {
    setSelectedIds(new Set(displayedTickets.map(t => t.id)));
  };

  const deselectAll = () => {
    setSelectedIds(new Set());
  };

  const selectedTickets = displayedTickets.filter(t => selectedIds.has(t.id));

  // Agrupar por (destinatario + empresa) para previsualizar con precisión cuántos correos se enviarán
  // y que no se mezclen aplicaciones distintas bajo el mismo conteo
  const groupsByAuthorAndApp: Record<string, { authorName: string; authorEmail: string; count: number; companyName: string }> = {};
  selectedTickets.forEach(t => {
    const email = (t.authorEmail || 'desconocido').toLowerCase().trim();
    const comp = (t.companyName || 'General').trim();
    const groupKey = `${email}___${comp}`;

    if (!groupsByAuthorAndApp[groupKey]) {
      groupsByAuthorAndApp[groupKey] = {
        authorName: t.authorName || 'Usuario',
        authorEmail: email,
        count: 0,
        companyName: comp
      };
    }
    groupsByAuthorAndApp[groupKey].count++;
  });

  const totalEmailsToSend = Object.keys(groupsByAuthorAndApp).length;

  const handleDeploy = async () => {
    if (selectedTickets.length === 0) {
      setErrorMsg('Selecciona al menos un ticket para desplegar.');
      return;
    }

    try {
      setIsDeploying(true);
      setErrorMsg(null);
      await onConfirmDeploy(selectedTickets, releaseNotes, deployVersion);
      onClose();
    } catch (err: any) {
      console.error('Error in handleDeploy:', err);
      setErrorMsg(err.message || 'Ocurrió un error al ejecutar el despliegue.');
    } finally {
      setIsDeploying(false);
    }
  };

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: 'rgba(15, 23, 42, 0.65)',
      backdropFilter: 'blur(4px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 99999,
      padding: '1rem'
    }}>
      <div style={{
        backgroundColor: '#ffffff',
        borderRadius: '16px',
        width: '100%',
        maxWidth: '680px',
        maxHeight: '90vh',
        display: 'flex',
        flexDirection: 'column',
        boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
        overflow: 'hidden',
        animation: 'fadeIn 0.2s ease-out'
      }}>
        {/* Header */}
        <div style={{
          padding: '1.25rem 1.5rem',
          background: 'linear-gradient(135deg, #7c3aed 0%, #6d28d9 100%)',
          color: '#ffffff',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{
              backgroundColor: 'rgba(255, 255, 255, 0.2)',
              borderRadius: '10px',
              padding: '8px',
              display: 'flex'
            }}>
              <Rocket size={22} color="#ffffff" />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800, letterSpacing: '-0.02em' }}>
                Desplegar Solución a Producción
              </h2>
              <p style={{ margin: 0, fontSize: '0.82rem', opacity: 0.9 }}>
                Pasa múltiples tickets de <strong>Ready to Deploy</strong> a <strong>Validar Usuario</strong> con un solo correo consolidado.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={isDeploying}
            style={{
              background: 'none',
              border: 'none',
              color: '#ffffff',
              opacity: 0.8,
              cursor: isDeploying ? 'not-allowed' : 'pointer',
              padding: '6px',
              borderRadius: '8px',
              display: 'flex'
            }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Body */}
        <div style={{ padding: '1.5rem', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {errorMsg && (
            <div style={{
              backgroundColor: '#fef2f2',
              border: '1px solid #fecaca',
              borderRadius: '8px',
              padding: '0.75rem 1rem',
              color: '#b91c1c',
              fontSize: '0.85rem',
              display: 'flex',
              alignItems: 'center',
              gap: '8px'
            }}>
              <AlertCircle size={16} />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Selector de Aplicación / Proyecto */}
          {availableCompanies.length > 0 && (
            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, color: '#1e293b', marginBottom: '0.45rem' }}>
                Selecciona la Aplicación a Desplegar:
              </label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                {availableCompanies.map(comp => {
                  const isSelected = selectedCompany === comp;
                  const compTickets = readyTickets.filter(t => (t.companyName?.trim() || 'Sin App') === comp);
                  const countInComp = compTickets.length;
                  const maxInactiveHours = compTickets.length > 0
                    ? Math.max(
                        ...compTickets.map(t => {
                          const refDate = t.lastActivityAt || t.updatedAt || t.createdAt;
                          return Math.max(0, (Date.now() - new Date(refDate).getTime()) / (1000 * 60 * 60));
                        })
                      )
                    : 0;
                  const hasStaleTickets = maxInactiveHours >= 72;
                  const maxInactiveDays = Math.floor(maxInactiveHours / 24);

                  return (
                    <button
                      key={comp}
                      type="button"
                      onClick={() => handleSelectCompany(comp)}
                      title={
                        hasStaleTickets
                          ? `Ticket más antiguo con ${maxInactiveDays} días sin actividad`
                          : undefined
                      }
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '6px 14px',
                        borderRadius: '20px',
                        border: isSelected ? '2px solid #7c3aed' : '1px solid #cbd5e1',
                        backgroundColor: isSelected ? '#f5f3ff' : '#ffffff',
                        color: isSelected ? '#7c3aed' : '#475569',
                        fontWeight: isSelected ? 700 : 500,
                        fontSize: '0.82rem',
                        cursor: 'pointer',
                        transition: 'all 0.15s ease'
                      }}
                    >
                      <Building2 size={13} color={isSelected ? '#7c3aed' : '#64748b'} />
                      <span>{comp}</span>
                      <span style={{
                        backgroundColor: isSelected ? '#7c3aed' : '#e2e8f0',
                        color: isSelected ? '#ffffff' : '#475569',
                        padding: '1px 6px',
                        borderRadius: '10px',
                        fontSize: '0.72rem',
                        fontWeight: 700
                      }}>
                        {countInComp}
                      </span>
                      {hasStaleTickets && (
                        <span
                          aria-label={`Más de 3 días sin actividad (${maxInactiveDays}d)`}
                          style={{
                            width: '7px',
                            height: '7px',
                            borderRadius: '50%',
                            backgroundColor: '#f59e0b',
                            boxShadow: '0 0 0 2px #fef3c7',
                            flexShrink: 0
                          }}
                        />
                      )}
                    </button>
                  );
                })}

                {availableCompanies.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleSelectCompany('all')}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '6px 14px',
                      borderRadius: '20px',
                      border: selectedCompany === 'all' ? '2px solid #7c3aed' : '1px dashed #cbd5e1',
                      backgroundColor: selectedCompany === 'all' ? '#f5f3ff' : '#ffffff',
                      color: selectedCompany === 'all' ? '#7c3aed' : '#64748b',
                      fontWeight: selectedCompany === 'all' ? 700 : 500,
                      fontSize: '0.82rem',
                      cursor: 'pointer',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <span>Todas las Apps</span>
                    <span style={{
                      backgroundColor: selectedCompany === 'all' ? '#7c3aed' : '#e2e8f0',
                      color: selectedCompany === 'all' ? '#ffffff' : '#475569',
                      padding: '1px 6px',
                      borderRadius: '10px',
                      fontSize: '0.72rem',
                      fontWeight: 700
                    }}>
                      {readyTickets.length}
                    </span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Seleccionar tickets */}
          <div>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: '0.6rem'
            }}>
              <label style={{ fontSize: '0.88rem', fontWeight: 700, color: '#1e293b' }}>
                Tickets a Desplegar ({selectedTickets.length} de {displayedTickets.length} seleccionados):
              </label>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  onClick={selectAll}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#7c3aed',
                    fontSize: '0.78rem',
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  Seleccionar todos
                </button>
                <span style={{ color: '#cbd5e1' }}>|</span>
                <button
                  type="button"
                  onClick={deselectAll}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#64748b',
                    fontSize: '0.78rem',
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  Deseleccionar
                </button>
              </div>
            </div>

            {displayedTickets.length === 0 ? (
              <div style={{
                padding: '2rem',
                textAlign: 'center',
                backgroundColor: '#f8fafc',
                borderRadius: '10px',
                border: '1px dashed #cbd5e1',
                color: '#64748b',
                fontSize: '0.85rem'
              }}>
                No hay tickets listos para la aplicación seleccionada.
              </div>
            ) : (
              <div style={{
                maxHeight: '220px',
                overflowY: 'auto',
                border: '1px solid #e2e8f0',
                borderRadius: '10px',
                backgroundColor: '#f8fafc',
                padding: '4px'
              }}>
                {displayedTickets.map(t => {
                  const isChecked = selectedIds.has(t.id);
                  return (
                    <div
                      key={t.id}
                      onClick={() => toggleSelect(t.id)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '0.6rem 0.75rem',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        backgroundColor: isChecked ? '#ffffff' : 'transparent',
                        border: isChecked ? '1px solid #ddd6fe' : '1px solid transparent',
                        marginBottom: '3px',
                        transition: 'all 0.15s ease'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: 1, minWidth: 0 }}>
                        {isChecked ? (
                          <CheckSquare size={18} color="#7c3aed" style={{ flexShrink: 0 }} />
                        ) : (
                          <Square size={18} color="#94a3b8" style={{ flexShrink: 0 }} />
                        )}
                        <span style={{
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          color: '#7c3aed',
                          backgroundColor: '#f5f3ff',
                          padding: '1px 6px',
                          borderRadius: '4px',
                          border: '1px solid #ede9fe',
                          flexShrink: 0
                        }}>
                          #{t.id.slice(-6).toUpperCase()}
                        </span>
                        <span style={{
                          fontSize: '0.84rem',
                          fontWeight: 600,
                          color: '#1e293b',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis'
                        }}>
                          {t.title}
                        </span>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                        {t.companyName && (
                          <span style={{
                            fontSize: '0.72rem',
                            color: '#475569',
                            backgroundColor: '#f1f5f9',
                            padding: '2px 6px',
                            borderRadius: '4px',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '3px'
                          }}>
                            <Building2 size={11} />
                            {t.companyName}
                          </span>
                        )}
                        <span style={{
                          fontSize: '0.72rem',
                          color: '#64748b',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '3px'
                        }}>
                          <User size={11} />
                          {t.authorName || t.authorEmail}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Resumen de correos consolidados */}
          {selectedTickets.length > 0 && (
            <div style={{
              backgroundColor: '#f0fdf4',
              border: '1px solid #bbf7d0',
              borderRadius: '10px',
              padding: '0.85rem 1rem'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#166534', fontWeight: 700, fontSize: '0.82rem', marginBottom: '6px' }}>
                <Send size={15} />
                <span>
                  Se enviará {totalEmailsToSend === 1 ? '1 solo correo consolidado' : `${totalEmailsToSend} correos consolidados (agrupados por usuario y aplicación)`}:
                </span>
              </div>
              <ul style={{ margin: 0, paddingLeft: '1.25rem', fontSize: '0.8rem', color: '#15803d', lineHeight: '1.5' }}>
                {Object.entries(groupsByAuthorAndApp).map(([key, g]) => (
                  <li key={key}>
                    <strong>{g.authorName}</strong> ({g.authorEmail}) • <strong>{g.companyName}</strong>: <strong>{g.count} ticket{g.count > 1 ? 's' : ''}</strong> en un único email.
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Versión / Versiones Desplegadas */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.4rem' }}>
              <label style={{ fontSize: '0.88rem', fontWeight: 700, color: '#1e293b', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Tag size={15} color="#7c3aed" />
                Versión(es) Desplegada(s) (Opcional):
              </label>
              <span style={{ fontSize: '0.72rem', color: '#64748b' }}>Campo libre / multilínea</span>
            </div>
            <textarea
              value={deployVersion}
              onChange={e => setDeployVersion(e.target.value)}
              placeholder="Ej: Front: v1.12.4&#10;API: v2.3.0&#10;(o pega directamente el texto de versiones del release)"
              rows={2}
              style={{
                width: '100%',
                padding: '0.65rem 0.75rem',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                fontSize: '0.84rem',
                fontFamily: 'inherit',
                resize: 'vertical',
                outline: 'none',
                boxSizing: 'border-box',
                backgroundColor: '#f8fafc'
              }}
            />
            <p style={{ margin: '4px 0 0 0', fontSize: '0.74rem', color: '#64748b', display: 'flex', alignItems: 'center', gap: '4px' }}>
              <Info size={12} />
              Quedará visible en el ticket para que el usuario sepa qué versión tiene los cambios.
            </p>
          </div>

          {/* Notas de la release / despliegue */}
          <div>
            <label style={{ display: 'block', fontSize: '0.88rem', fontWeight: 700, color: '#1e293b', marginBottom: '0.4rem' }}>
              Notas o Mensaje del Despliegue (Opcional):
            </label>
            <textarea
              value={releaseNotes}
              onChange={e => setReleaseNotes(e.target.value)}
              placeholder="Ej: Se desplegó la versión con las correcciones en el módulo de facturación y soporte para exportar PDF. Favor validar los casos..."
              rows={3}
              style={{
                width: '100%',
                padding: '0.75rem',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                fontSize: '0.84rem',
                fontFamily: 'inherit',
                resize: 'vertical',
                outline: 'none',
                boxSizing: 'border-box'
              }}
            />
            <p style={{ margin: '4px 0 0 0', fontSize: '0.75rem', color: '#64748b', display: 'flex', alignItems: 'center', gap: '4px' }}>
              <Info size={12} />
              Este texto se incluirá dentro del correo que recibirán los usuarios.
            </p>
          </div>
        </div>

        {/* Footer */}
        <div style={{
          padding: '1rem 1.5rem',
          backgroundColor: '#f8fafc',
          borderTop: '1px solid #e2e8f0',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'flex-end',
          gap: '10px'
        }}>
          <button
            type="button"
            onClick={onClose}
            disabled={isDeploying}
            style={{
              padding: '0.5rem 1rem',
              borderRadius: '8px',
              border: '1px solid #cbd5e1',
              backgroundColor: '#ffffff',
              color: '#475569',
              fontSize: '0.85rem',
              fontWeight: 600,
              cursor: isDeploying ? 'not-allowed' : 'pointer'
            }}
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleDeploy}
            disabled={isDeploying || selectedTickets.length === 0}
            style={{
              padding: '0.5rem 1.25rem',
              borderRadius: '8px',
              border: 'none',
              backgroundColor: selectedTickets.length === 0 || isDeploying ? '#cbd5e1' : '#7c3aed',
              color: '#ffffff',
              fontSize: '0.85rem',
              fontWeight: 700,
              cursor: selectedTickets.length === 0 || isDeploying ? 'not-allowed' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              boxShadow: selectedTickets.length === 0 || isDeploying ? 'none' : '0 2px 4px rgba(124, 58, 237, 0.3)'
            }}
          >
            <Rocket size={16} />
            <span>{isDeploying ? 'Desplegando...' : `Desplegar ${selectedTickets.length} Caso${selectedTickets.length > 1 ? 's' : ''}`}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
