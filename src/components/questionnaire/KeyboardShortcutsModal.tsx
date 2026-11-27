import React from 'react';
import { Keyboard, X } from 'lucide-react';

interface KeyboardShortcutsModalProps {
  onClose: () => void;
}

export const KeyboardShortcutsModal: React.FC<KeyboardShortcutsModalProps> = ({ onClose }) => {
  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(13, 28, 47, 0.45)',
        backdropFilter: 'blur(4px)',
        zIndex: 9999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1.5rem'
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          backgroundColor: '#ffffff',
          borderRadius: '16px',
          maxWidth: '480px',
          width: '100%',
          padding: '24px',
          boxShadow: '0 20px 30px -5px rgba(13, 28, 47, 0.15)',
          display: 'flex',
          flexDirection: 'column',
          gap: '16px',
          border: '1px solid #dde9ff'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid #eff4ff', paddingBottom: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Keyboard size={20} color="#1e3a8a" />
            <h3 style={{ fontSize: '1.1rem', fontWeight: 800, margin: 0, color: '#0d1c2f' }}>Atajos de Teclado</h3>
          </div>
          <button type="button" onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#757682', padding: '4px' }}>
            <X size={18} />
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '0.86rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 0', borderBottom: '1px dashed #eff4ff' }}>
            <span style={{ color: '#444651' }}>Moverse entre preguntas</span>
            <div style={{ display: 'flex', gap: '4px' }}>
              <kbd style={{ padding: '2px 7px', backgroundColor: '#eff4ff', border: '1px solid #c5c5d3', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 700 }}>↓</kbd>
              <kbd style={{ padding: '2px 7px', backgroundColor: '#eff4ff', border: '1px solid #c5c5d3', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 700 }}>↑</kbd>
              <span style={{ color: '#757682', fontSize: '0.75rem', margin: '0 2px' }}>o</span>
              <kbd style={{ padding: '2px 7px', backgroundColor: '#eff4ff', border: '1px solid #c5c5d3', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 700 }}>J</kbd>
              <kbd style={{ padding: '2px 7px', backgroundColor: '#eff4ff', border: '1px solid #c5c5d3', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 700 }}>K</kbd>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 0', borderBottom: '1px dashed #eff4ff' }}>
            <span style={{ color: '#444651' }}>Seleccionar opción</span>
            <div style={{ display: 'flex', gap: '4px' }}>
              <kbd style={{ padding: '2px 7px', backgroundColor: '#eff4ff', border: '1px solid #c5c5d3', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 700 }}>1</kbd>
              <kbd style={{ padding: '2px 7px', backgroundColor: '#eff4ff', border: '1px solid #c5c5d3', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 700 }}>2</kbd>
              <kbd style={{ padding: '2px 7px', backgroundColor: '#eff4ff', border: '1px solid #c5c5d3', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 700 }}>3</kbd>
              <span style={{ color: '#757682', fontSize: '0.75rem', margin: '0 2px' }}>...</span>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 0', borderBottom: '1px dashed #eff4ff' }}>
            <span style={{ color: '#444651' }}>Opción a medida / personalizada</span>
            <kbd style={{ padding: '2px 7px', backgroundColor: '#eff4ff', border: '1px solid #c5c5d3', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 700 }}>C</kbd>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 0', borderBottom: '1px dashed #eff4ff' }}>
            <span style={{ color: '#444651' }}>Cambiar de sección (Anterior / Siguiente)</span>
            <div style={{ display: 'flex', gap: '4px' }}>
              <kbd style={{ padding: '2px 7px', backgroundColor: '#eff4ff', border: '1px solid #c5c5d3', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 700 }}>Alt</kbd>
              <span>+</span>
              <kbd style={{ padding: '2px 7px', backgroundColor: '#eff4ff', border: '1px solid #c5c5d3', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 700 }}>←</kbd>
              <kbd style={{ padding: '2px 7px', backgroundColor: '#eff4ff', border: '1px solid #c5c5d3', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 700 }}>→</kbd>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 0', borderBottom: '1px dashed #eff4ff' }}>
            <span style={{ color: '#444651' }}>Pegar captura de pantalla</span>
            <div style={{ display: 'flex', gap: '4px' }}>
              <kbd style={{ padding: '2px 7px', backgroundColor: '#eff4ff', border: '1px solid #c5c5d3', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 700 }}>Ctrl</kbd>
              <span>+</span>
              <kbd style={{ padding: '2px 7px', backgroundColor: '#eff4ff', border: '1px solid #c5c5d3', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 700 }}>V</kbd>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 0' }}>
            <span style={{ color: '#444651' }}>Abrir / Cerrar esta ayuda</span>
            <kbd style={{ padding: '2px 7px', backgroundColor: '#eff4ff', border: '1px solid #c5c5d3', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 700 }}>?</kbd>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          style={{
            width: '100%',
            padding: '10px 0',
            backgroundColor: '#1e3a8a',
            color: '#ffffff',
            border: 'none',
            borderRadius: '8px',
            fontWeight: 700,
            fontSize: '0.88rem',
            cursor: 'pointer'
          }}
        >
          Entendido
        </button>
      </div>
    </div>
  );
};
