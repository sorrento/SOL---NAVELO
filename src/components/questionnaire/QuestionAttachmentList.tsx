import React from 'react';
import { FileText, X } from 'lucide-react';
import { QuestionnaireAttachment } from '../../types/questionnaire';

interface QuestionAttachmentListProps {
  attachments: QuestionnaireAttachment[];
  onRemove?: (attId: string) => void;
}

export const QuestionAttachmentList: React.FC<QuestionAttachmentListProps> = ({ attachments, onRemove }) => {
  if (attachments.length === 0) return null;

  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginTop: '2px' }}>
      {attachments.map((att) => {
        const isImage = att.type?.includes('image') || /\.(png|jpe?g|webp|gif|svg)$/i.test(att.name);
        return (
          <div
            key={att.id}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              backgroundColor: '#ffffff',
              border: '1px solid #dde9ff',
              borderRadius: '8px',
              padding: isImage ? '4px 8px 4px 4px' : '6px 10px',
              boxShadow: '0 1px 3px rgba(13,28,47,0.03)',
              maxWidth: '280px',
              position: 'relative'
            }}
          >
            {isImage ? (
              <a href={att.url} target="_blank" rel="noreferrer" title="Ver imagen completa">
                <img
                  src={att.url}
                  alt={att.name}
                  style={{
                    width: onRemove ? '42px' : '40px',
                    height: onRemove ? '42px' : '40px',
                    objectFit: 'cover',
                    borderRadius: '6px',
                    border: '1px solid #dde9ff',
                    display: 'block'
                  }}
                />
              </a>
            ) : (
              <div style={{ width: '32px', height: '32px', borderRadius: '6px', backgroundColor: '#e6eeff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <FileText size={16} color="#1e3a8a" />
              </div>
            )}

            <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
              <a
                href={att.url}
                target="_blank"
                rel="noreferrer"
                title={att.name}
                style={{ color: '#0d1c2f', fontSize: '0.78rem', fontWeight: 600, textDecoration: 'none', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
              >
                {att.name}
              </a>
              {att.size && <span style={{ fontSize: '0.68rem', color: '#757682' }}>{Math.round(att.size / 1024)} KB</span>}
            </div>

            {onRemove && (
              <button
                type="button"
                onClick={() => onRemove(att.id)}
                title="Eliminar adjunto"
                style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '4px', color: '#757682', borderRadius: '4px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              >
                <X size={14} />
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
};
