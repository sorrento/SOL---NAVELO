import React from 'react';
import { Download, FileText, RefreshCw, Trash2 } from 'lucide-react';
import { ReleaseReport } from '../../types/releaseReport';

interface ReleaseHistoryTabProps {
  isLoadingHistory: boolean;
  savedReports: ReleaseReport[];
  isExportingPdf: boolean;
  onSelectReport: (report: ReleaseReport) => void;
  onExportPdf: (report: ReleaseReport) => void;
  onDeleteReport: (id: string) => void;
}

export const ReleaseHistoryTab: React.FC<ReleaseHistoryTabProps> = ({
  isLoadingHistory,
  savedReports,
  isExportingPdf,
  onSelectReport,
  onExportPdf,
  onDeleteReport
}) => {
  if (isLoadingHistory) {
    return (
      <div style={{ textAlign: 'center', padding: '3rem', color: '#64748b' }}>
        <RefreshCw size={24} className="spin" style={{ margin: '0 auto 8px auto' }} />
        <div>Cargando historial de reportes...</div>
      </div>
    );
  }

  if (savedReports.length === 0) {
    return (
      <div style={{ textAlign: 'center', padding: '3rem', color: '#64748b', backgroundColor: '#f8fafc', borderRadius: '12px' }}>
        <FileText size={36} style={{ margin: '0 auto 8px auto', opacity: 0.4 }} />
        <p style={{ margin: 0, fontSize: '0.9rem', fontWeight: 600 }}>No hay reportes de release generados aún</p>
        <p style={{ margin: '4px 0 0 0', fontSize: '0.78rem' }}>Genera el primer informe desde la pestaña Generador.</p>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
      {savedReports.map((rep) => (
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
              onClick={() => onSelectReport(rep)}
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
              onClick={() => onExportPdf(rep)}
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
              onClick={() => onDeleteReport(rep.id)}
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
  );
};
