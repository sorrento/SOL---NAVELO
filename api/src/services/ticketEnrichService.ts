import { db } from '../config/firebase.js';
import { processTicketWithGemini } from './geminiService.js';
import { sendEmailNotification } from './resendService.js';
import { escapeHtml, sanitizeHttpsUrl } from '../utils/html.js';

function formatPriorityName(priority?: string): string {
  if (!priority) return 'Normal';
  const map: Record<string, string> = {
    normal: 'Normal',
    high: 'High',
    urgent: 'Urgent'
  };
  return map[priority.toLowerCase()] || priority.toUpperCase();
}

function formatCategoryName(category?: string): string {
  if (!category) return 'General';
  const map: Record<string, string> = {
    bug: 'Bug',
    feature: 'Feature Request',
    support: 'Support'
  };
  return map[category.toLowerCase()] || category.toUpperCase();
}

async function getDevEmails(): Promise<string[]> {
  const devEmails = new Set<string>();
  const defaultAdmin = process.env.DEV_ADMIN_EMAIL || 'brain@npr.cl';
  devEmails.add(defaultAdmin.toLowerCase().trim());

  try {
    const devsSnap = await db.collection('users')
      .where('role', '==', 'dev')
      .where('status', '==', 'approved')
      .get();

    devsSnap.forEach((doc) => {
      const email = doc.data()?.email;
      if (email && typeof email === 'string' && email.trim()) {
        devEmails.add(email.toLowerCase().trim());
      }
    });
  } catch (err) {
    console.warn('No se pudieron cargar emails de devs desde Firestore:', err);
  }

  return Array.from(devEmails);
}

async function getProjectCcEmails(companyName?: string): Promise<string[]> {
  if (!companyName || !companyName.trim()) return [];
  const cleanDocId = companyName.toLowerCase().trim().replace(/[^a-z0-9]/g, '_');
  try {
    const docSnap = await db.collection('project_notifications').doc(cleanDocId).get();
    if (docSnap.exists) {
      const data = docSnap.data();
      if (Array.isArray(data?.ccEmails)) {
        return data.ccEmails
          .filter((e: any) => typeof e === 'string' && e.trim())
          .map((e: string) => e.toLowerCase().trim());
      }
    }
  } catch (err) {
    console.warn(`No se pudieron cargar project_notifications para ${companyName}:`, err);
  }
  return [];
}

interface EnrichedTicketSummary {
  finalTitle: any;
  finalDescription: any;
  finalCategory: any;
  finalPriority: any;
}

interface EnrichedTicketContext extends EnrichedTicketSummary {
  finalTranscription: any;
  finalCompanyName: any;
}

async function getAlreadyEnrichedTicket(
  ticketId: string,
  rawTicket: Record<string, any>
): Promise<EnrichedTicketSummary | null> {
  try {
    const existingSnap = await db.collection('tickets').doc(ticketId).get();
    if (existingSnap.exists) {
      const data = existingSnap.data();
      if (data?.creationNotificationSent || data?.aiProcessed) {
        return {
          finalTitle: data.title || rawTicket.title,
          finalDescription: data.description || rawTicket.description,
          finalCategory: data.category || rawTicket.category,
          finalPriority: data.priority || rawTicket.priority
        };
      }
    }
  } catch (errCheck) {
    console.warn('Error en verificación de idempotencia:', errCheck);
  }
  return null;
}

