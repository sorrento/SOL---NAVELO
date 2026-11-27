import React from 'react';
import { X } from 'lucide-react';

interface MarkdownGuideModalProps {
  onClose: () => void;
}

export const MarkdownGuideModal: React.FC<MarkdownGuideModalProps> = ({ onClose }) => {
  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.6)',
        backdropFilter: 'blur(2px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 9999,
        padding: '1rem'
      }}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          backgroundColor: 'white',
          borderRadius: '12px',
          maxWidth: '480px',
          width: '100%',
          boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.2)',
          overflow: 'hidden'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '1rem 1.25rem', borderBottom: '1px solid var(--border)', backgroundColor: '#f8fafc' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span style={{ fontWeight: 800, fontSize: '0.9rem', backgroundColor: '#0284c7', color: 'white', padding: '2px 6px', borderRadius: '4px' }}>
              MD
            </span>
            <h3 style={{ fontSize: '1rem', fontWeight: 700, margin: 0, color: 'var(--text-main)' }}>
              Guía de Formato Markdown
            </h3>
          </div>
          <button type="button" onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', padding: '4px', borderRadius: '4px' }}>
            <X size={18} />
          </button>
        </div>

        <div style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.75rem', fontSize: '0.85rem' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', alignItems: 'center', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.5rem' }}>
            <div><code style={{ backgroundColor: '#f1f5f9', padding: '2px 5px', borderRadius: '4px', fontSize: '0.8rem' }}>**negrita**</code></div>
            <div><strong>negrita</strong></div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', alignItems: 'center', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.5rem' }}>
            <div><code style={{ backgroundColor: '#f1f5f9', padding: '2px 5px', borderRadius: '4px', fontSize: '0.8rem' }}>*cursiva*</code></div>
            <div><em>cursiva</em></div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', alignItems: 'center', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.5rem' }}>
            <div><code style={{ backgroundColor: '#f1f5f9', padding: '2px 5px', borderRadius: '4px', fontSize: '0.8rem' }}>`código`</code></div>
            <div><code style={{ backgroundColor: '#e2e8f0', padding: '1px 4px', borderRadius: '3px' }}>código</code></div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', alignItems: 'center', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.5rem' }}>
            <div><code style={{ backgroundColor: '#f1f5f9', padding: '2px 5px', borderRadius: '4px', fontSize: '0.8rem' }}>- Lista</code></div>
            <div>• Elemento de lista</div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', alignItems: 'center', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.5rem' }}>
            <div><code style={{ backgroundColor: '#f1f5f9', padding: '2px 5px', borderRadius: '4px', fontSize: '0.8rem' }}>&gt; Cita o nota</code></div>
            <div style={{ borderLeft: '3px solid #cbd5e1', paddingLeft: '6px', color: '#64748b' }}>Cita o nota</div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', alignItems: 'center' }}>
            <div><code style={{ backgroundColor: '#f1f5f9', padding: '2px 5px', borderRadius: '4px', fontSize: '0.8rem' }}>[Enlace](https://...)</code></div>
            <div><span style={{ color: '#0284c7', textDecoration: 'underline' }}>Enlace</span></div>
          </div>
        </div>

        <div style={{ padding: '0.75rem 1.25rem', backgroundColor: '#f8fafc', borderTop: '1px solid var(--border)', textAlign: 'right' }}>
          <button type="button" className="btn btn-primary" onClick={onClose} style={{ fontSize: '0.8rem', padding: '0.35rem 0.85rem' }}>
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
};
