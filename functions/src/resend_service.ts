import { Resend } from 'resend';

// Default sender email using domain boletas.npr.cl
const SENDER_EMAIL = process.env.RESEND_FROM_EMAIL || 'Ticketator <notificaciones@boletas.npr.cl>';

export async function sendEmailNotification(to: string | string[], subject: string, html: string) {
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
    const data = await resend.emails.send({
      from: SENDER_EMAIL,
      to: recipients,
      subject,
      html
    });
    
    if (data.error) {
      console.warn('⚠️ [Resend Warning]:', data.error.message);
    } else {
      console.log(`✅ Email successfully sent via Resend to [${recipients.join(', ')}]:`, data);
    }
    return data;
  } catch (error) {
    console.error('❌ Error sending email with Resend:', error);
    return null;
  }
}


