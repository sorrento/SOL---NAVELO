import { db } from '../config/firebase.js';
import { sendEmailNotification } from './resendService.js';
import { escapeHtml } from '../utils/html.js';

interface ReminderTicketItem {
  id: string;
  title: string;
  status: string;
  companyName?: string;
  waitingDays: number;
  waitingHours: number;
}

function buildClientReminderEmailHtml(authorName: string, items: ReminderTicketItem[]): string {
  const count = items.length;
  const ticketRowsHtml = items.map((item) => {
    const isValidation = item.status === 'validar_usuario';
    const badgeColor = isValidation ? '#15803d' : '#b45309';
    const badgeBg = isValidation ? '#f0fdf4' : '#fef3c7';
    const badgeBorder = isValidation ? '#bbf7d0' : '#fde68a';
    const badgeLabel = isValidation ? 'Validar Solución' : 'Respuesta Requerida';
    const waitFormatted = item.waitingDays > 0 ? `${item.waitingDays}d ${item.waitingHours}h` : `${item.waitingHours}h`;
    const safeId = escapeHtml(item.id);
    const safeCompany = escapeHtml(item.companyName);
    const safeTitle = escapeHtml(item.title);

    return `
      <tr style="border-bottom: 1px solid #e2e8f0;">
        <td style="padding: 12px 14px; vertical-align: top;">
          <span style="font-weight: 800; color: #0284c7; font-size: 13px;">#${safeId}</span>
          ${safeCompany ? `<span style="font-size: 11px; color: #64748b; background: #f1f5f9; padding: 2px 6px; border-radius: 4px; margin-left: 6px;">${safeCompany}</span>` : ''}
          <div style="font-weight: 700; color: #1e293b; font-size: 14px; margin-top: 4px;">
            ${safeTitle}
          </div>
        </td>
        <td style="padding: 12px 14px; vertical-align: middle;">
          <span style="display: inline-block; padding: 3px 8px; border-radius: 6px; font-size: 11px; font-weight: 700; color: ${badgeColor}; background: ${badgeBg}; border: 1px solid ${badgeBorder};">
            ${badgeLabel}
          </span>
        </td>
        <td style="padding: 12px 14px; vertical-align: middle; text-align: center; font-weight: 700; color: #475569; font-size: 13px;">
          ⏳ ${waitFormatted}
        </td>
        <td style="padding: 12px 14px; vertical-align: middle; text-align: right;">
          <a href="https://ticketator.web.app" style="display: inline-block; background-color: #0284c7; color: #ffffff; padding: 6px 12px; border-radius: 6px; text-decoration: none; font-size: 12px; font-weight: bold;">
            Ver Ticket →
          </a>
        </td>
      </tr>
    `;
  }).join('');

  return `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 620px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05);">
      <div style="background: linear-gradient(135deg, #0284c7 0%, #0369a1 100%); padding: 24px 28px; color: #ffffff;">
        <div style="font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; opacity: 0.85; margin-bottom: 4px;">
          Ticketator • Resumen de Casos Pendientes
        </div>
        <h2 style="margin: 0; font-size: 20px; font-weight: 800;">
          Hola ${escapeHtml(authorName.split(' ')[0])}, tienes ${count} caso${count > 1 ? 's' : ''} esperando tu revisión
        </h2>
      </div>

      <div style="padding: 24px 28px;">
        <p style="font-size: 14px; color: #475569; line-height: 1.5; margin: 0 0 18px 0;">
          Para mantener tus solicitudes avanzando y cumplir con los tiempos de resolución, necesitamos tu confirmación o información adicional en los siguientes tickets:
        </p>

        <table style="width: 100%; border-collapse: collapse; margin-bottom: 24px;">
          <thead>
            <tr style="background: #f8fafc; border-bottom: 2px solid #e2e8f0;">
              <th style="padding: 10px 14px; text-align: left; font-size: 12px; color: #64748b; text-transform: uppercase;">Ticket</th>
              <th style="padding: 10px 14px; text-align: left; font-size: 12px; color: #64748b; text-transform: uppercase;">Estado</th>
              <th style="padding: 10px 14px; text-align: center; font-size: 12px; color: #64748b; text-transform: uppercase;">En espera</th>
              <th style="padding: 10px 14px; text-align: right; font-size: 12px; color: #64748b; text-transform: uppercase;">Acción</th>
            </tr>
          </thead>
          <tbody>
            ${ticketRowsHtml}
          </tbody>
        </table>

        <div style="background-color: #f8fafc; border-radius: 8px; padding: 14px 18px; border: 1px solid #e2e8f0; margin-bottom: 22px;">
          <p style="margin: 0; font-size: 13px; color: #64748b; line-height: 1.4;">
            💡 <strong>¿Por qué recibes este email?</strong> Queremos que ningún caso se quede estancado. Este recordatorio se envía como máximo una vez al día mientras un caso requiera tu feedback o validación.
          </p>
        </div>

        <div style="text-align: center; margin: 24px 0 10px 0;">
          <a href="https://ticketator.web.app" style="background-color: #0284c7; color: #ffffff; padding: 12px 28px; border-radius: 8px; text-decoration: none; font-weight: bold; font-size: 14px; display: inline-block; box-shadow: 0 2px 4px rgba(2, 132, 199, 0.25);">
            Ir al Portal de Ticketator
          </a>
        </div>
      </div>

      <div style="background: #f8fafc; padding: 16px 28px; border-top: 1px solid #e2e8f0; font-size: 12px; color: #94a3b8; text-align: center;">
        Ticketator Support & Development Team • Notificaciones Automáticas
      </div>
    </div>
  `;
}