async function applyAiEnrichment(
  ticketId: string,
  rawTicket: Record<string, any>
): Promise<EnrichedTicketContext> {
  let finalTitle = rawTicket.title;
  let finalDescription = rawTicket.description;
  let finalCategory = rawTicket.category;
  let finalPriority = rawTicket.priority;
  let finalTranscription = rawTicket.transcription;
  let finalCompanyName = rawTicket.companyName;

  try {
    const rawComp = (rawTicket.companyName || '').trim();
    const aiResult = await processTicketWithGemini({
      rawText: rawTicket.rawInputText || rawTicket.description,
      transcription: rawTicket.transcription,
      videoUrl: rawTicket.videoUrl,
      imageUrl: rawTicket.imageUrl,
      audioUrl: rawTicket.audioUrl,
      attachments: rawTicket.attachments
    });

    finalTitle = aiResult.title;
    finalDescription = rawTicket.rawInputText || rawTicket.transcription || rawTicket.description || '';
    finalCategory = aiResult.category;
    finalPriority = rawTicket.isUserUrgent || rawTicket.priority === 'urgent' ? 'urgent' : (rawTicket.priority || 'normal');
    finalTranscription = aiResult.transcription;
    finalCompanyName = rawComp || rawTicket.companyName || null;

    await db.collection('tickets').doc(ticketId).update({
      title: finalTitle,
      description: finalDescription,
      category: finalCategory,
      priority: finalPriority,
      transcription: finalTranscription,
      companyName: finalCompanyName || null,
      aiProcessed: true,
      aiModel: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
      updatedAt: new Date().toISOString()
    });
  } catch (e) {
    console.warn('[Ticketator API] Error procesando ticket con IA:', e);
  }

  return {
    finalTitle,
    finalDescription,
    finalCategory,
    finalPriority,
    finalTranscription,
    finalCompanyName
  };
}

function buildNewTicketNotificationHtml(
  ticketId: string,
  rawTicket: Record<string, any>,
  enriched: EnrichedTicketContext
): string {
  const { finalTitle, finalDescription, finalCategory, finalPriority, finalTranscription, finalCompanyName } = enriched;
  const safeTicketId = escapeHtml(ticketId);
  const safeTitle = escapeHtml(finalTitle);
  const safeDescription = escapeHtml(finalDescription);
  const safeTranscription = escapeHtml(finalTranscription);
  const safeCompanyName = escapeHtml(finalCompanyName);
  const safeAuthorName = escapeHtml(rawTicket.authorName || 'User');
  const safeAuthorEmail = escapeHtml(rawTicket.authorEmail || '');
  const safePriority = escapeHtml(formatPriorityName(finalPriority));
  const safeCategory = escapeHtml(formatCategoryName(finalCategory));
  const safeVideoUrl = sanitizeHttpsUrl(rawTicket.videoUrl);
  const safeImageUrl = sanitizeHttpsUrl(rawTicket.imageUrl);

  return `
      <div style="font-family: Arial, sans-serif; max-width: 600px; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #ffffff; color: #1e293b;">
        <div style="border-bottom: 2px solid #0284c7; padding-bottom: 12px; margin-bottom: 16px;">
          <h2 style="color: #0284c7; margin: 0; font-size: 20px;">New Ticket Processed by AI</h2>
          ${safeCompanyName ? `
            <div style="margin-top: 6px;">
              <span style="display: inline-block; background-color: #0f172a; color: #ffffff; font-size: 13px; font-weight: bold; padding: 3px 10px; border-radius: 6px; letter-spacing: 0.02em;">
                ${safeCompanyName}
              </span>
            </div>
          ` : ''}
        </div>
        <p style="margin: 6px 0;"><strong>ID:</strong> #${safeTicketId}</p>
        <p style="margin: 6px 0;"><strong>Title:</strong> ${safeTitle}</p>
        <p style="margin: 6px 0;"><strong>Reported By:</strong> ${safeAuthorName} (${safeAuthorEmail})</p>
        ${safeCompanyName ? `<p style="margin: 6px 0;"><strong>Company / App:</strong> <span style="font-weight: bold; color: #0f172a;">${safeCompanyName}</span></p>` : ''}
        <p style="margin: 6px 0;"><strong>Priority:</strong> <span style="font-weight: bold; color: ${finalPriority === 'urgent' ? '#dc2626' : finalPriority === 'high' ? '#ea580c' : '#2563eb'}">${safePriority}</span></p>
        <p style="margin: 6px 0;"><strong>Category:</strong> ${safeCategory}</p>

        <h4 style="margin: 16px 0 6px 0; color: #334155;">Ticket Description / User Note:</h4>
        <div style="background: #f8fafc; padding: 14px; border-left: 4px solid #0284c7; border-radius: 4px; margin: 8px 0; line-height: 1.5; color: #1e293b; white-space: pre-wrap;">
          ${safeDescription}
        </div>

        ${safeTranscription ? `
          <div style="background: #f0f9ff; padding: 10px 14px; border-left: 4px solid #38bdf8; border-radius: 4px; margin: 12px 0;">
            <p style="margin: 0; font-size: 13px; color: #0369a1;"><strong>Voice Dictation:</strong> <em>"${safeTranscription}"</em></p>
          </div>
        ` : ''}

        <div style="margin-top: 18px;">
          ${safeVideoUrl ? `<a href="${escapeHtml(safeVideoUrl)}" style="background: #0284c7; color: white; padding: 8px 16px; border-radius: 6px; text-decoration: none; font-size: 13px; font-weight: bold; display: inline-block; margin-right: 8px; margin-bottom: 8px;">View Screen Clip</a>` : ''}
          ${safeImageUrl ? `<a href="${escapeHtml(safeImageUrl)}" style="background: #4f46e5; color: white; padding: 8px 16px; border-radius: 6px; text-decoration: none; font-size: 13px; font-weight: bold; display: inline-block; margin-bottom: 8px;">View Screenshot</a>` : ''}
        </div>

        <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
        <p style="font-size: 12px; color: #64748b; margin: 0;">Ticketator Automated Notification System</p>
      </div>
    `;
}

