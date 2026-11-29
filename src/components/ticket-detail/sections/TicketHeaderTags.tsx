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
  const currentStatusConf = STATUS_CONFIG[ticket.status] || STATUS_CONFIG.submitted;
  const [isAddingNewSubSection, setIsAddingNewSubSection] = React.useState(false);
  const [newSubSectionText, setNewSubSectionText] = React.useState('');

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.35rem', flexWrap: 'wrap' }}>
      <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#475569', backgroundColor: '#f1f5f9', padding: '0.2rem 0.5rem', borderRadius: '5px', fontFamily: 'monospace' }}>
        #{ticket.id}
      </span>
      <span
        style={{
          fontSize: '0.74rem',
          fontWeight: 600,
          color: '#334155',
          backgroundColor: '#f8fafc',
          border: '1px solid #e2e8f0',
          padding: '0.2rem 0.6rem',
          borderRadius: '6px',
          display: 'inline-flex',
          alignItems: 'center',
          gap: '5px'
        }}
      >
        <span style={{ color: currentStatusConf.color, display: 'inline-flex' }}>
          {renderStatusIcon(ticket.status, 13)}
        </span>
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
          title={isDevRole ? 'Click to reassign vessel' : undefined}
          style={{
            fontSize: '0.74rem',
            fontWeight: 700,
            color: '#334155',
            backgroundColor: '#f8fafc',
            border: '1px solid #e2e8f0',
            padding: '0.2rem 0.55rem',
            borderRadius: '6px',
            cursor: isDevRole ? 'pointer' : 'default',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px'
          }}
        >
          <span>{ticket.companyName}</span>
          {isDevRole && <Pencil size={10} color="#94a3b8" style={{ opacity: 0.8 }} />}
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

      {/* Area / System Tag & Selector */}
      {isEditingSubSection ? (
        isAddingNewSubSection ? (
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
            <input
              type="text"
              autoFocus
              placeholder="e.g. Hydraulics, Main Engine..."
              value={newSubSectionText}
              onChange={(e) => setNewSubSectionText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && newSubSectionText.trim()) {
                  onSaveSubSection(newSubSectionText.trim());
                  setNewSubSectionText('');
                  setIsAddingNewSubSection(false);
                } else if (e.key === 'Escape') {
                  setNewSubSectionText('');
                  setIsAddingNewSubSection(false);
                }
              }}
              style={{
                padding: '0.2rem 0.5rem',
                fontSize: '0.75rem',
                border: '1.5px solid #0f766e',
                borderRadius: '6px',
                backgroundColor: '#fff',
                color: '#0f172a',
                fontWeight: 600,
                outline: 'none',
                width: '175px'
              }}
            />
            <button
              type="button"
              onClick={() => {
                if (newSubSectionText.trim()) {
                  onSaveSubSection(newSubSectionText.trim());
                  setNewSubSectionText('');
                  setIsAddingNewSubSection(false);
                }
              }}
              style={{
                backgroundColor: '#0f766e',
                color: '#ffffff',
                border: 'none',
                borderRadius: '4px',
                padding: '0.22rem 0.45rem',
                fontSize: '0.7rem',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              Save
            </button>
            <button
              type="button"
              onClick={() => {
                setNewSubSectionText('');
                setIsAddingNewSubSection(false);
              }}
              style={{
                backgroundColor: '#f1f5f9',
                color: '#64748b',
                border: 'none',
                borderRadius: '4px',
                padding: '0.22rem 0.45rem',
                fontSize: '0.7rem',
                cursor: 'pointer'
              }}
            >
              Cancel
            </button>
          </div>
        ) : (
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
          <select
            autoFocus
            value={subSectionInput}
            onChange={(e) => {
              const val = e.target.value;
              if (val === '__NEW__') {
                setNewSubSectionText('');
                setIsAddingNewSubSection(true);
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
            <option value="">-- Select area / system --</option>
            {subSectionOptions.map((sub) => (
              <option key={sub} value={sub}>{sub}</option>
            ))}
            <option value="__NEW__">+ Add new area / system...</option>
            {ticket.subSection && <option value="__NONE__">Remove tag</option>}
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
            Cancel
          </button>
        </div>
        )
      ) : ticket.subSection ? (
        <span
          onClick={() => {
            if (isDevRole) {
              setSubSectionInput(ticket.subSection || '');
              setIsEditingSubSection(true);
            }
          }}
          title={isDevRole ? 'Click to change or remove area / system' : undefined}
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
          title="Click to add an area / system tag"
          style={{
            fontSize: '0.74rem',
            fontWeight: 600,
            color: '#64748b',
            backgroundColor: '#f8fafc',
            border: '1px dashed #cbd5e1',
            padding: '0.2rem 0.55rem',
            borderRadius: '6px',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px'
          }}
        >
          <span>+ System / Area</span>
          <Pencil size={10} color="#94a3b8" style={{ opacity: 0.8 }} />
        </span>
      ) : null}

    </div>
  );
};
