import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  EmailerClient,
  EmailerReportSections,
  isUserAuthorizedForEmailer
} from '../../types/emailer';
import { emailerService } from '../../services/emailerService';
import { ClientSelectorDrawer } from './ClientSelectorDrawer';
import { ClientModal } from './ClientModal';
import { DictationInputBox } from './DictationInputBox';
import { ReportSectionsEditor } from './ReportSectionsEditor';
import { EmailPreviewCard } from './EmailPreviewCard';
import { sanitizeHtml } from '../../utils/htmlSanitizer';
import {
  Mail,
  Sparkles,
  Lock,
  Building2,
  Calendar,
  History,
  CheckCircle,
  AlertCircle,
  Eye,
  FileEdit,
  ArrowLeft
} from 'lucide-react';

export const EmailerMainView: React.FC = () => {
  const { currentUser } = useAuth();
  const { toast } = useToast();

  const isAuthorized = isUserAuthorizedForEmailer(currentUser?.email);

  const [clients, setClients] = useState<EmailerClient[]>([]);
  const [selectedClient, setSelectedClient] = useState<EmailerClient | null>(null);
  const [isClientModalOpen, setIsClientModalOpen] = useState(false);
  const [clientToEdit, setClientToEdit] = useState<EmailerClient | null>(null);

  // Note dictation and AI generation
  const [rawNotes, setRawNotes] = useState('');
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);

  // Active view mode: 'edit' or 'preview'
  const [viewMode, setViewMode] = useState<'edit' | 'preview'>('edit');

  // Working Report Sections
  const [currentSections, setCurrentSections] = useState<EmailerReportSections | null>(null);

  // Show previous report drawer/modal
  const [showHistoryModal, setShowHistoryModal] = useState(false);

  // Load clients
  useEffect(() => {
    if (!isAuthorized) return;
    const unsub = emailerService.subscribeClients(
      (list) => {
        setClients(list);
        if (!selectedClient && list.length > 0) {
          setSelectedClient(list[0]);
        } else if (selectedClient) {
          const found = list.find((c) => c.id === selectedClient.id);
          if (found) setSelectedClient(found);
        }
      },
      (err) => {
        toast.error(err.message || 'No se pudieron cargar los clientes desde Firestore', 'Error');
      }
    );
    return () => unsub();
  }, [isAuthorized, selectedClient?.id]);

  // When client changes, initialize or reset editor if needed
  useEffect(() => {
    if (selectedClient && !currentSections) {
      // Default empty structured template
      setCurrentSections({
        statusLight: 'green',
        statusMessage: 'Todo OK',
        subject: `[Reporte NPR] [VERDE] Todo OK - ${selectedClient.companyName}`,
        abstract: `Reporte semanal de avance y estado de servicios para ${selectedClient.companyName}.`,
        milestones: selectedClient.milestones && selectedClient.milestones.length > 0 ? selectedClient.milestones : [
          {
            id: 'ms_1',
            title: 'Hito 1: Levantamiento y Maqueta UX',
            targetDate: 'Semana 2',
            status: 'completed'
          },
          {
            id: 'ms_2',
            title: 'Hito 2: Automatización y Procesos Core',
            targetDate: 'Semana 5',
            status: 'completed'
          },
          {
            id: 'ms_3',
            title: 'Hito 3: Conexión ERP & APIs Externas',
            targetDate: 'Semana 8',
            revisedDate: 'Semana 10',
            status: 'delayed',
            delayOwner: 'third_party',
            delayOwnerName: 'ERP Visual Trans',
            delayReason: 'Demora del proveedor en habilitar endpoints de pruebas'
          },
          {
            id: 'ms_4',
            title: 'Hito 4: Puesta en Producción (Go-Live)',
            targetDate: 'Semana 11',
            status: 'pending'
          }
        ],
        statusBullets: [
          {
            title: 'Continuidad Operativa',
            description: 'Sistemas y requerimientos operando con normalidad.'
          }
        ],
        expectedActions: [
          {
            action: 'Revisión y validación de los entregables compartidos',
            dueDate: 'Próxima semana'
          }
        ],
        blockers: [],
        pastWeekWork: [
          'Seguimiento y resolución de tickets en plataforma',
          'Ajustes y soporte técnico según lo planificado'
        ],
        nextWeekWork: [
          'Continuidad de soporte y despliegues programados'
        ],
        scheduleDeviations: []
      });
    }
  }, [selectedClient]);

  // Security gate check
  if (!isAuthorized) {
    return (
      <div style={{
        minHeight: '70vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '2rem'
      }}>
        <div style={{
          backgroundColor: '#ffffff',
          borderRadius: '16px',
          border: '1px solid #fee2e2',
          padding: '2.5rem',
          maxWidth: '480px',
          textAlign: 'center',
          boxShadow: '0 10px 25px -5px rgba(239, 68, 68, 0.1)'
        }}>
          <div style={{
            width: '56px',
            height: '56px',
            borderRadius: '50%',
            backgroundColor: '#fee2e2',
            color: '#ef4444',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 1.25rem'
          }}>
            <Lock size={28} />
          </div>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#991b1b', marginBottom: '0.5rem' }}>
            Acceso Restringido al Módulo Emailer
          </h2>
          <p style={{ fontSize: '0.85rem', color: '#64748b', lineHeight: 1.6, marginBottom: '1.5rem' }}>
            Esta herramienta de generación de reportes semanales está reservada exclusivamente para la administración de NPR (<code>brain@npr.cl</code>, <code>bladerunner@npr.cl</code>, <code>boss@npr.cl</code>).
          </p>
        </div>
      </div>
    );
  }

  // Handle Save Client
  const handleSaveClient = async (clientData: {
    id?: string;
    companyName: string;
    clientName: string;
    recipientEmails: string[];
    notes?: string;
  }) => {
    try {
      const id = await emailerService.saveClient(clientData, currentUser?.id || 'admin');
      toast.success('Empresa cliente guardada correctamente', 'Cliente Guardado');
      const updated = clients.find((c) => c.id === id);
      if (updated) setSelectedClient(updated);
    } catch (e) {
      console.error(e);
      toast.error('No se pudo guardar el cliente', 'Error');
    }
  };

  // Generate with AI
  const handleGenerateAI = async () => {
    if (!selectedClient) {
      toast.warning('Por favor selecciona una empresa primero', 'Selecciona Cliente');
      return;
    }
    if (!rawNotes.trim()) {
      toast.warning('Por favor escribe o dicta algunas notas antes de generar', 'Notas Vacías');
      return;
    }

    try {
      setGenerating(true);
      const structured = await emailerService.generateReportWithAI({
        companyName: selectedClient.companyName,
        clientName: selectedClient.clientName,
        rawNotes,
        previousReport: selectedClient.lastReportSections
      });

      setCurrentSections(structured);
      toast.success('Reporte estructurado exitosamente en 8 secciones', 'IA Procesada');
    } catch (err) {
      console.error('Error in AI generator:', err);
      toast.error('Ocurrió un problema al procesar con IA', 'Error');
    } finally {
      setGenerating(false);
    }
  };

  // Mark as sent and save
  const handleMarkAsSentAndSave = async () => {
    if (!selectedClient || !currentSections) return;
    try {
      setSaving(true);
      await emailerService.saveSentReport({
        clientId: selectedClient.id,
        companyName: selectedClient.companyName,
        clientName: selectedClient.clientName,
        recipientEmails: selectedClient.recipientEmails,
        sections: currentSections,
        htmlContent: selectedClient.lastReportHtml || '',
        rawInputNotes: rawNotes,
        sentBy: currentUser?.email || 'brain@npr.cl',
        senderName: currentUser?.name || 'Equipo NPR',
        sendCopy: false
      });
      toast.success('Reporte guardado en el historial de la empresa', 'Historial Actualizado');
    } catch (e) {
      console.error('Error saving sent report:', e);
      toast.error('No se pudo guardar el reporte', 'Error');
    } finally {
      setSaving(false);
    }
  };

  // Direct send via Resend
  const handleSendViaResend = async (sendCopy: boolean) => {
    if (!selectedClient || !currentSections) return;
    try {
      setSaving(true);
      await emailerService.saveSentReport({
        clientId: selectedClient.id,
        companyName: selectedClient.companyName,
        clientName: selectedClient.clientName,
        recipientEmails: selectedClient.recipientEmails,
        sections: currentSections,
        htmlContent: selectedClient.lastReportHtml || '',
        rawInputNotes: rawNotes,
        sentBy: currentUser?.email || 'brain@npr.cl',
        senderName: currentUser?.name || 'Equipo NPR',
        sendCopy
      });
      toast.success(
        `Reporte enviado a [${selectedClient.recipientEmails.join(', ')}]${sendCopy ? ` (con copia a ${currentUser?.email})` : ''}`,
        'Email Despachado'
      );
    } catch (e) {
      console.error('Error sending report via Resend:', e);
      toast.error('Ocurrió un error al despachar el correo', 'Error de Envío');
    } finally {
      setSaving(false);
    }
  };

  const handleLoadPrevious = () => {
    if (selectedClient?.lastReportSections) {
      setCurrentSections(selectedClient.lastReportSections);
      toast.info('Se cargó la estructura del último reporte', 'Contexto Cargado');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', paddingBottom: '2rem' }}>
      {/* Top Banner / Breadcrumb */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '1rem',
        backgroundColor: '#ffffff',
        padding: '1rem 1.5rem',
        borderRadius: '12px',
        border: '1px solid #e2e8f0',
        boxShadow: '0 1px 3px rgba(0,0,0,0.03)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <div style={{
            width: '42px',
            height: '42px',
            borderRadius: '10px',
            background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
            color: '#ffffff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 4px 6px -1px rgba(2, 132, 199, 0.25)'
          }}>
            <Mail size={22} />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <h2 style={{ fontSize: '1.2rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                NPR Emailer
              </h2>
              <span style={{
                fontSize: '0.7rem',
                fontWeight: 700,
                backgroundColor: '#e0f2fe',
                color: '#0369a1',
                padding: '2px 8px',
                borderRadius: '9999px'
              }}>
                Reportes Semanales
              </span>
            </div>
            <p style={{ fontSize: '0.78rem', color: '#64748b', margin: 0 }}>
              Genera reportes por voz o texto con IA, edita las 8 secciones y copia directo a Gmail con estilo corporativo.
            </p>
          </div>
        </div>

        {/* View Switcher: Edit vs Preview */}
        <div style={{ display: 'flex', backgroundColor: '#f1f5f9', padding: '0.25rem', borderRadius: '8px', gap: '4px' }}>
          <button
            type="button"
            onClick={() => setViewMode('edit')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '5px',
              padding: '0.4rem 0.85rem',
              borderRadius: '6px',
              border: 'none',
              fontSize: '0.8rem',
              fontWeight: 700,
              cursor: 'pointer',
              backgroundColor: viewMode === 'edit' ? '#ffffff' : 'transparent',
              color: viewMode === 'edit' ? '#0284c7' : '#64748b',
              boxShadow: viewMode === 'edit' ? '0 1px 2px rgba(0,0,0,0.08)' : 'none'
            }}
          >
            <FileEdit size={15} /> Editor de Secciones
          </button>
          <button
            type="button"
            onClick={() => setViewMode('preview')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '5px',
              padding: '0.4rem 0.85rem',
              borderRadius: '6px',
              border: 'none',
              fontSize: '0.8rem',
              fontWeight: 700,
              cursor: 'pointer',
              backgroundColor: viewMode === 'preview' ? '#ffffff' : 'transparent',
              color: viewMode === 'preview' ? '#0284c7' : '#64748b',
              boxShadow: viewMode === 'preview' ? '0 1px 2px rgba(0,0,0,0.08)' : 'none'
            }}
          >
            <Eye size={15} /> Vista Previa & Copiar (Gmail)
          </button>
        </div>
      </div>

      {/* Main Grid: Sidebar Clients + Main Content */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: '320px 1fr',
        gap: '1.25rem',
        alignItems: 'start'
      }}>
        {/* Left Column: Client Selector Drawer */}
        <ClientSelectorDrawer
          clients={clients}
          selectedClient={selectedClient}
          onSelectClient={(c) => setSelectedClient(c)}
          onOpenNewClientModal={() => {
            setClientToEdit(null);
            setIsClientModalOpen(true);
          }}
          onEditClient={(c) => {
            setClientToEdit(c);
            setIsClientModalOpen(true);
          }}
        />

        {/* Right Column: Work Area */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {selectedClient ? (
            <>
              {/* Selected Client Summary Header */}
              <div style={{
                backgroundColor: '#ffffff',
                borderRadius: '12px',
                border: '1px solid #e2e8f0',
                padding: '1rem 1.25rem',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '0.75rem'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                  <Building2 size={22} color="#0284c7" />
                  <div>
                    <h3 style={{ fontSize: '1rem', fontWeight: 800, margin: 0, color: '#0f172a' }}>
                      {selectedClient.companyName}
                    </h3>
                    <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
                      Contacto: <strong>{selectedClient.clientName}</strong> • {selectedClient.recipientEmails.join(', ') || 'Sin emails'}
                    </span>
                  </div>
                </div>

                {/* Right context info */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  {selectedClient.lastReportSentAt && (
                    <button
                      type="button"
                      onClick={() => setShowHistoryModal(true)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        color: '#0284c7',
                        backgroundColor: '#f0f9ff',
                        border: '1px solid #bae6fd',
                        borderRadius: '6px',
                        padding: '0.35rem 0.65rem',
                        cursor: 'pointer'
                      }}
                    >
                      <History size={13} /> Ver Último Envío
                    </button>
                  )}
                </div>
              </div>

              {/* Dictation / Notes Input Box */}
              <DictationInputBox
                value={rawNotes}
                onChange={setRawNotes}
                onGenerateAI={handleGenerateAI}
                generating={generating}
                onClear={() => setRawNotes('')}
                hasPreviousReport={!!selectedClient.lastReportSections}
                onLoadPreviousReport={handleLoadPrevious}
              />

              {/* Edit Mode vs Preview Mode */}
              {viewMode === 'edit' ? (
                currentSections && (
                  <ReportSectionsEditor
                    sections={currentSections}
                    onChange={setCurrentSections}
                    companyName={selectedClient.companyName}
                  />
                )
              ) : (
                currentSections && (
                  <EmailPreviewCard
                    client={selectedClient}
                    sections={currentSections}
                    onSendViaResend={handleSendViaResend}
                    onMarkAsSentAndSave={handleMarkAsSentAndSave}
                    saving={saving}
                    senderEmail={currentUser?.email}
                    senderName={currentUser?.name}
                  />
                )
              )}
            </>
          ) : (
            <div style={{
              backgroundColor: '#ffffff',
              borderRadius: '12px',
              border: '1px solid #e2e8f0',
              padding: '3rem',
              textAlign: 'center',
              color: '#94a3b8'
            }}>
              <Building2 size={48} style={{ margin: '0 auto 1rem', opacity: 0.4 }} />
              <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#334155', marginBottom: '0.5rem' }}>
                Selecciona o crea una empresa
              </h3>
              <p style={{ fontSize: '0.85rem', maxWidth: '380px', margin: '0 auto 1.5rem' }}>
                Elige una empresa cliente de la lista lateral o registra una nueva para comenzar a dictar y redactar su reporte semanal.
              </p>
              <button
                type="button"
                onClick={() => {
                  setClientToEdit(null);
                  setIsClientModalOpen(true);
                }}
                style={{
                  backgroundColor: '#0284c7',
                  color: 'white',
                  border: 'none',
                  padding: '0.6rem 1.25rem',
                  borderRadius: '8px',
                  fontWeight: 700,
                  fontSize: '0.85rem',
                  cursor: 'pointer'
                }}
              >
                + Registrar Empresa
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Client Modal */}
      <ClientModal
        isOpen={isClientModalOpen}
        onClose={() => setIsClientModalOpen(false)}
        onSave={handleSaveClient}
        clientToEdit={clientToEdit}
      />

      {/* Previous Report Inspection Modal */}
      {showHistoryModal && selectedClient?.lastReportSections && (
        <div style={{
          position: 'fixed',
          inset: 0,
          backgroundColor: 'rgba(15, 23, 42, 0.65)',
          backdropFilter: 'blur(4px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 160,
          padding: '1rem'
        }}>
          <div style={{
            backgroundColor: '#ffffff',
            borderRadius: '16px',
            width: '100%',
            maxWidth: '750px',
            maxHeight: '90vh',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)'
          }}>
            <div style={{
              padding: '1rem 1.5rem',
              borderBottom: '1px solid #f1f5f9',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              backgroundColor: '#f8fafc'
            }}>
              <div>
                <h3 style={{ fontSize: '1rem', fontWeight: 800, margin: 0, color: '#0f172a' }}>
                  Último Reporte Enviado a {selectedClient.companyName}
                </h3>
                <span style={{ fontSize: '0.72rem', color: '#64748b' }}>
                  Enviado el {new Date(selectedClient.lastReportSentAt!).toLocaleString('es-CL')}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowHistoryModal(false)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#64748b',
                  cursor: 'pointer',
                  fontWeight: 700,
                  fontSize: '1rem'
                }}
              >
                ✕
              </button>
            </div>

            <div style={{ padding: '1.5rem', overflowY: 'auto' }}>
              {selectedClient.lastReportHtml ? (
                <div dangerouslySetInnerHTML={{ __html: sanitizeHtml(selectedClient.lastReportHtml) }} />
              ) : (
                <pre style={{ fontSize: '0.8rem', whiteSpace: 'pre-wrap', backgroundColor: '#f8fafc', padding: '1rem', borderRadius: '8px' }}>
                  {JSON.stringify(selectedClient.lastReportSections, null, 2)}
                </pre>
              )}
            </div>

            <div style={{ padding: '1rem 1.5rem', borderTop: '1px solid #f1f5f9', display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
              <button
                type="button"
                onClick={() => {
                  handleLoadPrevious();
                  setShowHistoryModal(false);
                }}
                style={{
                  padding: '0.5rem 1rem',
                  backgroundColor: '#0284c7',
                  color: '#ffffff',
                  borderRadius: '8px',
                  border: 'none',
                  fontWeight: 700,
                  fontSize: '0.8rem',
                  cursor: 'pointer'
                }}
              >
                Copiar esta estructura al editor actual
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
