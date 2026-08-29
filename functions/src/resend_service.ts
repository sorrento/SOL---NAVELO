import { Resend } from 'resend';

const resendApiKey = process.env.RESEND_API_KEY || '';
const resend = new Resend(resendApiKey);

// Usamos el dominio verificado del cliente boletas.npr.cl
const SENDER_EMAIL = process.env.RESEND_FROM_EMAIL || 'Ticketator <notificaciones@boletas.npr.cl>';

export async function sendEmailNotification(to: string | string[], subject: string, html: string) {
  try {
    const data = await resend.emails.send({
      from: SENDER_EMAIL,
      to: Array.isArray(to) ? to : [to],
      subject,
      html
    });
    
    if (data.error) {
      console.warn('⚠️ [Resend Sandbox Warning]:', data.error.message);
    } else {
      console.log('✅ Email enviado via Resend:', data);
    }
    return data;
  } catch (error) {
    console.error('❌ Error enviando email con Resend:', error);
    return null;
  }
}

