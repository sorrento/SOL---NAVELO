import * as functions from 'firebase-functions';
import * as admin from 'firebase-admin';
import { getFirestore } from 'firebase-admin/firestore';
import { randomUUID } from 'crypto';
import * as Busboy from 'busboy';
import { sendEmailNotification } from './resend_service';
import { processTicketWithGemini, generateReleaseNotesWithGemini } from './gemini_service';

const app = admin.initializeApp();
// Database connection to 'ticketator' Firestore database
const db = getFirestore(app, 'ticketator');

// Helper to format status names in English
function formatStatusName(status?: string): string {
  if (!status) return 'Unknown';
  const map: Record<string, string> = {
    abierto: 'Open',
    en_revision: 'In Review',
    requiere_info: 'Needs Info',
    pendiente_despliegue: 'Ready to Deploy',
    validar_usuario: 'User Validation',
    resuelto: 'Resolved',
    cerrado: 'Closed'
  };
  return map[status.toLowerCase()] || status.toUpperCase();
}

// Helper to format priority in English
function formatPriorityName(priority?: string): string {
  if (!priority) return 'Normal';
  const map: Record<string, string> = {
    normal: 'Normal',
    high: 'High',
    urgent: 'Urgent'
  };
  return map[priority.toLowerCase()] || priority.toUpperCase();
}

// Helper to format category in English
function formatCategoryName(category?: string): string {
  if (!category) return 'General';
  const map: Record<string, string> = {
    bug: 'Bug',
    feature: 'Feature Request',
    support: 'Support'
  };
  return map[category.toLowerCase()] || category.toUpperCase();
}

// Fetch all dev / admin email addresses
async function getDevEmails(): Promise<string[]> {
  const devEmails = new Set<string>();

  // Configured default dev admin email
  const defaultAdmin = process.env.DEV_ADMIN_EMAIL || 'brain@npr.cl';
  devEmails.add(defaultAdmin.toLowerCase().trim());

  try {
    const devsSnap = await db.collection('users')
      .where('role', '==', 'dev')
      .where('status', '==', 'approved')
      .get();

    devsSnap.forEach(doc => {
      const email = doc.data()?.email;
      if (email && typeof email === 'string' && email.trim()) {
        devEmails.add(email.toLowerCase().trim());
      }
    });
  } catch (err) {
    console.warn('Could not load dev users from Firestore:', err);
  }

  return Array.from(devEmails);
}

// Fetch configured partner CC emails for a given company / project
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
    console.warn(`Could not load project_notifications for ${companyName}:`, err);
  }
  return [];
}


