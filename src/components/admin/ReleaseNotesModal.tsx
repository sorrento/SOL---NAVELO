import React, { useState, useEffect, useMemo } from 'react';
import { 
  X, 
  FileText, 
  Sparkles, 
  Download, 
  Layers, 
  Calendar, 
  CheckCircle2, 
  AlertCircle, 
  RefreshCw, 
  History, 
  Trash2, 
  Globe, 
  ExternalLink,
  ChevronRight,
  Filter
} from 'lucide-react';
import { Ticket } from '../../types/ticket';
import { ReleaseReport } from '../../types/releaseReport';
import { isVersionInRange, parseDeployVersion, compareDeployVersions } from '../../utils/versionHelper';
import { releaseReportService } from '../../services/releaseReportService';
import { ticketService } from '../../services/ticketService';
import { createReleaseNotesPdf } from '../../utils/pdfReportGenerator';
import { useAuth } from '../../context/AuthContext';

interface ReleaseNotesModalProps {
  isOpen: boolean;
  onClose: () => void;
  allTickets: Ticket[];
  companies: string[];
}

export const ReleaseNotesModal: React.FC<ReleaseNotesModalProps> = ({
  isOpen,
  onClose,
  allTickets,
  companies
}) => {
  const { currentUser } = useAuth();
  const [activeTab, setActiveTab] = useState<'generate' | 'history'>('generate');

  // Form states
  const [selectedProject, setSelectedProject] = useState<string>('');
  const [fromVersion, setFromVersion] = useState<string>('');
  const [toVersion, setToVersion] = useState<string>('');
  const [language, setLanguage] = useState<string>('es');

  // Generation & progress
  const [isGenerating, setIsGenerating] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [currentReport, setCurrentReport] = useState<ReleaseReport | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // History
  const [savedReports, setSavedReports] = useState<ReleaseReport[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);

  // Inicializar proyecto por defecto
  useEffect(() => {
    if (companies.length > 0 && !selectedProject) {
      setSelectedProject(companies[0]);
    }
  }, [companies, selectedProject]);

  // Cargar historial
  const loadHistory = async () => {
    setIsLoadingHistory(true);
    try {
      const reports = await releaseReportService.getReports(selectedProject || undefined);
      setSavedReports(reports);
    } catch (err) {
      console.error('Error cargando historial:', err);
    } finally {
      setIsLoadingHistory(false);
    }
  };

  useEffect(() => {
    if (isOpen && activeTab === 'history') {
      loadHistory();
    }
  }, [isOpen, activeTab, selectedProject]);

  // Obtener todas las versiones distintas registradas en los tickets del proyecto seleccionado
  const availableVersions = useMemo(() => {
    if (!selectedProject) return [];
    const versionsSet = new Set<string>();
    allTickets
      .filter(t => (t.companyName || '').toLowerCase() === selectedProject.toLowerCase())
      .forEach(t => {
        if (t.deployVersion && t.deployVersion.trim()) {
          versionsSet.add(t.deployVersion.trim());
        }
      });
    // Ordenar versiones de menor a mayor
    return Array.from(versionsSet).sort(compareDeployVersions);
  }, [allTickets, selectedProject]);

  // Actualizar versión inicial y final al cambiar proyecto o versiones disponibles
  useEffect(() => {
    if (availableVersions.length > 0) {
      setFromVersion(availableVersions[0]);
      setToVersion(availableVersions[availableVersions.length - 1]);
    } else {
      setFromVersion('');
      setToVersion('');
    }
  }, [availableVersions]);

  // Filtrar tickets del proyecto en el rango de versión seleccionado
  const matchingTickets = useMemo(() => {
    if (!selectedProject || !fromVersion || !toVersion) return [];
    return allTickets.filter(t => {
      const projectMatches = (t.companyName || '').toLowerCase() === selectedProject.toLowerCase();
      if (!projectMatches) return false;
      if (!t.deployVersion) return false;
      return isVersionInRange(t.deployVersion, fromVersion, toVersion);
    });
  }, [allTickets, selectedProject, fromVersion, toVersion]);

  if (!isOpen) return null;

  // Generar con IA
  const handleGenerate = async () => {
    if (!selectedProject || !fromVersion || !toVersion) {
      setErrorMsg('Por favor completa el proyecto y el rango de versiones.');
      return;
    }

    if (matchingTickets.length === 0) {
      setErrorMsg(`No se han encontrado tickets en este rango (${fromVersion} a ${toVersion}) para ${selectedProject}. Puedes ajustar los valores de versión.`);
      return;
    }

    setErrorMsg(null);
    setSuccessMsg(null);
    setIsGenerating(true);

    try {
      // Obtener el contenido enriquecido de cada ticket, incluyendo comentarios de resolución técnica
      const ticketsPayload = await Promise.all(
        matchingTickets.map(async (t) => {
          let fullDetails = t.description || '';
          try {
            const comments = await ticketService.getComments(t.id);
            if (comments && comments.length > 0) {
              const devComments = comments
                .filter(c => c.content && c.content.trim())
                .map(c => `[Comentario por ${c.authorName} (${c.authorRole})]: ${c.content}`);
              if (devComments.length > 0) {
                fullDetails += `\n\n--- Hilo y notas de resolución técnica ---\n` + devComments.join('\n');
              }
            }
          } catch (commErr) {
            console.warn(`No se pudieron cargar comentarios para el ticket #${t.id}:`, commErr);
          }

          return {
            id: t.id,
            title: t.title,
            category: t.category,
            description: fullDetails,
            deployVersion: t.deployVersion
          };
        })
      );

      const aiResult = await releaseReportService.generateWithAI({
        projectName: selectedProject,
        fromVersion,
        toVersion,
        language,
        tickets: ticketsPayload
      });

      const reportId = `rep_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const newReport: ReleaseReport = {
        id: reportId,
        projectName: selectedProject,
        fromVersion,
        toVersion,
        language,
        summary: aiResult.summary,
        improvements: aiResult.improvements,
        bugFixes: aiResult.bugFixes,
        otherChanges: aiResult.otherChanges,
        markdownFull: aiResult.markdownFull,
        ticketIds: matchingTickets.map(t => t.id),
        ticketCount: matchingTickets.length,
        createdBy: currentUser?.name || 'Dev User',
        createdByEmail: currentUser?.email || 'dev@artbpo.com',
        createdAt: new Date().toISOString()
      };

      setCurrentReport(newReport);

      // Guardar informe en la base de datos
      await releaseReportService.saveReport(newReport);
      setSuccessMsg('¡Informe generado y guardado correctamente!');
    } catch (err: any) {
      console.error('Error generando notas de versión:', err);
      setErrorMsg(err?.message || 'Error al procesar con IA');
    } finally {
      setIsGenerating(false);
    }
  };

  // Descargar y subir a Storage
  const handleExportPdf = async (reportToExport: ReleaseReport) => {
    setIsExportingPdf(true);
    try {
      // Tickets que componen este informe
      const reportTickets = allTickets.filter(t => reportToExport.ticketIds.includes(t.id));

      const { blob, doc } = await createReleaseNotesPdf({
        projectName: reportToExport.projectName,
        fromVersion: reportToExport.fromVersion,
        toVersion: reportToExport.toVersion,
        createdAt: reportToExport.createdAt,
        language: reportToExport.language,
        summary: reportToExport.summary,
        improvements: reportToExport.improvements,
        bugFixes: reportToExport.bugFixes,
        otherChanges: reportToExport.otherChanges,
        tickets: reportTickets.length > 0 ? reportTickets : reportToExport.ticketIds.map(id => ({ id, title: `Ticket #${id}` }))
      });

      // 1. Descarga local para el usuario inmediatamente
      const filename = `Release_${reportToExport.projectName.replace(/\s+/g, '_')}_${reportToExport.fromVersion}_to_${reportToExport.toVersion}.pdf`;
      doc.save(filename);

      // 2. Subir a Storage para consulta a posteriori si aún no tiene pdfUrl
      if (!reportToExport.pdfUrl) {
        const uploadRes = await releaseReportService.uploadPdf(reportToExport.id, blob);
        const updatedReport = {
          ...reportToExport,
          pdfUrl: uploadRes.pdfUrl,
          pdfStoragePath: uploadRes.pdfStoragePath
        };
        await releaseReportService.saveReport(updatedReport);
        if (currentReport?.id === updatedReport.id) {
          setCurrentReport(updatedReport);
        }
      }
    } catch (err: any) {
      console.error('Error exportando PDF:', err);
      alert('Error exportando PDF: ' + (err?.message || err));
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleDeleteReport = async (id: string) => {
    if (!window.confirm('¿Deseas eliminar este informe guardado?')) return;
    await releaseReportService.deleteReport(id);
    setSavedReports(prev => prev.filter(r => r.id !== id));
    if (currentReport?.id === id) {
      setCurrentReport(null);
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
      zIndex: 1000,
      padding: '1.25rem'
    }}>
      <div style={{
        backgroundColor: '#ffffff',
        borderRadius: '16px',
        width: '100%',
        maxWidth: '960px',
        maxHeight: '92vh',
        display: 'flex',
        flexDirection: 'column',
        boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
        overflow: 'hidden',
        border: '1px solid #e2e8f0'
      }}>
        {/* Cabecera del Modal */}
        <div style={{
          padding: '1.25rem 1.75rem',
          borderBottom: '1px solid #e2e8f0',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          background: 'linear-gradient(90deg, #f8fafc 0%, #ffffff 100%)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div style={{
              width: '42px',
              height: '42px',
              borderRadius: '10px',
              background: 'linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#ffffff',
              boxShadow: '0 4px 6px -1px rgba(79, 70, 229, 0.3)'
            }}>
              <FileText size={22} />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <h2 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 800, color: '#0f172a' }}>
                  Generador de Release Notes & PDF
                </h2>
                <span style={{
                  fontSize: '0.68rem',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  padding: '2px 8px',
                  borderRadius: '12px',
                  backgroundColor: '#e0e7ff',
                  color: '#4338ca',
                  letterSpacing: '0.5px'
                }}>
                  Dev Tool
                </span>
              </div>
              <p style={{ margin: '2px 0 0 0', fontSize: '0.8rem', color: '#64748b' }}>
                Filtra despliegues por versión, genera resumen ejecutivo y exporta documento oficial
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            {/* Pestañas */}
            <div style={{
              display: 'flex',
              backgroundColor: '#f1f5f9',
              padding: '3px',
              borderRadius: '8px',
              gap: '2px',
              marginRight: '8px'
            }}>
              <button
                onClick={() => setActiveTab('generate')}
                style={{
                  padding: '6px 14px',
                  fontSize: '0.8rem',
                  fontWeight: 600,
                  borderRadius: '6px',
                  border: 'none',
                  cursor: 'pointer',
                  backgroundColor: activeTab === 'generate' ? '#ffffff' : 'transparent',
                  color: activeTab === 'generate' ? '#1e293b' : '#64748b',
                  boxShadow: activeTab === 'generate' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '5px'
                }}
              >
                <Sparkles size={14} color="#6366f1" />
                Generador
              </button>
              <button
                onClick={() => setActiveTab('history')}
                style={{
                  padding: '6px 14px',
                  fontSize: '0.8rem',
                  fontWeight: 600,
                  borderRadius: '6px',
                  border: 'none',
                  cursor: 'pointer',
                  backgroundColor: activeTab === 'history' ? '#ffffff' : 'transparent',
                  color: activeTab === 'history' ? '#1e293b' : '#64748b',
                  boxShadow: activeTab === 'history' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '5px'
                }}
              >
                <History size={14} />
                Historial Guardado
              </button>
            </div>

            <button
              onClick={onClose}
              style={{
                background: 'none',
                border: 'none',
                color: '#94a3b8',
                cursor: 'pointer',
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
        </div>

        {/* Contenido Principal */}
        <div style={{
          padding: '1.5rem 1.75rem',
          overflowY: 'auto',
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          gap: '1.25rem'
        }}>
          {activeTab === 'generate' ? (
            <>
              {/* Parámetros de Selección */}
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                gap: '1rem',
                backgroundColor: '#f8fafc',
                padding: '1.25rem',
                borderRadius: '12px',
                border: '1px solid #e2e8f0'
              }}>
                {/* 1. Proyecto / App */}
                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>
                    1. Proyecto / App:
                  </label>
                  <select
                    value={selectedProject}
                    onChange={e => setSelectedProject(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '8px 12px',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      fontSize: '0.85rem',
                      fontWeight: 600,
                      backgroundColor: '#ffffff',
                      color: '#0f172a'
                    }}
                  >
                    {companies.map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

                {/* 2. Versión de Inicio */}
                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>
                    2. Versión de Inicio (Desde):
                  </label>
                  {availableVersions.length > 0 ? (
                    <select
                      value={fromVersion}
                      onChange={e => setFromVersion(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '8px 12px',
                        borderRadius: '8px',
                        border: '1px solid #cbd5e1',
                        fontSize: '0.85rem',
                        fontWeight: 600,
                        backgroundColor: '#ffffff',
                        color: '#0f172a',
                        fontFamily: 'monospace'
                      }}
                    >
                      {availableVersions.map(v => (
                        <option key={`from_${v}`} value={v}>
                          {v}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div style={{ padding: '8px 12px', fontSize: '0.8rem', color: '#94a3b8', fontStyle: 'italic', backgroundColor: '#f1f5f9', borderRadius: '8px' }}>
                      Sin versiones desplegadas
                    </div>
                  )}
                </div>

                {/* 3. Versión de Fin */}
                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>
                    3. Versión de Fin (Hasta):
                  </label>
                  {availableVersions.length > 0 ? (
                    <select
                      value={toVersion}
                      onChange={e => setToVersion(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '8px 12px',
                        borderRadius: '8px',
                        border: '1px solid #cbd5e1',
                        fontSize: '0.85rem',
                        fontWeight: 600,
                        backgroundColor: '#ffffff',
                        color: '#0f172a',
                        fontFamily: 'monospace'
                      }}
                    >
                      {availableVersions.map(v => (
                        <option key={`to_${v}`} value={v}>
                          {v}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div style={{ padding: '8px 12px', fontSize: '0.8rem', color: '#94a3b8', fontStyle: 'italic', backgroundColor: '#f1f5f9', borderRadius: '8px' }}>
                      Sin versiones desplegadas
                    </div>
                  )}
                </div>

                {/* 4. Idioma */}
                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>
                    4. Idioma del Informe:
                  </label>
                  <select
                    value={language}
                    onChange={e => setLanguage(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '8px 12px',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      fontSize: '0.85rem',
                      backgroundColor: '#ffffff',
                      color: '#0f172a'
                    }}
                  >
                    <option value="es">🇪🇸 Español</option>
                    <option value="en">🇬🇧 English</option>
                  </select>
                </div>
              </div>

              {/* Indicador de Tickets Coincidentes */}
              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '0.75rem 1rem',
                backgroundColor: matchingTickets.length > 0 ? '#f0fdf4' : '#fffbeb',
                border: `1px solid ${matchingTickets.length > 0 ? '#bbf7d0' : '#fde68a'}`,
                borderRadius: '8px',
                fontSize: '0.84rem'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Filter size={16} color={matchingTickets.length > 0 ? '#16a34a' : '#d97706'} />
                  <span>
                    Tickets detectados en este rango:{' '}
                    <strong style={{ color: matchingTickets.length > 0 ? '#15803d' : '#b45309' }}>
                      {matchingTickets.length} ticket(s)
                    </strong>
                    {availableVersions.length > 0 && (
                      <span style={{ color: '#64748b', fontSize: '0.76rem', marginLeft: '8px' }}>
                        ({availableVersions.length} versiones registradas en {selectedProject})
                      </span>
                    )}
                  </span>
                </div>

                <button
                  onClick={handleGenerate}
                  disabled={isGenerating || matchingTickets.length === 0}
                  style={{
                    backgroundColor: matchingTickets.length > 0 ? '#4f46e5' : '#cbd5e1',
                    color: '#ffffff',
                    padding: '8px 16px',
                    borderRadius: '8px',
                    border: 'none',
                    fontWeight: 700,
                    fontSize: '0.85rem',
                    cursor: matchingTickets.length > 0 && !isGenerating ? 'pointer' : 'not-allowed',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    boxShadow: matchingTickets.length > 0 ? '0 2px 4px rgba(79, 70, 229, 0.3)' : 'none'
                  }}
                >
                  {isGenerating ? (
                    <>
                      <RefreshCw size={15} className="spin" />
                      Procesando con IA...
                    </>
                  ) : (
                    <>
                      <Sparkles size={15} />
                      Generar Release Notes con IA
                    </>
                  )}
                </button>
              </div>

              {/* Mensajes de Alerta */}
              {errorMsg && (
                <div style={{
                  padding: '0.75rem 1rem',
                  backgroundColor: '#fee2e2',
                  border: '1px solid #fca5a5',
                  color: '#b91c1c',
                  borderRadius: '8px',
                  fontSize: '0.82rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px'
                }}>
                  <AlertCircle size={16} />
                  {errorMsg}
                </div>
              )}

              {successMsg && (
                <div style={{
                  padding: '0.75rem 1rem',
                  backgroundColor: '#f0fdf4',
                  border: '1px solid #86efac',
                  color: '#15803d',
                  borderRadius: '8px',
                  fontSize: '0.82rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px'
                }}>
                  <CheckCircle2 size={16} />
                  {successMsg}
                </div>
              )}

              {/* Vista Previa del Informe Generado */}
              {currentReport && (
                <div style={{
                  border: '1px solid #e2e8f0',
                  borderRadius: '12px',
                  backgroundColor: '#ffffff',
                  boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)',
                  overflow: 'hidden'
                }}>
                  <div style={{
                    padding: '1rem 1.25rem',
                    backgroundColor: '#1e1b4b',
                    color: '#ffffff',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center'
                  }}>
                    <div>
                      <div style={{ fontSize: '0.72rem', opacity: 0.8, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                        Vista Previa del Informe
                      </div>
                      <div style={{ fontSize: '1.05rem', fontWeight: 800 }}>
                        {currentReport.projectName} ({currentReport.fromVersion} → {currentReport.toVersion})
                      </div>
                    </div>

                    <button
                      onClick={() => handleExportPdf(currentReport)}
                      disabled={isExportingPdf}
                      style={{
                        backgroundColor: '#ffffff',
                        color: '#4338ca',
                        border: 'none',
                        padding: '8px 16px',
                        borderRadius: '8px',
                        fontWeight: 700,
                        fontSize: '0.85rem',
                        cursor: isExportingPdf ? 'not-allowed' : 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
                      }}
                    >
                      {isExportingPdf ? (
                        <>
                          <RefreshCw size={14} className="spin" />
                          Generando PDF...
                        </>
                      ) : (
                        <>
                          <Download size={14} />
                          Descargar PDF
                        </>
                      )}
                    </button>
                  </div>

                  <div style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                    {/* Resumen */}
                    <div style={{ backgroundColor: '#f8fafc', padding: '1rem', borderRadius: '8px', borderLeft: '4px solid #4f46e5' }}>
                      <h4 style={{ margin: '0 0 6px 0', fontSize: '0.85rem', fontWeight: 700, color: '#1e1b4b', textTransform: 'uppercase' }}>
                        Resumen Ejecutivo
                      </h4>
                      <div 
                        style={{ margin: 0, fontSize: '0.85rem', color: '#334155', lineHeight: 1.5, whiteSpace: 'pre-line' }}
                        dangerouslySetInnerHTML={{
                          __html: currentReport.summary.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
                        }}
                      />
                    </div>

                    {/* Mejoras */}
                    {currentReport.improvements.length > 0 && (
                      <div>
                        <h4 style={{ margin: '0 0 8px 0', fontSize: '0.85rem', fontWeight: 700, color: '#0369a1', textTransform: 'uppercase' }}>
                          ✨ Mejoras y Nuevas Funcionalidades
                        </h4>
                        <ul style={{ margin: 0, paddingLeft: '1.2rem', fontSize: '0.84rem', color: '#1e293b' }}>
                          {currentReport.improvements.map((imp, idx) => (
                            <li 
                              key={idx} 
                              style={{ marginBottom: '6px' }}
                              dangerouslySetInnerHTML={{
                                __html: imp.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
                              }}
                            />
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Bugs */}
                    {currentReport.bugFixes.length > 0 && (
                      <div>
                        <h4 style={{ margin: '0 0 8px 0', fontSize: '0.85rem', fontWeight: 700, color: '#b91c1c', textTransform: 'uppercase' }}>
                          🛠️ Correcciones y Bugs Resueltos
                        </h4>
                        <ul style={{ margin: 0, paddingLeft: '1.2rem', fontSize: '0.84rem', color: '#1e293b' }}>
                          {currentReport.bugFixes.map((bug, idx) => (
                            <li 
                              key={idx} 
                              style={{ marginBottom: '6px' }}
                              dangerouslySetInnerHTML={{
                                __html: bug.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
                              }}
                            />
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </>
          ) : (
            /* Tab: Historial Guardado */
            <div>
              {isLoadingHistory ? (
                <div style={{ textAlign: 'center', padding: '3rem', color: '#64748b' }}>
                  <RefreshCw size={24} className="spin" style={{ margin: '0 auto 8px auto' }} />
                  <div>Cargando historial de reportes...</div>
                </div>
              ) : savedReports.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '3rem', color: '#64748b', backgroundColor: '#f8fafc', borderRadius: '12px' }}>
                  <FileText size={36} style={{ margin: '0 auto 8px auto', opacity: 0.4 }} />
                  <p style={{ margin: 0, fontSize: '0.9rem', fontWeight: 600 }}>No hay reportes de release generados aún</p>
                  <p style={{ margin: '4px 0 0 0', fontSize: '0.78rem' }}>Genera el primer informe desde la pestaña Generador.</p>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  {savedReports.map(rep => (
                    <div
                      key={rep.id}
                      style={{
                        padding: '1rem 1.25rem',
                        borderRadius: '10px',
                        border: '1px solid #e2e8f0',
                        backgroundColor: '#ffffff',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '1rem'
                      }}
                    >
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span style={{ fontWeight: 800, fontSize: '0.95rem', color: '#0f172a' }}>
                            {rep.projectName}
                          </span>
                          <span style={{
                            fontSize: '0.75rem',
                            fontFamily: 'monospace',
                            backgroundColor: '#f1f5f9',
                            padding: '2px 8px',
                            borderRadius: '4px',
                            color: '#475569',
                            fontWeight: 600
                          }}>
                            {rep.fromVersion} → {rep.toVersion}
                          </span>
                          <span style={{ fontSize: '0.72rem', color: '#64748b', textTransform: 'uppercase' }}>
                            ({rep.language})
                          </span>
                        </div>
                        <div style={{ fontSize: '0.76rem', color: '#64748b', marginTop: '4px', display: 'flex', gap: '12px' }}>
                          <span>Creado por: <strong>{rep.createdBy}</strong></span>
                          <span>•</span>
                          <span>{new Date(rep.createdAt).toLocaleString()}</span>
                          <span>•</span>
                          <span>{rep.ticketCount} tickets</span>
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <button
                          onClick={() => {
                            setCurrentReport(rep);
                            setActiveTab('generate');
                          }}
                          style={{
                            padding: '6px 12px',
                            fontSize: '0.78rem',
                            borderRadius: '6px',
                            border: '1px solid #cbd5e1',
                            backgroundColor: '#ffffff',
                            color: '#334155',
                            cursor: 'pointer',
                            fontWeight: 600
                          }}
                        >
                          Ver Detalle
                        </button>
                        <button
                          onClick={() => handleExportPdf(rep)}
                          disabled={isExportingPdf}
                          style={{
                            padding: '6px 12px',
                            fontSize: '0.78rem',
                            borderRadius: '6px',
                            border: 'none',
                            backgroundColor: '#4f46e5',
                            color: '#ffffff',
                            cursor: 'pointer',
                            fontWeight: 600,
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px'
                          }}
                        >
                          <Download size={13} />
                          Descargar PDF
                        </button>
                        <button
                          onClick={() => handleDeleteReport(rep.id)}
                          style={{
                            padding: '6px',
                            borderRadius: '6px',
                            border: 'none',
                            backgroundColor: 'transparent',
                            color: '#94a3b8',
                            cursor: 'pointer'
                          }}
                          title="Eliminar informe"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

