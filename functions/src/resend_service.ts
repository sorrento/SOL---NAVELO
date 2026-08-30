import { Resend } from 'resend';

// Usamos el dominio verificado del cliente boletas.npr.cl
const SENDER_EMAIL = process.env.RESEND_FROM_EMAIL || 'Ticketator <notificaciones@boletas.npr.cl>';

export async function sendEmailNotification(to: string | string[], subject: string, html: string) {
  const resendApiKey = process.env.RESEND_API_KEY;
  if (!resendApiKey) {
    console.warn('⚠️ [Resend] RESEND_API_KEY no configurada. Omitiendo despacho de email.');
    return null;
  }

  try {
    const resend = new Resend(resendApiKey);
    const data = await resend.emails.send({
      from: SENDER_EMAIL,
      to: Array.isArray(to) ? to : [to],
      subject,
      html
    });
    
    if (data.error) {
      console.warn('⚠️ [Resend Warning]:', data.error.message);
    } else {
      console.log('✅ Email enviado via Resend:', data);
    }
    return data;
  } catch (error) {
    console.error('❌ Error enviando email con Resend:', error);
    return null;
  }
}