// Common helper to process a ticket with Gemini and send email notifications
async function processTicketAndEnrich(ticketId: string, rawTicket: any) {
  // Verificación de idempotencia: Si ya fue procesado o notificado, evitar duplicar envíos
  try {
    const existingSnap = await db.collection('tickets').doc(ticketId).get();
    if (existingSnap.exists) {
      const data = existingSnap.data();
      if (data?.creationNotificationSent || data?.aiProcessed) {
        console.log(`⏩ [Ticketator] Ticket #${ticketId} ya procesado o notificado. Omitiendo duplicado.`);
        return {
          finalTitle: data.title || rawTicket.title,
          finalDescription: data.description || rawTicket.description,
          finalCategory: data.category || rawTicket.category,
          finalPriority: data.priority || rawTicket.priority
        };
      }
    }
  } catch (errCheck) {
    console.warn('Idempotency check error:', errCheck);
  }

  let finalTitle = rawTicket.title;
  let finalDescription = rawTicket.description;
  let finalCategory = rawTicket.category;
  let finalPriority = rawTicket.priority;
  let finalTranscription = rawTicket.transcription;
  let finalCompanyName = rawTicket.companyName;

  try {
    // Known company catalog from Firestore
    let knownCompanies: string[] = ['One Shipping', 'ArtBPO', 'Ticketator', 'Commercial CRM', 'Customer Portal', 'Billing'];
    try {
      const compSnap = await db.collection('companies').get();
      if (!compSnap.empty) {
        const fromDb: string[] = [];
        compSnap.forEach(doc => {
          const d = doc.data();
          if (d.name) fromDb.push(d.name);
        });
        if (fromDb.length > 0) {
          knownCompanies = Array.from(new Set([...knownCompanies, ...fromDb]));
        }
      }
    } catch (errComp) {
      console.warn('Could not load companies from Firestore:', errComp);
    }

    // Check if the user already set a project / company explicitly
    const rawComp = (rawTicket.companyName || '').trim();
    const isInternalComp = rawComp.toLowerCase() === 'npr' || rawComp.toLowerCase() === 'npr core' || rawComp.toLowerCase() === 'ticketator dev';
    const hasUserCompany = !!(!isInternalComp && rawComp);

    const aiResult = await processTicketWithGemini({
      rawText: rawTicket.rawInputText || rawTicket.description,
      transcription: rawTicket.transcription,
      videoUrl: rawTicket.videoUrl,
      imageUrl: rawTicket.imageUrl,
      audioUrl: rawTicket.audioUrl,
      attachments: rawTicket.attachments,
      knownCompanies,
      skipCompanyPrediction: hasUserCompany
    });

    finalTitle = aiResult.title;
    // Preservar la descripción original del usuario (rawInputText / transcription / description)
    finalDescription = rawTicket.rawInputText || rawTicket.transcription || rawTicket.description || '';
    finalCategory = aiResult.category;
    // Si el usuario marcó explícitamente el ticket como urgente, preservar 'urgent'
    if (rawTicket.isUserUrgent || rawTicket.priority === 'urgent') {
      finalPriority = 'urgent';
    } else {
      finalPriority = rawTicket.priority || 'normal';
    }
    finalTranscription = aiResult.transcription;

    // Resolve Company / App:
    // If the user already fixed a company, respect it and NEVER overwrite or predict.
    let resolvedCompany: string | undefined = hasUserCompany ? rawComp : undefined;

    if (!hasUserCompany) {
      // 1. If Gemini AI detected a valid company, use it!
      if (aiResult.companyName && aiResult.companyName.toLowerCase() !== 'unknown') {
        resolvedCompany = aiResult.companyName;
        try {
          const cleanId = resolvedCompany.toLowerCase().replace(/[^a-z0-9]/g, '_');
          await db.collection('companies').doc(cleanId).set({
            id: cleanId,
            name: resolvedCompany,
            createdAt: new Date().toISOString()
          }, { merge: true });
        } catch (_) {}
      }

      // 2. Fallback: If company is still undefined and user has an authorId or authorEmail,
      // find the company used in their most recent ticket that has a valid external company.
      if (!resolvedCompany) {
        try {
          const authorEmail = (rawTicket.authorEmail || '').trim().toLowerCase();
          const authorId = rawTicket.authorId;

          let querySnapshot: FirebaseFirestore.QuerySnapshot | null = null;
          if (authorEmail) {
            querySnapshot = await db.collection('tickets')
              .where('authorEmail', '==', authorEmail)
              .get();
          } else if (authorId) {
            querySnapshot = await db.collection('tickets')
              .where('authorId', '==', authorId)
              .get();
          }

          if (querySnapshot && !querySnapshot.empty) {
            // Sort by createdAt descending in memory (avoid composite index requirement)
            const validTickets = querySnapshot.docs
              .map(d => d.data())
              .filter(t => {
                if (t.id === ticketId) return false;
                const c = (t.companyName || '').trim().toLowerCase();
                return c && c !== 'npr' && c !== 'npr core' && c !== 'ticketator dev';
              })
              .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());

            if (validTickets.length > 0 && validTickets[0].companyName) {
              resolvedCompany = validTickets[0].companyName.trim();
              console.log(`ℹ️ [Ticketator] Company fallback resolved from last ticket for ${authorEmail || authorId}: "${resolvedCompany}"`);
            }
          }
        } catch (fallbackErr) {
          console.warn('Could not retrieve fallback company from previous tickets:', fallbackErr);
        }
      }
    }

    finalCompanyName = resolvedCompany || finalCompanyName;

    // Update document in Firestore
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

    console.log(`✨ [Ticketator] Ticket #${ticketId} enriched with AI: "${finalTitle}" [${finalPriority}] (Company: ${finalCompanyName || 'N/A'})`);
  } catch (e) {
    console.warn('[Ticketator] Failed to process with AI:', e);
  }

  // Get dev recipients and author
  const devEmails = await getDevEmails();
  const recipients = Array.from(new Set([...devEmails, rawTicket.authorEmail].filter(Boolean)));

  // Get project partner CC recipients
  const projectCc = await getProjectCcEmails(finalCompanyName);

  // Send email via Resend
  const isUrgentTicket = rawTicket.isUserUrgent || rawTicket.priority === 'urgent' || finalPriority === 'urgent';
  const alertEmojiPrefix = isUrgentTicket ? '🚨 ' : '';
  const emailPrefix = finalCompanyName ? `[Ticketator | ${finalCompanyName}]` : '[Ticketator]';
  await sendEmailNotification(
    recipients,
    `${alertEmojiPrefix}${emailPrefix} New Ticket #${ticketId}: ${finalTitle}`,
    `
      <div style="font-family: Arial, sans-serif; max-width: 600px; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #ffffff; color: #1e293b;">
        <div style="border-bottom: 2px solid #0284c7; padding-bottom: 12px; margin-bottom: 16px;">
          <h2 style="color: #0284c7; margin: 0; font-size: 20px;">New Ticket Processed by AI</h2>
          ${finalCompanyName ? `
            <div style="margin-top: 6px;">
              <span style="display: inline-block; background-color: #0f172a; color: #ffffff; font-size: 13px; font-weight: bold; padding: 3px 10px; border-radius: 6px; letter-spacing: 0.02em;">
                ${finalCompanyName}
              </span>
            </div>
          ` : ''}
        </div>
        <p style="margin: 6px 0;"><strong>ID:</strong> #${ticketId}</p>
        <p style="margin: 6px 0;"><strong>Title:</strong> ${finalTitle}</p>
        <p style="margin: 6px 0;"><strong>Reported By:</strong> ${rawTicket.authorName || 'User'} (${rawTicket.authorEmail})</p>
        ${finalCompanyName ? `<p style="margin: 6px 0;"><strong>Company / App:</strong> <span style="font-weight: bold; color: #0f172a;">${finalCompanyName}</span></p>` : ''}
        <p style="margin: 6px 0;"><strong>Priority:</strong> <span style="font-weight: bold; color: ${finalPriority === 'urgent' ? '#dc2626' : finalPriority === 'high' ? '#ea580c' : '#2563eb'}">${formatPriorityName(finalPriority)}</span></p>
        <p style="margin: 6px 0;"><strong>Category:</strong> ${formatCategoryName(finalCategory)}</p>
        
        <h4 style="margin: 16px 0 6px 0; color: #334155;">Ticket Description / User Note:</h4>
        <div style="background: #f8fafc; padding: 14px; border-left: 4px solid #0284c7; border-radius: 4px; margin: 8px 0; line-height: 1.5; color: #1e293b; white-space: pre-wrap;">
          ${finalDescription}
        </div>

        ${finalTranscription ? `
          <div style="background: #f0f9ff; padding: 10px 14px; border-left: 4px solid #38bdf8; border-radius: 4px; margin: 12px 0;">
            <p style="margin: 0; font-size: 13px; color: #0369a1;"><strong>Voice Dictation:</strong> <em>"${finalTranscription}"</em></p>
          </div>
        ` : ''}

        <div style="margin-top: 18px;">
          ${rawTicket.videoUrl ? `<a href="${rawTicket.videoUrl}" style="background: #0284c7; color: white; padding: 8px 16px; border-radius: 6px; text-decoration: none; font-size: 13px; font-weight: bold; display: inline-block; margin-right: 8px; margin-bottom: 8px;">View Screen Clip</a>` : ''}
          ${rawTicket.imageUrl ? `<a href="${rawTicket.imageUrl}" style="background: #4f46e5; color: white; padding: 8px 16px; border-radius: 6px; text-decoration: none; font-size: 13px; font-weight: bold; display: inline-block; margin-bottom: 8px;">View Screenshot</a>` : ''}
        </div>

        <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
        <p style="font-size: 12px; color: #64748b; margin: 0;">Ticketator Automated Notification System</p>
      </div>
    `,
    { cc: projectCc }
  );

  // Marcar que la notificación de creación ya fue enviada para prevenir duplicados
  try {
    await db.collection('tickets').doc(ticketId).update({
      creationNotificationSent: true
    });
  } catch (_) {}

  return { finalTitle, finalDescription, finalCategory, finalPriority };
}

