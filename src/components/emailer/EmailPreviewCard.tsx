import React, { useState } from 'react';
import { Copy, Check, ExternalLink, Mail, Eye, Sparkles } from 'lucide-react';
import { useRichClipboard } from '../../hooks/useRichClipboard';
import { EmailerClient, EmailerReportSections } from '../../types/emailer';
import { generateEmailerHtml, generateEmailerPlainText } from '../../utils/emailerHtmlTemplate';
import { sanitizeHtml } from '../../utils/htmlSanitizer';

interface EmailPreviewCardProps {
  client: EmailerClient;
  sections: EmailerReportSections;
  onSendViaResend: (sendCopy: boolean) => Promise<void>;
  onMarkAsSentAndSave: () => Promise<void>;
  saving: boolean;
  senderEmail?: string;
  senderName?: string;
}

export const EmailPreviewCard: React.FC<EmailPreviewCardProps> = ({
  client,
  sections,
  onSendViaResend,
  onMarkAsSentAndSave,
  saving,
  senderEmail = 'brain@npr.cl',
  senderName = 'Equipo NPR'
}) => {
  const { copied, copyHtmlToClipboard } = useRichClipboard();
  const [sendCopy, setSendCopy] = useState(true);
  const [sentViaEmail, setSentViaEmail] = useState(false);

  const renderedHtml = generateEmailerHtml({
    companyName: client.companyName,
    clientName: client.clientName,
    sections,
    senderName,
    senderEmail
  });

  const plainText = generateEmailerPlainText({
    companyName: client.companyName,
    clientName: client.clientName,
    sections
  });

  const handleCopyForGmail = async () => {
    const ok = await copyHtmlToClipboard(renderedHtml, plainText);
    if (ok) {
      await onMarkAsSentAndSave();
    }
  };

  const handleDispatchEmail = async () => {
    await onSendViaResend(sendCopy);
    setSentViaEmail(true);
    setTimeout(() => setSentViaEmail(false), 4000);
  };

  const handleOpenGmail = () => {
    const recipients = client.recipientEmails.join(',');
    const subject = encodeURIComponent(sections.subject);
    const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${recipients}&su=${subject}`;
    window.open(gmailUrl, '_blank');
  };

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      gap: '1rem',
      backgroundColor: '#ffffff',
      borderRadius: '12px',
      border: '1px solid #e2e8f0',
      padding: '1.25rem',
      boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)'
    }}>
      {/* Header and Actions */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        borderBottom: '1px solid #f1f5f9',
        paddingBottom: '1rem',
        flexWrap: 'wrap',
        gap: '0.75rem'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <div style={{
            width: '32px',
            height: '32px',
            borderRadius: '8px',
            backgroundColor: '#e0f2fe',
            color: '#0284c7',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}>
            <Eye size={18} />
          </div>
          <div>
            <h3 style={{ fontSize: '0.95rem', fontWeight: 800, margin: 0, color: '#0f172a' }}>
              Vista Previa & Opciones de Envío
            </h3>
            <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
              Destinatarios: <strong>{client.recipientEmails.length > 0 ? client.recipientEmails.join(', ') : 'Sin correos'}</strong>
            </span>
          </div>
        </div>

        {/* Options and Actions */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          {/* Send Copy Checkbox */}
          <label style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            fontSize: '0.78rem',
            fontWeight: 700,
            color: '#334155',
            cursor: 'pointer',
            backgroundColor: '#f8fafc',
            padding: '0.4rem 0.65rem',
            borderRadius: '6px',
            border: '1px solid #e2e8f0'
          }}>
            <input
              type="checkbox"
              checked={sendCopy}
              onChange={(e) => setSendCopy(e.target.checked)}
              style={{ cursor: 'pointer', accentColor: '#0284c7' }}
            />
            <span>Enviarme una copia (CCO a {senderEmail})</span>
          </label>

          {/* Direct Send via Resend Button */}
          <button
            type="button"
            onClick={handleDispatchEmail}
            disabled={saving || client.recipientEmails.length === 0}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.45rem',
              padding: '0.55rem 1.15rem',
              borderRadius: '8px',
              border: 'none',
              backgroundColor: sentViaEmail ? '#15803d' : '#0284c7',
              color: '#ffffff',
              fontSize: '0.82rem',
              fontWeight: 800,
              cursor: saving ? 'wait' : 'pointer',
              boxShadow: '0 4px 6px -1px rgba(2, 132, 199, 0.25)',
              transition: 'all 0.15s ease'
            }}
          >
            {sentViaEmail ? (
              <>
                <Check size={15} /> ¡Email Despachado por Resend!
              </>
            ) : (
              <>
                <Mail size={15} /> Enviar Reporte por Email
              </>
            )}
          </button>

          {/* Copy to Clipboard for Gmail */}
          <button
            type="button"
            onClick={handleCopyForGmail}
            disabled={saving}
            title="Copiar HTML visual enriquecido para pegar en Gmail"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.45rem',
              padding: '0.55rem 1rem',
              borderRadius: '8px',
              border: '1px solid #cbd5e1',
              backgroundColor: copied ? '#ecfdf5' : '#ffffff',
              color: copied ? '#065f46' : '#334155',
              fontSize: '0.82rem',
              fontWeight: 700,
              cursor: saving ? 'wait' : 'pointer',
              transition: 'all 0.15s ease'
            }}
          >
            {copied ? (
              <>
                <Check size={15} color="#10b981" /> ¡Copiado para Gmail!
              </>
            ) : (
              <>
                <Copy size={15} /> Copiar para Gmail
              </>
            )}
          </button>
        </div>
      </div>

      {/* Preview Container simulating Email Client */}
      <div style={{
        backgroundColor: '#f8fafc',
        borderRadius: '8px',
        padding: '1.25rem',
        border: '1px dashed #cbd5e1',
        overflowX: 'auto'
      }}>
        <div
          dangerouslySetInnerHTML={{ __html: sanitizeHtml(renderedHtml) }}
          style={{ width: '100%', maxWidth: '680px', margin: '0 auto' }}
        />
      </div>
    </div>
  );
};