/**
 * Busca tickets en espera de feedback/validación >= 24h y envía recordatorios agrupados por cliente.
 */
export async function sendPendingClientReminders(): Promise<{
  emailsSent: number;
  clientsNotified: string[];
  message?: string;
}> {
  const now = Date.now();
  const ONE_DAY_MS = 24 * 60 * 60 * 1000;

  const ticketsSnap = await db.collection('tickets')
    .where('archived', '!=', true)
    .get();

  const pendingByClient: Record<
    string,
    { authorName: string; tickets: Array<ReminderTicketItem & { docRef: FirebaseFirestore.DocumentReference }> }
  > = {};

  ticketsSnap.forEach((docSnap) => {
    const t = docSnap.data();
    const status = t.status;
    if (status !== 'requiere_info' && status !== 'validar_usuario') return;

    const authorEmail = (t.authorEmail || '').trim().toLowerCase();
    if (!authorEmail) return;

    const enteredAt = t.clientEnteredAt
      ? new Date(t.clientEnteredAt).getTime()
      : new Date(t.updatedAt || t.createdAt).getTime();
    const waitingMs = now - enteredAt;
    if (waitingMs < ONE_DAY_MS) return;

    if (t.lastClientReminderSentAt) {
      const lastSent = new Date(t.lastClientReminderSentAt).getTime();
      if (now - lastSent < ONE_DAY_MS) return;
    }

    if (!pendingByClient[authorEmail]) {
      pendingByClient[authorEmail] = {
        authorName: t.authorName || 'Usuario',
        tickets: []
      };
    }

    pendingByClient[authorEmail].tickets.push({
      id: t.id || docSnap.id,
      title: t.title,
      status: t.status,
      companyName: t.companyName,
      waitingDays: Math.floor(waitingMs / ONE_DAY_MS),
      waitingHours: Math.floor((waitingMs % ONE_DAY_MS) / (1000 * 60 * 60)),
      docRef: docSnap.ref
    });
  });

  const clientEmails = Object.keys(pendingByClient);
  if (clientEmails.length === 0) {
    return {
      emailsSent: 0,
      clientsNotified: [],
      message: 'No hay tickets esperando cliente que requieran recordatorio hoy.'
    };
  }

  let emailsSent = 0;

  for (const email of clientEmails) {
    const clientData = pendingByClient[email];
    const items = clientData.tickets;
    const count = items.length;

    await sendEmailNotification(
      email,
      `🔔 [Ticketator] Tienes ${count} caso${count > 1 ? 's' : ''} esperando tu feedback`,
      buildClientReminderEmailHtml(clientData.authorName, items),
      { from: 'Ticketator <notificaciones@npr.cl>' }
    );

    const nowIso = new Date().toISOString();
    for (const item of items) {
      await item.docRef.update({ lastClientReminderSentAt: nowIso });
    }

    emailsSent++;
  }

  return { emailsSent, clientsNotified: clientEmails };
}