// 1. Trigger Firestore: Ticket Created
export const ticketator_onTicketCreated = functions
  .firestore
  .database('ticketator')
  .document('tickets/{ticketId}')
  .onCreate(async (snap, context) => {
    const rawTicket = snap.data();
    const ticketId = context.params.ticketId;
    console.log(`🎬 [Trigger] New ticket detected: #${ticketId}`);
    await processTicketAndEnrich(ticketId, rawTicket);
  });

// 2. HTTPS Invokable endpoint
export const ticketator_processTicketHttp = functions.https.onRequest(async (req, res) => {
  res.set('Access-Control-Allow-Origin', '*');
  res.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.set('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.status(204).send('');
    return;
  }

  try {
    const { ticketId, ticketData } = req.body;
    if (!ticketId || !ticketData) {
      res.status(400).json({ error: 'ticketId and ticketData are required' });
      return;
    }

    console.log(`🚀 [HTTP Request] Processing Ticket #${ticketId} with Gemini`);
    const result = await processTicketAndEnrich(ticketId, ticketData);
    res.status(200).json({ success: true, ...result });
  } catch (error: any) {
    console.error('Error processing ticket via HTTP:', error);
    res.status(500).json({ error: error?.message || 'Internal error' });
  }
});

// Endpoint para generar Release Notes con IA
export const ticketator_generateReleaseNotesHttp = functions.https.onRequest(async (req, res) => {
  res.set('Access-Control-Allow-Origin', '*');
  res.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.set('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.status(204).send('');
    return;
  }

  try {
    const { projectName, fromVersion, toVersion, language, tickets } = req.body;
    if (!projectName || !fromVersion || !toVersion || !Array.isArray(tickets)) {
      res.status(400).json({ error: 'projectName, fromVersion, toVersion and tickets array are required' });
      return;
    }

    console.log(`🚀 [HTTP Request] Generating Release Notes for ${projectName} (${fromVersion} -> ${toVersion}) with ${tickets.length} tickets...`);
    const result = await generateReleaseNotesWithGemini({
      projectName,
      fromVersion,
      toVersion,
      language: language || 'es',
      tickets
    });

    res.status(200).json({ success: true, ...result });
  } catch (error: any) {
    console.error('Error generating release notes via HTTP:', error);
    res.status(500).json({ error: error?.message || 'Internal error' });
  }
});

// Proxy de imagen para permitir copiar imágenes al portapapeles sin restricciones de CORS del bucket
export const ticketator_getImageProxy = functions.https.onRequest(async (req, res) => {
  res.set('Access-Control-Allow-Origin', '*');
  res.set('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.set('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.status(204).send('');
    return;
  }

  const url = req.query.url as string;
  if (!url) {
    res.status(400).send('Missing url parameter');
    return;
  }

  try {
    const fetchRes = await fetch(url);
    if (!fetchRes.ok) {
      res.status(fetchRes.status).send('Failed to fetch image');
      return;
    }

    const contentType = fetchRes.headers.get('content-type') || 'image/png';
    const buffer = Buffer.from(await fetchRes.arrayBuffer());

    res.set('Content-Type', contentType);
    res.set('Cache-Control', 'public, max-age=86400');
    res.send(buffer);
  } catch (err: any) {
    console.error('Error proxying image:', err);
    res.status(500).send('Failed to proxy image');
  }
});

// Endpoint HTTPS de subida segura para redes corporativas (Firebase Cloud Functions)
export const ticketator_uploadFile = functions.runWith({
  timeoutSeconds: 120,
  memory: '512MB'
}).https.onRequest(async (req, res) => {
  res.set('Access-Control-Allow-Origin', '*');
  res.set('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    res.status(204).send('');
    return;
  }

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method Not Allowed' });
    return;
  }

  try {
    const busboy = Busboy({ headers: req.headers, limits: { fileSize: 100 * 1024 * 1024 } });
    const fields: Record<string, string> = {};
    let fileBuffer: Buffer | null = null;
    let fileName = '';
    let fileMime = '';

    busboy.on('field', (fieldname, val) => {
      fields[fieldname] = val;
    });

    busboy.on('file', (fieldname, fileStream, info) => {
      fileName = info.filename;
      fileMime = info.mimeType;
      const chunks: Buffer[] = [];
      fileStream.on('data', (data) => chunks.push(data));
      fileStream.on('end', () => {
        fileBuffer = Buffer.concat(chunks);
      });
    });

    busboy.on('finish', async () => {
      try {
        if (!fileBuffer) {
          res.status(400).json({ error: 'BadRequest', message: 'No file uploaded' });
          return;
        }

        const ticketId = fields.ticketId || 'temp';
        const uploadType = fields.type || 'attachment';
        const cleanFileName = (fileName || `file_${Date.now()}`).replace(/\s+/g, '_');

        let storagePath = '';
        if (uploadType === 'video') {
          storagePath = `tickets/${ticketId}/evidence_${Date.now()}_${cleanFileName}`;
        } else if (uploadType === 'audio') {
          storagePath = `tickets/${ticketId}/voice_${Date.now()}_${cleanFileName}`;
        } else {
          storagePath = `tickets/${ticketId}/attachments/${Date.now()}_${cleanFileName}`;
        }

        const bucket = admin.storage().bucket('ticketator');
        const fileRef = bucket.file(storagePath);
        const downloadToken = randomUUID();

        await fileRef.save(fileBuffer, {
          contentType: fileMime || 'application/octet-stream',
          resumable: false,
          metadata: {
            contentType: fileMime || 'application/octet-stream',
            metadata: {
              firebaseStorageDownloadTokens: downloadToken
            }
          }
        });

        const downloadUrl = `https://firebasestorage.googleapis.com/v0/b/${bucket.name}/o/${encodeURIComponent(storagePath)}?alt=media&token=${downloadToken}`;

        res.status(200).json({
          success: true,
          url: downloadUrl,
          storagePath,
          name: fileName || cleanFileName,
          size: fileBuffer.length,
          type: fileMime || 'application/octet-stream'
        });
      } catch (err: any) {
        console.error('Error saving file in Cloud Function:', err);
        res.status(500).json({ error: 'UploadError', message: err.message });
      }
    });

    busboy.on('error', (err: any) => {
      console.error('Busboy parsing error:', err);
      res.status(500).json({ error: 'UploadError', message: err.message });
    });

    // En Cloud Functions v1, req.rawBody contiene el buffer del body
    if ((req as any).rawBody) {
      busboy.end((req as any).rawBody);
    } else {
      req.pipe(busboy);
    }
  } catch (err: any) {
    console.error('General error handling upload:', err);
    res.status(500).json({ error: 'InternalError', message: err.message });
  }
});