/**
 * Enriquece un ticket recién creado con Gemini y envía la notificación inicial por Resend (idempotente).
 */
export async function processTicketAndEnrich(ticketId: string, rawTicket: Record<string, any>) {
  const alreadyProcessed = await getAlreadyEnrichedTicket(ticketId, rawTicket);
  if (alreadyProcessed) return alreadyProcessed;

  const enriched = await applyAiEnrichment(ticketId, rawTicket);
  const { finalTitle, finalDescription, finalCategory, finalPriority, finalCompanyName } = enriched;

  const devEmails = await getDevEmails();
  const recipients = Array.from(new Set([...devEmails, rawTicket.authorEmail].filter(Boolean)));
  const projectCc = await getProjectCcEmails(finalCompanyName);

  const isUrgentTicket = rawTicket.isUserUrgent || rawTicket.priority === 'urgent' || finalPriority === 'urgent';
  const alertEmojiPrefix = isUrgentTicket ? '🚨 ' : '';
  const emailPrefix = finalCompanyName ? `[Ticketator | ${finalCompanyName}]` : '[Ticketator]';

  const emailResult = await sendEmailNotification(
    recipients,
    `${alertEmojiPrefix}${emailPrefix} New Ticket #${ticketId}: ${finalTitle}`,
    buildNewTicketNotificationHtml(ticketId, rawTicket, enriched),
    { cc: projectCc }
  );

  if (emailResult.sent) {
    try {
      await db.collection('tickets').doc(ticketId).update({
        creationNotificationSent: true,
        creationNotificationError: null
      });
    } catch (flagErr) {
      console.error(`[Ticketator API] Error actualizando creationNotificationSent en #${ticketId}:`, flagErr);
    }
  } else {
    console.error(
      `[Ticketator API] Falló notificación de creación para #${ticketId}: ${emailResult.error || 'Error desconocido'}`
    );
    try {
      await db.collection('tickets').doc(ticketId).update({
        creationNotificationSent: false,
        creationNotificationError: emailResult.error || 'Error enviando notificación'
      });
    } catch (flagErr) {
      console.error(`[Ticketator API] Error registrando fallo de notificación en #${ticketId}:`, flagErr);
    }
  }

  return { finalTitle, finalDescription, finalCategory, finalPriority, notificationSent: emailResult.sent };
}
