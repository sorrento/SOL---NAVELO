import { Resend } from 'resend';

// Default sender email using verified domain npr.cl
const SENDER_EMAIL = process.env.RESEND_FROM_EMAIL || 'NPR <notificaciones@npr.cl>';

export interface SendEmailOptions {
  from?: string;
  replyTo?: string | string[];
  cc?: string | string[];
  bcc?: string | string[];
}

export async function sendEmailNotification(
  to: string | string[],
  subject: string,
  html: string,
  options?: SendEmailOptions
) {
  const resendApiKey = process.env.RESEND_API_KEY;
  if (!resendApiKey) {
    console.warn('⚠️ [Resend] RESEND_API_KEY not configured. Skipping email dispatch.');
    return null;
  }

  // Deduplicate and filter valid emails
  const rawList = Array.isArray(to) ? to : [to];
  const recipients = Array.from(
    new Set(
      rawList
        .filter((e): e is string => typeof e === 'string' && !!e.trim())
        .map(e => e.toLowerCase().trim())
    )
  );

  if (recipients.length === 0) {
    console.warn('⚠️ [Resend] No valid recipients provided. Skipping email dispatch.');
    return null;
  }

  try {
    const resend = new Resend(resendApiKey);

    const emailPayload: any = {
      from: options?.from || SENDER_EMAIL,
      to: recipients,
      subject,
      html
    };

    if (options?.replyTo) {
      emailPayload.reply_to = options.replyTo;
    }

    if (options?.cc) {
      const ccList = Array.isArray(options.cc) ? options.cc : [options.cc];
      const validCc = Array.from(
        new Set(
          ccList
            .filter((e): e is string => typeof e === 'string' && !!e.trim())
            .map(e => e.toLowerCase().trim())
            .filter(e => !recipients.includes(e))
        )
      );
      if (validCc.length > 0) {
        emailPayload.cc = validCc;
      }
    }

    if (options?.bcc) {
      const bccList = Array.isArray(options.bcc) ? options.bcc : [options.bcc];
      const validBcc = bccList.filter(Boolean).map(e => e.trim());
      if (validBcc.length > 0) {
        emailPayload.bcc = validBcc;
      }
    }

    const data = await resend.emails.send(emailPayload);
    
    if (data.error) {
      console.warn('⚠️ [Resend Warning]:', data.error.message);
    } else {
      console.log(`✅ Email successfully sent via Resend to [${recipients.join(', ')}] (Reply-To: ${options?.replyTo || 'None'}, BCC: ${options?.bcc || 'None'}):`, data);
    }
    return data;
  } catch (error) {
    console.error('❌ Error sending email with Resend:', error);
    return null;
  }
}


