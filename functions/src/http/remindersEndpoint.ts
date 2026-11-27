import * as functions from 'firebase-functions';
import { db } from '../firebaseAdmin';
import { sendEmailNotification } from '../resend_service';
import { buildClientReminderEmailHtml, ReminderTicketItem } from '../templates/reminderEmail';

export const ticketator_sendClientRemindersHttp = functions.https.onRequest(async (req, res) => {
  res.set('Access-Control-Allow-Origin', '*');
  res.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.set('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.status(204).send('');
    return;
  }

  try {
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

      const enteredAt = t.clientEnteredAt ? new Date(t.clientEnteredAt).getTime() : new Date(t.updatedAt || t.createdAt).getTime();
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
      res.status(200).json({ message: 'No hay tickets esperando cliente que requieran recordatorio hoy.', sentCount: 0 });
      return;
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

    res.status(200).json({ success: true, emailsSent, clientsNotified: clientEmails });
  } catch (error: any) {
    console.error('Error en ticketator_sendClientRemindersHttp:', error);
    res.status(500).json({ error: error.message });
  }
});