// Trigger 3: Ticket Status Updated (Notifies dev team and author, excluding the actor)
export const ticketator_onTicketUpdated = functions
  .firestore
  .database('ticketator')
  .document('tickets/{ticketId}')
  .onUpdate(async (change, context) => {
    const before = change.before.data();
    const after = change.after.data();
    const ticketId = context.params.ticketId;

    if (before.status !== after.status) {
      console.log(`🔄 [Ticketator] Ticket #${ticketId} status changed: ${before.status} -> ${after.status}`);
      
      // No enviar email a nadie cuando el ticket pasa a 'pendiente_despliegue'
      if (after.status === 'pendiente_despliegue') {
        console.log(`ℹ️ [Ticketator] Status changed to 'pendiente_despliegue', skipping email notification for everyone.`);
        return;
      }

      // No enviar email si el ticket pasa de 'resuelto' a 'cerrado' (auto-cierre por inactividad de 3 días o cierre de cortesía)
      if (before.status === 'resuelto' && after.status === 'cerrado') {
        console.log(`ℹ️ [Ticketator] Status changed from 'resuelto' to 'cerrado' (auto-close/silent close), skipping email notification.`);
        return;
      }

      // No enviar email si el cambio fue emitido por el sistema / auto-cierre
      const actorId = after.lastActorId || '';
      const actorName = after.lastActorName || '';
      if (actorId === 'system_auto_close' || actorName.includes('Auto-cierre') || after.suppressEmail) {
        console.log(`ℹ️ [Ticketator] Status changed by system/auto-close, skipping email notification.`);
        return;
      }

      // Si el ticket pasa a validar_usuario dentro de un despliegue agrupado (batch), se omite el correo individual
      if (after.batchDeployId || after.suppressIndividualEmail) {
        console.log(`ℹ️ [Ticketator] Status changed to '${after.status}' via batch deploy #${after.batchDeployId || ''}, skipping individual email.`);
        return;
      }

      // Si el cambio de estado viene originado por un nuevo comentario con cambio de estado,
      // se omite este correo para evitar duplicados, ya que ticketator_onCommentCreated
      // despacha el correo consolidado (comentario + estado).
      if (after.statusChangeCommentId && after.statusChangeCommentId !== before.statusChangeCommentId) {
        console.log(`ℹ️ [Ticketator] Status change accompanied by comment #${after.statusChangeCommentId}. Skipping separate status email to prevent duplicate.`);
        return;
      }

      const devEmails = await getDevEmails();
      const actorEmail = (after.lastUpdatedByEmail || after.statusChangedByEmail || '').toLowerCase().trim();
      const recipients = Array.from(
        new Set([...devEmails, after.authorEmail].filter(e => Boolean(e) && e.toLowerCase().trim() !== actorEmail))
      );

      if (recipients.length === 0) return;

      const projectCc = await getProjectCcEmails(after.companyName);

      const isUrgentTicket = after.isUserUrgent || after.priority === 'urgent';
      const alertEmojiPrefix = isUrgentTicket ? '🚨 ' : '';
      const emailPrefix = after.companyName ? `[Ticketator | ${after.companyName}]` : '[Ticketator]';
      await sendEmailNotification(
        recipients,
        `${alertEmojiPrefix}${emailPrefix} Ticket #${ticketId} Status: ${formatStatusName(before.status)} -> ${formatStatusName(after.status)}`,
        `
          <div style="font-family: Arial, sans-serif; max-width: 600px; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #ffffff; color: #1e293b;">
            <div style="border-bottom: 2px solid #7c3aed; padding-bottom: 12px; margin-bottom: 16px;">
              <h2 style="color: #7c3aed; margin: 0; font-size: 20px;">Ticket #${ticketId} Status Update</h2>
              ${after.companyName ? `
                <div style="margin-top: 6px;">
                  <span style="display: inline-block; background-color: #0f172a; color: #ffffff; font-size: 13px; font-weight: bold; padding: 3px 10px; border-radius: 6px; letter-spacing: 0.02em;">
                    ${after.companyName}
                  </span>
                </div>
              ` : ''}
            </div>
            <p style="font-size: 15px; margin-bottom: 12px;">The status for ticket <strong>"${after.title}"</strong> has been updated:</p>
            
            <div style="background: #f8fafc; padding: 16px; border-radius: 8px; border: 1px solid #e2e8f0; margin: 16px 0; text-align: center;">
              <span style="font-size: 15px; color: #64748b; text-decoration: line-through; margin-right: 12px;">${formatStatusName(before.status)}</span>
              <span style="font-size: 16px; margin-right: 12px; color: #94a3b8;">-></span>
              <strong style="font-size: 16px; color: #7c3aed; background: #f5f3ff; padding: 6px 14px; border-radius: 6px; border: 1px solid #ddd6fe;">${formatStatusName(after.status)}</strong>
            </div>

            <p style="margin: 6px 0; font-size: 13px; color: #475569;"><strong>Updated by:</strong> ${after.lastActorName || 'Team Member'}</p>
            <p style="margin: 6px 0; font-size: 13px; color: #475569;"><strong>Author:</strong> ${after.authorName || 'User'} (${after.authorEmail})</p>
            ${after.companyName ? `<p style="margin: 6px 0; font-size: 13px; color: #475569;"><strong>Company / App:</strong> <span style="font-weight: bold; color: #0f172a;">${after.companyName}</span></p>` : ''}

            <div style="text-align: center; margin-top: 24px;">
              <a href="https://ticketator.web.app" style="background: #0284c7; color: #ffffff; padding: 10px 22px; border-radius: 6px; text-decoration: none; font-weight: bold; font-size: 14px; display: inline-block;">
                View Ticket in Ticketator
              </a>
            </div>

            <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
            <p style="font-size: 12px; color: #64748b; margin: 0;">Ticketator Automated Notification System</p>
          </div>
        `,
        { cc: projectCc }
      );
    }
  });

