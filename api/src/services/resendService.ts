import { Resend } from 'resend';

const SENDER_EMAIL = process.env.RESEND_FROM_EMAIL || 'NPR <notificaciones@npr.cl>';

export interface SendEmailOptions {
  from?: string;
  replyTo?: string | string[];
  cc?: string | string[];
  bcc?: string | string[];
}

function normalizeEmailList(input?: string | string[]): string[] {
  if (!input) return [];
  const raw = Array.isArray(input) ? input : [input];
  return Array.from(
    new Set(
      raw
        .filter((e): e is string => typeof e === 'string' && Boolean(e.trim()))
        .map((e) => e.toLowerCase().trim())
    )
  );
}

/**
 * Envía un correo transaccional mediante Resend.
 */
export async function sendEmailNotification(
  to: string | string[],
  subject: string,
  html: string,
  options?: SendEmailOptions
) {
  const resendApiKey = process.env.RESEND_API_KEY;
  if (!resendApiKey) {
    console.warn('⚠️ [Resend] RESEND_API_KEY no configurada. Omitiendo envío.');
    return null;
  }

  const recipients = normalizeEmailList(to);
  if (recipients.length === 0) {
    console.warn('⚠️ [Resend] Sin destinatarios válidos. Omitiendo envío.');
    return null;
  }

  try {
    const resend = new Resend(resendApiKey);
    const emailPayload: Record<string, any> = {
      from: options?.from || SENDER_EMAIL,
      to: recipients,
      subject,
      html
    };

    if (options?.replyTo) {
      emailPayload.reply_to = options.replyTo;
    }

    const validCc = normalizeEmailList(options?.cc).filter((e) => !recipients.includes(e));
    if (validCc.length > 0) {
      emailPayload.cc = validCc;
    }

    const validBcc = normalizeEmailList(options?.bcc);
    if (validBcc.length > 0) {
      emailPayload.bcc = validBcc;
    }

    const data = await resend.emails.send(emailPayload as any);
    if (data.error) {
      console.warn('⚠️ [Resend Warning]:', data.error.message);
    } else {
      console.log(`✅ Email enviado vía Resend a [${recipients.join(', ')}]`);
    }
    return data;
  } catch (error) {
    console.error('❌ Error enviando email con Resend:', error);
    return null;
  }
}
