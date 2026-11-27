import React from 'react';
import { Bot, Check, Pencil, Trash2, X } from 'lucide-react';
import { STATUS_CONFIG, Ticket } from '../../../types/ticket';
import { renderStatusIcon } from '../../common/statusIcons';

interface TicketHeaderTagsProps {
  ticket: Ticket;
  isDevRole: boolean;
  isEditingCompany: boolean;
  setIsEditingCompany: (v: boolean) => void;
  companyInput: string;
  setCompanyInput: (v: string) => void;
  companiesList: string[];
  onSaveCompany: (name: string) => void;
  onDeleteCompanyDirect: (name: string) => void;
  isEditingSubSection: boolean;
  setIsEditingSubSection: (v: boolean) => void;
  subSectionInput: string;
  setSubSectionInput: (v: string) => void;
  subSectionOptions: string[];
  onSaveSubSection: (sub?: string) => void;
  isEditingConversationId: boolean;
  setIsEditingConversationId: (v: boolean) => void;
  conversationIdInput: string;
  setConversationIdInput: (v: string) => void;
  isSavingConversationId: boolean;
  copiedConversationId: boolean;
  onSaveConversationId: () => void;
  onCopyConversationId: (e: React.MouseEvent) => void;
}

export const TicketHeaderTags: React.FC<TicketHeaderTagsProps> = ({
  ticket,
  isDevRole,
  isEditingCompany,
  setIsEditingCompany,
  companyInput,
  setCompanyInput,
  companiesList,
  onSaveCompany,
  onDeleteCompanyDirect,
  isEditingSubSection,
  setIsEditingSubSection,
  subSectionInput,
  setSubSectionInput,
  subSectionOptions,
  onSaveSubSection,
  isEditingConversationId,
  setIsEditingConversationId,
  conversationIdInput,
  setConversationIdInput,
  isSavingConversationId,
  copiedConversationId,
  onSaveConversationId,
  onCopyConversationId
}) => {
  const currentStatusConf = STATUS_CONFIG[ticket.status] || STATUS_CONFIG.abierto;

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.35rem', flexWrap: 'wrap' }}>
      <span style={{ fontSize: '0.85rem', fontWeight: 800, color: 'var(--primary)', backgroundColor: 'var(--primary-light)', padding: '0.2rem 0.5rem', borderRadius: '4px' }}>
        #{ticket.id}
      </span>
      <span
        style={{
          fontSize: '0.75rem',
          fontWeight: 700,
          color: currentStatusConf.color,
          backgroundColor: currentStatusConf.bg,
          border: `1px solid ${currentStatusConf.border}`,
          padding: '0.2rem 0.6rem',
          borderRadius: '6px',
          display: 'inline-flex',
          alignItems: 'center',
          gap: '5px'
        }}
      >
        {renderStatusIcon(ticket.status, 13)}
        {currentStatusConf.label}
      </span>

      {/* Company / App Tag & Selector */}
      {isEditingCompany ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          <select
            autoFocus
            value={companyInput}
            onChange={(e) => {
              const val = e.target.value;
              if (val === '__NEW__') {
                const custom = window.prompt('Enter the name of the new Company / App:');
                if (custom && custom.trim()) onSaveCompany(custom.trim());
              } else if (val === '__DELETE__') {
                if (ticket.companyName) onDeleteCompanyDirect(ticket.companyName);
              } else {
                onSaveCompany(val);
              }
            }}
            style={{
              padding: '0.2rem 0.5rem',
              fontSize: '0.75rem',
              border: '1.5px solid var(--primary)',
              borderRadius: '6px',
              backgroundColor: '#fff',
              color: 'var(--text-main)',
              fontWeight: 600,
              outline: 'none',
              cursor: 'pointer'
            }}
          >
            <option value="">-- Unassigned (Select Company/App) --</option>
            {companiesList.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
            <option value="__NEW__">➕ Add new Company/App...</option>
            {ticket.companyName && (
              <option value="__DELETE__" style={{ color: '#ef4444' }}>🗑️ Eliminar empresa "{ticket.companyName}" del sistema...</option>
            )}
          </select>
          {ticket.companyName && (
            <button
              type="button"
              onClick={() => onDeleteCompanyDirect(ticket.companyName!)}
              title={`Eliminar empresa "${ticket.companyName}" del sistema`}
              style={{
                backgroundColor: '#fee2e2',
                color: '#ef4444',
                border: '1px solid #fecaca',
                borderRadius: '4px',
                padding: '0.2rem 0.45rem',
                fontSize: '0.7rem',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '3px'
              }}
            >
              <Trash2 size={12} />
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsEditingCompany(false)}
            style={{
              backgroundColor: '#f1f5f9',
              color: '#64748b',
              border: 'none',
              borderRadius: '4px',
              padding: '0.2rem 0.45rem',
              fontSize: '0.7rem',
              cursor: 'pointer'
            }}
          >
            Close
          </button>
        </div>
      ) : ticket.companyName ? (
        <span
          onClick={() => {
            if (isDevRole) {
              setCompanyInput(ticket.companyName || '');
              setIsEditingCompany(true);
            }
          }}
          title={isDevRole ? 'Click to reassign company' : undefined}
          style={{
            fontSize: '0.75rem',
            fontWeight: 700,
            color: 'var(--primary)',
            backgroundColor: 'rgba(99, 102, 241, 0.08)',
            border: '1px solid rgba(99, 102, 241, 0.25)',
            padding: '0.2rem 0.55rem',
            borderRadius: '6px',
            cursor: isDevRole ? 'pointer' : 'default',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px'
          }}
        >
          <span>{ticket.companyName}</span>
          {isDevRole && <Pencil size={10} color="var(--primary)" style={{ opacity: 0.8 }} />}
        </span>
      ) : isDevRole ? (
        <span
          onClick={() => {
            setCompanyInput('');
            setIsEditingCompany(true);
          }}
          title="Click to assign company"
          style={{
            fontSize: '0.75rem',
            fontWeight: 600,
            color: 'var(--text-muted)',
            backgroundColor: '#f8fafc',
            border: '1px dashed var(--border)',
            padding: '0.2rem 0.55rem',
            borderRadius: '6px',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px'
          }}
        >
          <span>+ Assign Company</span>
          <Pencil size={10} color="var(--text-muted)" style={{ opacity: 0.8 }} />
        </span>
      ) : null}

      {/* Subsección / Subtipo Tag & Selector */}
      {isEditingSubSection ? (
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
          <select
            autoFocus
            value={subSectionInput}
            onChange={(e) => {
              const val = e.target.value;
              if (val === '__NEW__') {
                const custom = window.prompt('Introduce el nombre del subtipo / subsección:');
                if (custom && custom.trim()) onSaveSubSection(custom.trim());
              } else if (val === '__NONE__') {
                onSaveSubSection('');
              } else {
                onSaveSubSection(val);
              }
            }}
            style={{
              padding: '0.2rem 0.5rem',
              fontSize: '0.75rem',
              border: '1.5px solid #0f766e',
              borderRadius: '6px',
              backgroundColor: '#fff',
              color: '#0f766e',
              fontWeight: 700,
              outline: 'none',
              cursor: 'pointer'
            }}
          >
            <option value="">-- Seleccionar subtipo --</option>
            {subSectionOptions.map((sub) => (
              <option key={sub} value={sub}>{sub}</option>
            ))}
            <option value="__NEW__">➕ Añadir nuevo subtipo...</option>
            {ticket.subSection && <option value="__NONE__">❌ Quitar subtipo</option>}
          </select>
          <button
            type="button"
            onClick={() => setIsEditingSubSection(false)}
            style={{
              backgroundColor: '#f1f5f9',
              color: '#64748b',
              border: 'none',
              borderRadius: '4px',
              padding: '0.2rem 0.45rem',
              fontSize: '0.7rem',
              cursor: 'pointer'
            }}
          >
            Cerrar
          </button>
        </div>
      ) : ticket.subSection ? (
        <span
          onClick={() => {
            if (isDevRole) {
              setSubSectionInput(ticket.subSection || '');
              setIsEditingSubSection(true);
            }
          }}
          title={isDevRole ? 'Haz clic para cambiar o quitar el subtipo' : undefined}
          style={{
            fontSize: '0.75rem',
            fontWeight: 700,
            color: '#ffffff',
            backgroundColor: '#0f766e',
            border: '1px solid #0d9488',
            padding: '0.2rem 0.55rem',
            borderRadius: '6px',
            cursor: isDevRole ? 'pointer' : 'default',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px'
          }}
        >
          <span>{ticket.subSection}</span>
          {isDevRole && <Pencil size={10} color="#ffffff" style={{ opacity: 0.8 }} />}
        </span>
      ) : isDevRole ? (
        <span
          onClick={() => {
            setSubSectionInput('');
            setIsEditingSubSection(true);
          }}
          title="Haz clic para agregar un subtipo a este ticket"
          style={{
            fontSize: '0.75rem',
            fontWeight: 600,
            color: '#0f766e',
            backgroundColor: '#f0fdfa',
            border: '1px dashed #0d9488',
            padding: '0.2rem 0.55rem',
            borderRadius: '6px',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px'
          }}
        >
          <span>+ Subtipo</span>
          <Pencil size={10} color="#0f766e" style={{ opacity: 0.8 }} />
        </span>
      ) : null}

      {/* Antigravity Conversation ID */}
      {isDevRole && (
        isEditingConversationId ? (
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
            <input
              type="text"
              autoFocus
              placeholder="ID de conversación Antigravity..."
              value={conversationIdInput}
              onChange={(e) => setConversationIdInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') onSaveConversationId();
                if (e.key === 'Escape') {
                  setIsEditingConversationId(false);
                  setConversationIdInput(ticket.antigravityConversationId || '');
                }
              }}
              style={{
                padding: '0.2rem 0.5rem',
                fontSize: '0.72rem',
                fontFamily: 'monospace',
                border: '1.5px solid #7c3aed',
                borderRadius: '6px',
                backgroundColor: '#fff',
                color: '#6d28d9',
                fontWeight: 600,
                outline: 'none',
                minWidth: '220px'
              }}
            />
            <button
              type="button"
              disabled={isSavingConversationId}
              onClick={onSaveConversationId}
              title="Guardar Conversation ID"
              style={{
                backgroundColor: '#7c3aed',
                color: '#fff',
                border: 'none',
                borderRadius: '4px',
                padding: '0.2rem 0.45rem',
                fontSize: '0.7rem',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center'
              }}
            >
              <Check size={11} />
            </button>
            <button
              type="button"
              onClick={() => {
                setIsEditingConversationId(false);
                setConversationIdInput(ticket.antigravityConversationId || '');
              }}
              style={{
                backgroundColor: '#f1f5f9',
                color: '#64748b',
                border: 'none',
                borderRadius: '4px',
                padding: '0.2rem 0.45rem',
                fontSize: '0.7rem',
                cursor: 'pointer'
              }}
            >
              <X size={11} />
            </button>
          </div>
        ) : ticket.antigravityConversationId ? (
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
            <span
              onClick={() => {
                setConversationIdInput(ticket.antigravityConversationId || '');
                setIsEditingConversationId(true);
              }}
              title="Haz clic para editar el Conversation ID"
              style={{
                fontSize: '0.72rem',
                fontFamily: 'monospace',
                fontWeight: 700,
                color: '#6d28d9',
                backgroundColor: '#f5f3ff',
                border: '1px solid #ddd6fe',
                padding: '0.2rem 0.55rem',
                borderRadius: '6px',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px'
              }}
            >
              <Bot size={12} color="#7c3aed" />
              <span>
                {ticket.antigravityConversationId.length > 20
                  ? `${ticket.antigravityConversationId.slice(0, 8)}...${ticket.antigravityConversationId.slice(-6)}`
                  : ticket.antigravityConversationId}
              </span>
              <Pencil size={10} color="#7c3aed" style={{ opacity: 0.7 }} />
            </span>

            <button
              type="button"
              onClick={onCopyConversationId}
              title={copiedConversationId ? 'Copiado al portapapeles' : `Copiar Conversation ID completo: ${ticket.antigravityConversationId}`}
              style={{
                background: copiedConversationId ? '#dcfce7' : '#ede9fe',
                border: `1px solid ${copiedConversationId ? '#86efac' : '#c4b5fd'}`,
                color: copiedConversationId ? '#15803d' : '#6d28d9',
                padding: '3px 5px',
                borderRadius: '4px',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'all 0.15s ease'
              }}
            >
              {copiedConversationId ? <Check size={11} /> : <CopyIconFallback />}
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              setConversationIdInput('');
              setIsEditingConversationId(true);
            }}
            title="Asignar Conversation ID de Antigravity para este ticket"
            style={{
              fontSize: '0.72rem',
              fontWeight: 700,
              color: '#7c3aed',
              backgroundColor: '#faf5ff',
              border: '1px dashed #c084fc',
              padding: '0.2rem 0.55rem',
              borderRadius: '6px',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              transition: 'all 0.15s ease'
            }}
            onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = '#f3e8ff'; }}
            onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = '#faf5ff'; }}
          >
            <Bot size={13} color="#7c3aed" />
            <span>+ Conversation ID</span>
          </button>
        )
      )}
    </div>
  );
};

import { Copy } from 'lucide-react';
const CopyIconFallback = () => <Copy size={11} />;