// Trigger 4: Comment Created (Notifies user if dev commented, or dev team if user commented; excluding author)
export const ticketator_onCommentCreated = functions
  .firestore
  .database('ticketator')
  .document('tickets/{ticketId}/comments/{commentId}')
  .onCreate(async (snap, context) => {
    const comment = snap.data();
    const ticketId = context.params.ticketId;

    const ticketDoc = await db.collection('tickets').doc(ticketId).get();
    if (!ticketDoc.exists) return;
    const ticket = ticketDoc.data()!;

    console.log(`💬 [onCommentCreated] Triggered for ticket #${ticketId}, commentId: ${context.params.commentId}, author: ${comment.authorName} (${comment.authorEmail}), role: ${comment.authorRole}`);

    const isDevAuthor = comment.authorRole === 'dev';
    const devEmails = await getDevEmails();
    const commentActorEmail = (comment.authorEmail || '').toLowerCase().trim();

    // Recipients should include both the dev team and the ticket author, excluding only the person who wrote the comment
    const rawRecipients: string[] = [...devEmails];
    if (ticket.authorEmail) {
      rawRecipients.push(ticket.authorEmail);
    }

    const recipients = Array.from(
      new Set(rawRecipients.filter(e => Boolean(e) && e.toLowerCase().trim() !== commentActorEmail))
    );

    console.log(`📨 [onCommentCreated] Resolved recipients for ticket #${ticketId}:`, recipients);

    if (recipients.length === 0) {
      console.log(`ℹ️ [onCommentCreated] No external recipients to notify for comment by ${commentActorEmail}`);
      return;
    }

    const hasStatusChange = Boolean(comment.statusChange);
    
    // Si el comentario acompaña el cambio a 'pendiente_despliegue', no enviar email
    if (comment.statusChange?.to === 'pendiente_despliegue') {
      console.log(`ℹ️ [onCommentCreated] Comment status changed to 'pendiente_despliegue', skipping email notification for everyone.`);
      return;
    }

    // Si el comentario proviene de un despliegue agrupado (batch deploy), se omite el correo individual
    // ya que el lote envía un único correo consolidado a través de ticketator_onDeployBatchCreated
    if (comment.suppressEmail || comment.batchDeployId || ticket.batchDeployId || ticket.suppressIndividualEmail) {
      console.log(`ℹ️ [onCommentCreated] Comment is part of a batch deployment (#${comment.batchDeployId || ticket.batchDeployId}), skipping individual comment email.`);
      return;
    }

    const isUrgentTicket = ticket.isUserUrgent || ticket.priority === 'urgent';
    const alertEmojiPrefix = isUrgentTicket ? '🚨 ' : '';
    const emailPrefix = ticket.companyName ? `[Ticketator | ${ticket.companyName}]` : '[Ticketator]';
    const subject = hasStatusChange
      ? `${alertEmojiPrefix}${emailPrefix} [${formatStatusName(comment.statusChange.to)}] #${ticketId}: ${ticket.title || ''}`
      : `${alertEmojiPrefix}${emailPrefix} New comment on #${ticketId}: ${ticket.title || ''}`;

    const projectCc = await getProjectCcEmails(ticket.companyName);

    await sendEmailNotification(
      recipients,
      subject,
      `
        <div style="font-family: Arial, sans-serif; max-width: 600px; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #ffffff; color: #1e293b;">
          <div style="border-bottom: 2px solid ${hasStatusChange ? '#7c3aed' : '#6366f1'}; padding-bottom: 12px; margin-bottom: 16px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
              <h2 style="color: ${hasStatusChange ? '#7c3aed' : '#4f46e5'}; margin: 0; font-size: 20px;">
                ${hasStatusChange ? 'Ticket Status Update & Response' : 'New Comment on Ticket'} #${ticketId}
              </h2>
            </div>
            ${ticket.companyName ? `
              <div style="margin-top: 6px;">
                <span style="display: inline-block; background-color: #0f172a; color: #ffffff; font-size: 13px; font-weight: bold; padding: 3px 10px; border-radius: 6px; letter-spacing: 0.02em;">
                  ${ticket.companyName}
                </span>
              </div>
            ` : ''}
          </div>

          <p style="font-size: 14px; margin: 6px 0;"><strong>Ticket:</strong> ${ticket.title}</p>
          <p style="font-size: 14px; margin: 6px 0;"><strong>Author:</strong> ${comment.authorName} <span style="font-size: 12px; color: #6366f1; background: #eef2ff; padding: 2px 6px; border-radius: 4px; font-weight: bold;">${isDevAuthor ? 'DEV TEAM' : 'USER'}</span></p>
          ${ticket.companyName ? `<p style="font-size: 14px; margin: 6px 0;"><strong>Company / App:</strong> <span style="font-weight: bold; color: #0f172a;">${ticket.companyName}</span></p>` : ''}

          ${hasStatusChange ? `
            <div style="background: #f5f3ff; padding: 12px 16px; border-radius: 8px; border: 1px solid #ddd6fe; margin: 14px 0; text-align: center;">
              <span style="font-size: 14px; color: #64748b; text-decoration: line-through; margin-right: 10px;">${formatStatusName(comment.statusChange.from)}</span>
              <span style="font-size: 16px; margin-right: 10px; color: #94a3b8;">-></span>
              <strong style="font-size: 15px; color: #7c3aed; background: #ffffff; padding: 4px 10px; border-radius: 6px; border: 1px solid #c4b5fd;">${formatStatusName(comment.statusChange.to)}</strong>
            </div>
          ` : ''}

          <div style="background: #f8fafc; padding: 14px; border-left: 4px solid ${hasStatusChange ? '#7c3aed' : '#6366f1'}; border-radius: 4px; margin: 16px 0; line-height: 1.5; color: #1e293b;">
            ${comment.content}
          </div>

          ${comment.attachments && comment.attachments.length > 0 ? `
            <div style="margin-top: 12px; font-size: 13px; color: #475569;">
              <strong>Attached Files (${comment.attachments.length}):</strong>
              <ul style="margin: 6px 0; padding-left: 20px;">
                ${comment.attachments.map((a: any) => `<li><a href="${a.url}" target="_blank" style="color: #0284c7; text-decoration: underline;">${a.name}</a></li>`).join('')}
              </ul>
            </div>
          ` : ''}

          <div style="text-align: center; margin-top: 20px;">
            <a href="https://ticketator.web.app" style="background: #0284c7; color: #ffffff; padding: 10px 22px; border-radius: 6px; text-decoration: none; font-weight: bold; font-size: 14px; display: inline-block;">
              Reply in Ticketator
            </a>
          </div>

          <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
          <p style="font-size: 12px; color: #64748b; margin: 0;">Ticketator Automated Notification System</p>
        </div>
      `,
      { cc: projectCc }
    );
  });

