import React from 'react';
import { Plus, Trash2 } from 'lucide-react';

interface ReportStringListCardProps {
  title: string;
  items: string[];
  placeholder: string;
  emptyText?: string;
  addButtonLabel?: string;
  cardBg?: string;
  cardBorder?: string;
  titleColor?: string;
  addBtnBg?: string;
  addBtnBorder?: string;
  addBtnColor?: string;
  onAdd: () => void;
  onChange: (index: number, value: string) => void;
  onRemove: (index: number) => void;
}

export const ReportStringListCard: React.FC<ReportStringListCardProps> = ({
  title,
  items,
  placeholder,
  emptyText,
  addButtonLabel = '+ Añadir',
  cardBg = '#ffffff',
  cardBorder = '#e2e8f0',
  titleColor = '#334155',
  addBtnBg = '#f1f5f9',
  addBtnBorder = '#cbd5e1',
  addBtnColor = '#0f172a',
  onAdd,
  onChange,
  onRemove
}) => (
  <div
    style={{
      backgroundColor: cardBg,
      borderRadius: '12px',
      border: `1px solid ${cardBorder}`,
      padding: '1.25rem'
    }}
  >
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
      <span style={{ fontSize: '0.82rem', fontWeight: 800, color: titleColor, textTransform: 'uppercase' }}>
        {title}
      </span>
      <button
        type="button"
        onClick={onAdd}
        style={{
          padding: '0.25rem 0.55rem',
          backgroundColor: addBtnBg,
          border: `1px solid ${addBtnBorder}`,
          borderRadius: '6px',
          fontSize: '0.72rem',
          fontWeight: 700,
          color: addBtnColor,
          cursor: 'pointer',
          display: 'inline-flex',
          alignItems: 'center',
          gap: '4px'
        }}
      >
        {addButtonLabel.startsWith('+') ? (
          addButtonLabel
        ) : (
          <>
            <Plus size={13} /> {addButtonLabel}
          </>
        )}
      </button>
    </div>

    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
      {items.length === 0 && emptyText ? (
        <span style={{ fontSize: '0.8rem', color: '#16a34a', fontWeight: 600 }}>
          {emptyText}
        </span>
      ) : (
        items.map((item, idx) => (
          <div key={idx} style={{ display: 'flex', gap: '0.45rem', alignItems: 'center' }}>
            <input
              type="text"
              value={item}
              onChange={(e) => onChange(idx, e.target.value)}
              placeholder={placeholder}
              style={{
                flex: 1,
                padding: '0.42rem 0.65rem',
                borderRadius: '6px',
                border: '1px solid #cbd5e1',
                fontSize: '0.8rem',
                backgroundColor: '#ffffff'
              }}
            />
            <button
              type="button"
              onClick={() => onRemove(idx)}
              style={{
                background: 'none',
                border: 'none',
                color: '#ef4444',
                cursor: 'pointer',
                padding: '4px'
              }}
            >
              <Trash2 size={13} />
            </button>
          </div>
        ))
      )}
    </div>
  </div>
);
