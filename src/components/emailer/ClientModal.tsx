import React, { useState } from 'react';
import { X, Building2, User, Mail, FileText, Check, Plus, Trash2 } from 'lucide-react';
import { EmailerClient } from '../../types/emailer';

interface ClientModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (clientData: {
    id?: string;
    companyName: string;
    clientName: string;
    recipientEmails: string[];
    notes?: string;
  }) => Promise<void>;
  clientToEdit?: EmailerClient | null;
}

export const ClientModal: React.FC<ClientModalProps> = ({
  isOpen,
  onClose,
  onSave,
  clientToEdit
}) => {
  const [companyName, setCompanyName] = useState(clientToEdit?.companyName || '');
  const [clientName, setClientName] = useState(clientToEdit?.clientName || '');
  const [emailInput, setEmailInput] = useState('');
  const [recipientEmails, setRecipientEmails] = useState<string[]>(
    clientToEdit?.recipientEmails || []
  );
  const [notes, setNotes] = useState(clientToEdit?.notes || '');
  const [saving, setSaving] = useState(false);

  // Sync state when clientToEdit changes
  React.useEffect(() => {
    if (clientToEdit) {
      setCompanyName(clientToEdit.companyName || '');
      setClientName(clientToEdit.clientName || '');
      setRecipientEmails(clientToEdit.recipientEmails || []);
      setNotes(clientToEdit.notes || '');
    } else {
      setCompanyName('');
      setClientName('');
      setRecipientEmails([]);
      setNotes('');
    }
  }, [clientToEdit, isOpen]);

  if (!isOpen) return null;

  const handleAddEmail = () => {
    const trimmed = emailInput.trim().toLowerCase();
    if (!trimmed) return;
    if (!recipientEmails.includes(trimmed)) {
      setRecipientEmails([...recipientEmails, trimmed]);
    }
    setEmailInput('');
  };

  const handleRemoveEmail = (email: string) => {
    setRecipientEmails(recipientEmails.filter((e) => e !== email));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyName.trim() || !clientName.trim()) return;

    let emailsToSubmit = [...recipientEmails];
    if (emailInput.trim() && !emailsToSubmit.includes(emailInput.trim().toLowerCase())) {
      emailsToSubmit.push(emailInput.trim().toLowerCase());
    }

    try {
      setSaving(true);
      await onSave({
        id: clientToEdit?.id,
        companyName: companyName.trim(),
        clientName: clientName.trim(),
        recipientEmails: emailsToSubmit,
        notes: notes.trim()
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      backgroundColor: 'rgba(15, 23, 42, 0.65)',
      backdropFilter: 'blur(4px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 150,
      padding: '1rem'
    }}>
      <div style={{
        backgroundColor: '#ffffff',
        borderRadius: '16px',
        width: '100%',
        maxWidth: '520px',
        boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
        overflow: 'hidden',
        border: '1px solid #e2e8f0'
      }}>
        {/* Header */}
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: '1.25rem 1.5rem',
          borderBottom: '1px solid #f1f5f9',
          backgroundColor: '#f8fafc'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <div style={{
              width: '36px',
              height: '36px',
              borderRadius: '8px',
              backgroundColor: '#e0f2fe',
              color: '#0284c7',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}>
              <Building2 size={20} />
            </div>
            <div>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 800, margin: 0, color: '#0f172a' }}>
                {clientToEdit ? 'Editar Cliente / Empresa' : 'Nueva Empresa Cliente'}
              </h3>
              <p style={{ fontSize: '0.75rem', color: '#64748b', margin: 0 }}>
                Configura los datos y correos para el envío del reporte semanal
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            style={{
              background: 'none',
              border: 'none',
              color: '#94a3b8',
              cursor: 'pointer',
              padding: '4px'
            }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
              Nombre de la Empresa / Cuenta *
            </label>
            <div style={{ position: 'relative' }}>
              <input
                type="text"
                required
                placeholder="Ej. ACME SpA, Banco X, Retail Corp"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                style={{
                  width: '100%',
                  padding: '0.6rem 0.85rem',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  fontSize: '0.875rem'
                }}
              />
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
              Nombre del Contacto / Cliente Principal *
            </label>
            <input
              type="text"
              required
              placeholder="Ej. Juan Pérez, María González"
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              style={{
                width: '100%',
                padding: '0.6rem 0.85rem',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                fontSize: '0.875rem'
              }}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
              Correos Electrónicos Destinatarios
            </label>
            <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.5rem' }}>
              <input
                type="email"
                placeholder="correo@empresa.com"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddEmail();
                  }
                }}
                style={{
                  flex: 1,
                  padding: '0.5rem 0.75rem',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  fontSize: '0.85rem'
                }}
              />
              <button
                type="button"
                onClick={handleAddEmail}
                style={{
                  padding: '0.5rem 0.85rem',
                  borderRadius: '8px',
                  backgroundColor: '#f1f5f9',
                  border: '1px solid #cbd5e1',
                  color: '#334155',
                  fontWeight: 700,
                  fontSize: '0.8rem',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px'
                }}
              >
                <Plus size={14} /> Añadir
              </button>
            </div>

            {recipientEmails.length > 0 ? (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                {recipientEmails.map((email) => (
                  <span
                    key={email}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      backgroundColor: '#e0f2fe',
                      color: '#0369a1',
                      padding: '0.2rem 0.6rem',
                      borderRadius: '6px',
                      fontSize: '0.78rem',
                      fontWeight: 600
                    }}
                  >
                    <Mail size={12} /> {email}
                    <button
                      type="button"
                      onClick={() => handleRemoveEmail(email)}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: '#0284c7',
                        cursor: 'pointer',
                        padding: 0,
                        display: 'flex'
                      }}
                    >
                      <X size={12} />
                    </button>
                  </span>
                ))}
              </div>
            ) : (
              <p style={{ fontSize: '0.75rem', color: '#94a3b8', margin: 0 }}>
                No has añadido correos de envío aún.
              </p>
            )}
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
              Notas de Contexto Permanente (Opcional)
            </label>
            <textarea
              rows={2}
              placeholder="Objetivos del cliente, stack técnico o particularidades..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              style={{
                width: '100%',
                padding: '0.6rem 0.85rem',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                fontSize: '0.85rem',
                resize: 'vertical'
              }}
            />
          </div>

          {/* Buttons */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem', borderTop: '1px solid #f1f5f9', paddingTop: '1rem' }}>
            <button
              type="button"
              onClick={onClose}
              style={{
                padding: '0.55rem 1rem',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                backgroundColor: '#ffffff',
                color: '#475569',
                fontWeight: 600,
                fontSize: '0.85rem',
                cursor: 'pointer'
              }}
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '8px',
                border: 'none',
                backgroundColor: '#0284c7',
                color: '#ffffff',
                fontWeight: 700,
                fontSize: '0.85rem',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
                opacity: saving ? 0.7 : 1
              }}
            >
              <Check size={16} /> {saving ? 'Guardando...' : 'Guardar Cliente'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