// Trigger 5: User Access Request Created (Notification to dev/admin team)
export const ticketator_onUserCreated = functions
  .firestore
  .database('ticketator')
  .document('users/{userId}')
  .onCreate(async (snap, context) => {
    const user = snap.data();
    const userId = context.params.userId;

    if (user.status === 'pending') {
      console.log(`👤 [Ticketator] New user registration request from: ${user.email}`);
      const devEmails = await getDevEmails();

      await sendEmailNotification(
        devEmails,
        `[Ticketator] 👤 New access request: ${user.name} (${user.email})`,
        `
          <div style="font-family: Arial, sans-serif; max-width: 600px; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #ffffff; color: #1e293b;">
            <div style="border-bottom: 2px solid #0284c7; padding-bottom: 12px; margin-bottom: 16px;">
              <h2 style="color: #0284c7; margin: 0; font-size: 20px;">👤 New Access Request</h2>
            </div>
            <p style="font-size: 14px;">A new user has signed in and requires administrator authorization to access Ticketator:</p>
            
            <div style="background: #f8fafc; padding: 14px; border-left: 4px solid #0284c7; border-radius: 4px; margin: 16px 0;">
              <p style="margin: 4px 0;"><strong>Name:</strong> ${user.name}</p>
              <p style="margin: 4px 0;"><strong>Email:</strong> ${user.email}</p>
              <p style="margin: 4px 0;"><strong>User ID:</strong> ${userId}</p>
              <p style="margin: 4px 0;"><strong>Date:</strong> ${new Date().toUTCString()}</p>
            </div>

            <p style="color: #64748b; font-size: 13px;">
              To approve access, assign an organization, and grant permissions, please go to <strong>"User Management"</strong> in the Ticketator control panel.
            </p>

            <div style="text-align: center; margin-top: 20px;">
              <a href="https://ticketator.web.app" style="background: #0284c7; color: #ffffff; padding: 10px 22px; border-radius: 6px; text-decoration: none; font-weight: bold; font-size: 14px; display: inline-block;">
                Manage Users in Ticketator
              </a>
            </div>

            <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
            <p style="font-size: 12px; color: #64748b; margin: 0;">Ticketator Automated Notification System</p>
          </div>
        `
      );
    }
  });

// Trigger 6: Welcome Email when User is Approved by Admin
export const ticketator_onUserUpdated = functions
  .firestore
  .database('ticketator')
  .document('users/{userId}')
  .onUpdate(async (change, context) => {
    const before = change.before.data();
    const after = change.after.data();

    // From 'pending' or 'rejected' to 'approved'
    if (before.status !== 'approved' && after.status === 'approved') {
      console.log(`✅ [Ticketator] User ${after.email} approved. Sending welcome email...`);

      await sendEmailNotification(
        after.email,
        `[Ticketator] 🎉 Your account has been approved!`,
        `
          <div style="font-family: Arial, sans-serif; max-width: 600px; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #ffffff; color: #1e293b;">
            <div style="text-align: center; margin-bottom: 20px;">
              <h1 style="color: #0284c7; margin: 0; font-size: 24px;">🎉 Welcome to Ticketator!</h1>
            </div>
            
            <p style="font-size: 16px; line-height: 1.5;">Hello <strong>${after.name}</strong>,</p>
            
            <p style="font-size: 15px; line-height: 1.6; color: #334155;">
              Your access request has been approved by the administrator. You can now access and use the platform to report issues, record screen clips, and track your tickets in real time.
            </p>
            
            ${after.companyName ? `
            <div style="background-color: #f0f9ff; border: 1px solid #bae6fd; border-radius: 8px; padding: 12px 16px; margin: 20px 0;">
              <p style="margin: 0; font-size: 14px; color: #0369a1;">
                <strong>Assigned Organization:</strong> ${after.companyName}
              </p>
            </div>` : ''}
            
            <div style="text-align: center; margin: 30px 0;">
              <a href="https://ticketator.web.app" style="background-color: #0284c7; color: #ffffff; padding: 12px 28px; border-radius: 8px; text-decoration: none; font-weight: bold; font-size: 15px; display: inline-block;">
                🚀 Go to Ticketator
              </a>
            </div>

            <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 24px 0;" />
            
            <p style="font-size: 13px; color: #64748b; line-height: 1.4; margin: 0;">
              Thank you for collaborating with us!<br/>
              <em>Ticketator Support Team</em>
            </p>
          </div>
        `
      );
    }
  });

// Trigger 7: Emailer Report Sent (Dispatches via Resend with dynamic reply_to and optional BCC copy)
export const ticketator_onEmailerReportCreated = functions
  .firestore
  .database('ticketator')
  .document('emailer_reports/{reportId}')
  .onCreate(async (snap, context) => {
    const report = snap.data();
    const reportId = context.params.reportId;

    if (!report.recipientEmails || report.recipientEmails.length === 0) {
      console.warn(`⚠️ [Emailer] Report #${reportId} has no recipients. Skipping Resend dispatch.`);
      return;
    }

    const senderEmail = report.sentBy || 'brain@npr.cl';
    const senderName = report.senderName || 'Equipo NPR';
    const sendCopy = report.sendCopy !== false; // por defecto true si no se especifica

    const bccList: string[] = [];
    if (sendCopy && senderEmail) {
      bccList.push(senderEmail);
    }

    console.log(`📤 [Emailer] Dispatching weekly report #${reportId} for ${report.companyName} via Resend...`);

    const result = await sendEmailNotification(
      report.recipientEmails,
      report.sections?.subject || `[Reporte NPR] ${report.companyName}`,
      report.htmlContent,
      {
        from: `${senderName} (NPR) <notificaciones@npr.cl>`,
        replyTo: senderEmail,
        bcc: bccList.length > 0 ? bccList : undefined
      }
    );

    // Update status on report doc
    if (result) {
      await snap.ref.update({
        resendDispatched: true,
        resendMessageId: result.data?.id || null,
        dispatchedAt: new Date().toISOString()
      });
    }
  });

// Trigger 8: Enviar recordatorios diarios a clientes con tickets esperando feedback/validación (> 24h)
// Endpoint HTTPS invocado cuando un Dev entra a la app (máximo 1 vez al día por cliente)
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

    // Buscar tickets no archivados en 'requiere_info' o 'validar_usuario'
    const ticketsSnap = await db.collection('tickets')
      .where('archived', '!=', true)
      .get();

    const pendingByClient: Record<string, { authorName: string; tickets: any[] }> = {};

    ticketsSnap.forEach(docSnap => {
      const t = docSnap.data();
      const status = t.status;
      if (status !== 'requiere_info' && status !== 'validar_usuario') return;

      const authorEmail = (t.authorEmail || '').trim().toLowerCase();
      if (!authorEmail) return;

      // Calcular cuánto tiempo lleva esperando en este estado
      const enteredAt = t.clientEnteredAt ? new Date(t.clientEnteredAt).getTime() : new Date(t.updatedAt || t.createdAt).getTime();
      const waitingMs = now - enteredAt;

      // Condición 1: Lleva más de 1 día (24h) esperando respuesta del cliente
      if (waitingMs < ONE_DAY_MS) return;

      // Condición 2: No haber enviado recordatorio a este ticket en las últimas 24 horas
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
        waitingMs,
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

      // Construir tabla de tickets estilizada y atractiva
      const ticketRowsHtml = items.map(item => {
        const isValidation = item.status === 'validar_usuario';
        const badgeColor = isValidation ? '#15803d' : '#b45309';
        const badgeBg = isValidation ? '#f0fdf4' : '#fef3c7';
        const badgeBorder = isValidation ? '#bbf7d0' : '#fde68a';
        const badgeLabel = isValidation ? 'Validar Solución' : 'Respuesta Requerida';

        const waitFormatted = item.waitingDays > 0 
          ? `${item.waitingDays}d ${item.waitingHours}h` 
          : `${item.waitingHours}h`;

        return `
          <tr style="border-bottom: 1px solid #e2e8f0;">
            <td style="padding: 12px 14px; vertical-align: top;">
              <span style="font-weight: 800; color: #0284c7; font-size: 13px;">#${item.id}</span>
              ${item.companyName ? `<span style="font-size: 11px; color: #64748b; background: #f1f5f9; padding: 2px 6px; border-radius: 4px; margin-left: 6px;">${item.companyName}</span>` : ''}
              <div style="font-weight: 700; color: #1e293b; font-size: 14px; margin-top: 4px;">
                ${item.title}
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

      const htmlContent = `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 620px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05);">
          <!-- Header Banner -->
          <div style="background: linear-gradient(135deg, #0284c7 0%, #0369a1 100%); padding: 24px 28px; color: #ffffff;">
            <div style="font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; opacity: 0.85; margin-bottom: 4px;">
              Ticketator • Resumen de Casos Pendientes
            </div>
            <h2 style="margin: 0; font-size: 20px; font-weight: 800;">
              Hola ${clientData.authorName.split(' ')[0]}, tienes ${count} caso${count > 1 ? 's' : ''} esperando tu revisión
            </h2>
          </div>

          <!-- Body -->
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

          <!-- Footer -->
          <div style="background: #f8fafc; padding: 16px 28px; border-top: 1px solid #e2e8f0; font-size: 12px; color: #94a3b8; text-align: center;">
            Ticketator Support & Development Team • Notificaciones Automáticas
          </div>
        </div>
      `;

      await sendEmailNotification(
        email,
        `🔔 [Ticketator] Tienes ${count} caso${count > 1 ? 's' : ''} esperando tu feedback`,
        htmlContent,
        { from: 'Ticketator <notificaciones@npr.cl>' }
      );

      // Actualizar timestamp en cada ticket notificado
      const nowIso = new Date().toISOString();
      for (const item of items) {
        await item.docRef.update({
          lastClientReminderSentAt: nowIso
        });
      }

      emailsSent++;
    }

    res.status(200).json({ success: true, emailsSent, clientsNotified: clientEmails });
  } catch (error: any) {
    console.error('Error en ticketator_sendClientRemindersHttp:', error);
    res.status(500).json({ error: error.message });
  }
});

// Trigger 9: Deploy Batch Created (Envía un único correo consolidado a los usuarios con todos los tickets desplegados)
export const ticketator_onDeployBatchCreated = functions
  .firestore
  .database('ticketator')
  .document('deploy_batches/{batchId}')
  .onCreate(async (snap, context) => {
    const batch = snap.data();
    const batchId = context.params.batchId;

    if (!batch || !Array.isArray(batch.tickets) || batch.tickets.length === 0) {
      console.warn(`⚠️ [DeployBatch] Batch #${batchId} has no tickets to process.`);
      return;
    }

    console.log(`🚀 [DeployBatch] Processing batch #${batchId} with ${batch.tickets.length} tickets. Grouping by author...`);

    // Agrupar tickets por email del autor para enviar UN correo consolidado por persona
    const byAuthor: Record<string, {
      authorName: string;
      authorEmail: string;
      companyName?: string;
      tickets: Array<{
        id: string;
        title: string;
        category?: string;
        priority?: string;
      }>;
    }> = {};

    for (const t of batch.tickets) {
      const email = (t.authorEmail || '').toLowerCase().trim();
      if (!email) continue;
      const comp = (t.companyName || '').trim();
      const groupKey = `${email}___${comp}`;

      if (!byAuthor[groupKey]) {
        byAuthor[groupKey] = {
          authorName: t.authorName || 'Usuario',
          authorEmail: email,
          companyName: t.companyName,
          tickets: []
        };
      }
      byAuthor[groupKey].tickets.push(t);
    }

    const devEmails = await getDevEmails();
    const releaseNotes = batch.releaseNotes ? batch.releaseNotes.trim() : '';
    const deployVersion = batch.deployVersion ? String(batch.deployVersion).trim() : '';
    const deployerName = batch.actorName || 'Equipo de Desarrollo';

    for (const [, group] of Object.entries(byAuthor)) {
      try {
        const count = group.tickets.length;
        const projectCc = await getProjectCcEmails(group.companyName);
        const emailPrefix = group.companyName ? `[Ticketator | ${group.companyName}]` : '[Ticketator]';
        
        // Destinatarios: el autor + devs
        const recipients = Array.from(new Set([group.authorEmail, ...devEmails]));

        const ticketRowsHtml = group.tickets.map((t, idx) => `
          <tr style="border-bottom: 1px solid #e2e8f0; background-color: ${idx % 2 === 0 ? '#ffffff' : '#f8fafc'};">
            <td style="padding: 10px 14px; font-weight: bold; color: #7c3aed; font-size: 13px;">
              #${t.id.slice(-6).toUpperCase()}
            </td>
            <td style="padding: 10px 14px; color: #1e293b; font-size: 13px; font-weight: 600;">
              <a href="https://ticketator.web.app" style="color: #0284c7; text-decoration: none;">
                ${t.title}
              </a>
            </td>
            <td style="padding: 10px 14px; font-size: 12px; color: #64748b;">
              <span style="background-color: #f1f5f9; padding: 2px 8px; border-radius: 4px; border: 1px solid #e2e8f0;">
                ${formatCategoryName(t.category)}
              </span>
            </td>
          </tr>
        `).join('');

        const html = `
          <div style="font-family: Arial, sans-serif; max-width: 620px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; background-color: #ffffff; color: #1e293b;">
            <!-- Header -->
            <div style="background: linear-gradient(135deg, #0284c7 0%, #0369a1 100%); padding: 24px; color: #ffffff;">
              <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 6px;">
                <h1 style="margin: 0; font-size: 21px; font-weight: bold; letter-spacing: -0.02em;">🚀 Nueva Solución Desplegada</h1>
              </div>
              <p style="margin: 0; font-size: 14px; opacity: 0.9;">
                Tus requerimientos han sido desplegados y están listos para tu validación
              </p>
              ${group.companyName ? `
                <div style="margin-top: 10px;">
                  <span style="background: rgba(255, 255, 255, 0.2); padding: 3px 10px; border-radius: 6px; font-size: 12px; font-weight: bold;">
                    ${group.companyName}
                  </span>
                </div>
              ` : ''}
            </div>

            <!-- Content -->
            <div style="padding: 24px;">
              <p style="font-size: 15px; margin: 0 0 14px 0;">
                Hola <strong>${group.authorName}</strong>,
              </p>
              <p style="font-size: 14px; color: #475569; line-height: 1.5; margin: 0 0 16px 0;">
                ${deployerName} ha liberado una nueva actualización. Los siguientes <strong>${count} caso${count > 1 ? 's' : ''}</strong> pasaron a estado <strong style="color: #7c3aed;">"Validar Usuario"</strong> para que puedas confirmar que todo funciona correctamente:
              </p>

              ${deployVersion ? `
                <div style="background-color: #f5f3ff; border: 1px solid #ddd6fe; border-radius: 8px; padding: 12px 14px; margin-bottom: 16px;">
                  <span style="display: block; margin: 0 0 6px 0; color: #6d28d9; font-size: 12px; font-weight: bold; text-transform: uppercase; letter-spacing: 0.05em;">
                    🏷️ Versión(es) Desplegada(s):
                  </span>
                  <div style="font-family: monospace; font-size: 13px; font-weight: bold; color: #5b21b6; background-color: #ede9fe; padding: 6px 10px; border-radius: 6px; display: inline-block;">
                    ${deployVersion.split(/\r?\n/).map(l => l.trim()).filter(Boolean).join(' • ')}
                  </div>
                </div>
              ` : ''}

              ${releaseNotes ? `
                <div style="background-color: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 8px; padding: 14px; margin-bottom: 20px;">
                  <h4 style="margin: 0 0 6px 0; color: #166534; font-size: 13px; text-transform: uppercase; letter-spacing: 0.05em;">
                    📝 Notas del Despliegue:
                  </h4>
                  <p style="margin: 0; font-size: 13px; color: #15803d; line-height: 1.4; white-space: pre-wrap;">
                    ${releaseNotes}
                  </p>
                </div>
              ` : ''}

              <!-- Tickets Table -->
              <table style="width: 100%; border-collapse: collapse; margin-bottom: 22px; border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden;">
                <thead>
                  <tr style="background-color: #f1f5f9; text-align: left; border-bottom: 2px solid #cbd5e1;">
                    <th style="padding: 10px 14px; font-size: 12px; color: #475569; text-transform: uppercase;">ID</th>
                    <th style="padding: 10px 14px; font-size: 12px; color: #475569; text-transform: uppercase;">Ticket</th>
                    <th style="padding: 10px 14px; font-size: 12px; color: #475569; text-transform: uppercase;">Tipo</th>
                  </tr>
                </thead>
                <tbody>
                  ${ticketRowsHtml}
                </tbody>
              </table>

              <!-- Call to Action -->
              <div style="text-align: center; margin: 26px 0 16px 0;">
                <a href="https://ticketator.web.app" style="background-color: #0284c7; color: #ffffff; padding: 12px 28px; border-radius: 8px; text-decoration: none; font-weight: bold; font-size: 14px; display: inline-block; box-shadow: 0 2px 4px rgba(2, 132, 199, 0.25);">
                  Ingresar a Ticketator y Validar
                </a>
              </div>
            </div>

            <!-- Footer -->
            <div style="background: #f8fafc; padding: 14px 24px; border-top: 1px solid #e2e8f0; font-size: 12px; color: #94a3b8; text-align: center;">
              Ticketator Deployment Automation • Sistema de Notificación Unificada
            </div>
          </div>
        `;

        const subject = `${emailPrefix} 🚀 Solución Desplegada: ${count} ticket${count > 1 ? 's listos' : ' listo'} para validación`;

        await sendEmailNotification(
          recipients,
          subject,
          html,
          {
            cc: projectCc,
            from: 'Ticketator <notificaciones@npr.cl>'
          }
        );

        console.log(`✅ [DeployBatch] Unified email sent to ${group.authorEmail} (${group.companyName}) for ${count} tickets.`);
      } catch (err) {
        console.error(`❌ [DeployBatch] Error sending unified email to ${group.authorEmail} (${group.companyName}):`, err);
      }
    }
  });

