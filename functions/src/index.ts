import * as functions from 'firebase-functions';
import * as admin from 'firebase-admin';
import { getFirestore } from 'firebase-admin/firestore';
import { sendEmailNotification } from './resend_service';
import { processTicketWithGemini } from './gemini_service';

const app = admin.initializeApp();
// Conexión específica a la base de datos 'ticketator' en Firestore
const db = getFirestore(app, 'ticketator');

// Helper común para procesar un ticket con Gemini y notificar
async function processTicketAndEnrich(ticketId: string, rawTicket: any) {
  let finalTitle = rawTicket.title;
  let finalDescription = rawTicket.description;
  let finalCategory = rawTicket.category;
  let finalPriority = rawTicket.priority;
  let finalTranscription = rawTicket.transcription;
  let finalCompanyName = rawTicket.companyName;

  try {
    // Obtener catálogo conocido de empresas/apps de Firestore
    let knownCompanies: string[] = ['ArtBPO', 'Ticketator', 'CRM Comercial', 'Portal Clientes', 'Facturación'];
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
      console.warn('No se pudo cargar empresas de Firestore:', errComp);
    }

    const aiResult = await processTicketWithGemini({
      rawText: rawTicket.rawInputText || rawTicket.description,
      transcription: rawTicket.transcription,
      videoUrl: rawTicket.videoUrl,
      imageUrl: rawTicket.imageUrl,
      audioUrl: rawTicket.audioUrl,
      attachments: rawTicket.attachments,
      knownCompanies
    });

    finalTitle = aiResult.title;
    finalDescription = aiResult.description;
    finalCategory = aiResult.category;
    finalPriority = aiResult.priority;
    finalTranscription = aiResult.transcription;
    if (aiResult.companyName && !finalCompanyName) {
      finalCompanyName = aiResult.companyName;
      // Auto-registrar la empresa en el catálogo de Firestore si es nueva
      try {
        const cleanId = finalCompanyName.toLowerCase().replace(/[^a-z0-9]/g, '_');
        await db.collection('companies').doc(cleanId).set({
          id: cleanId,
          name: finalCompanyName,
          createdAt: new Date().toISOString()
        }, { merge: true });
      } catch (_) {}
    }

    // Actualizar el documento en Firestore (base de datos 'ticketator')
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

    console.log(`✨ [Ticketator] Ticket #${ticketId} enriquecido con IA: "${finalTitle}" [${finalPriority}] (Empresa: ${finalCompanyName || 'N/A'})`);
  } catch (e) {
    console.warn('[Ticketator] Fallo al procesar con IA:', e);
  }

  // Enviar email vía Resend
  await sendEmailNotification(
    ['dev.team@empresa.com', rawTicket.authorEmail],
    `[Ticketator] 📥 Nuevo Ticket #${ticketId}: ${finalTitle}`,
    `
      <div style="font-family: Arial, sans-serif; max-width: 600px; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
        <h2 style="color: #0284c7; margin-top: 0;">🎬 Nuevo Ticket Procesado por IA</h2>
        <p><strong>ID:</strong> #${ticketId}</p>
        <p><strong>Título:</strong> ${finalTitle}</p>
        <p><strong>Autor:</strong> ${rawTicket.authorName} (${rawTicket.authorEmail})</p>
        <p><strong>Prioridad:</strong> <span style="font-weight: bold; color: ${finalPriority === 'urgent' ? '#dc2626' : '#2563eb'}">${finalPriority.toUpperCase()}</span></p>
        <p><strong>Categoría:</strong> ${finalCategory.toUpperCase()}</p>
        
        <h4 style="margin-bottom: 5px;">Descripción generada por IA:</h4>
        <div style="background: #f8fafc; padding: 12px; border-left: 4px solid #0284c7; margin: 10px 0;">
          ${finalDescription}
        </div>

        ${finalTranscription ? `<p><strong>Transcripción de Voz:</strong> <em>"${finalTranscription}"</em></p>` : ''}
        ${rawTicket.videoUrl ? `<p><a href="${rawTicket.videoUrl}" style="background: #0284c7; color: white; padding: 8px 16px; border-radius: 4px; text-decoration: none; display: inline-block;">▶️ Ver Clip de Vídeo</a></p>` : ''}
        ${rawTicket.imageUrl ? `<p><a href="${rawTicket.imageUrl}" style="background: #4f46e5; color: white; padding: 8px 16px; border-radius: 4px; text-decoration: none; display: inline-block;">🖼️ Ver Captura de Pantalla</a></p>` : ''}
      </div>
    `
  );

  return { finalTitle, finalDescription, finalCategory, finalPriority };
}

// 1. Trigger Firestore en la Nube (Producción - Base de datos 'ticketator')
export const ticketator_onTicketCreated = functions
  .firestore
  .database('ticketator')
  .document('tickets/{ticketId}')
  .onCreate(async (snap, context) => {
    const rawTicket = snap.data();
    const ticketId = context.params.ticketId;
    console.log(`🎬 [Trigger] Nuevo ticket detectado: #${ticketId}`);
    await processTicketAndEnrich(ticketId, rawTicket);
  });

// 2. Endpoint HTTPS invocable
export const ticketator_processTicketHttp = functions.https.onRequest(async (req, res) => {
  // Habilitar CORS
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
      res.status(400).json({ error: 'ticketId y ticketData son requeridos' });
      return;
    }

    console.log(`🚀 [HTTP Request] Procesando Ticket #${ticketId} con Gemini`);
    const result = await processTicketAndEnrich(ticketId, ticketData);
    res.status(200).json({ success: true, ...result });
  } catch (error: any) {
    console.error('Error procesando ticket vía HTTP:', error);
    res.status(500).json({ error: error?.message || 'Error interno' });
  }
});

// Trigger 2: Cuando se actualiza el estado de un ticket
export const ticketator_onTicketUpdated = functions
  .firestore
  .database('ticketator')
  .document('tickets/{ticketId}')
  .onUpdate(async (change, context) => {
    const before = change.before.data();
    const after = change.after.data();
    const ticketId = context.params.ticketId;

    if (before.status !== after.status) {
      console.log(`🔄 [Ticketator] Ticket #${ticketId} cambió de estado: ${before.status} -> ${after.status}`);
      await sendEmailNotification(
        after.authorEmail,
        `[Ticketator] 🔄 Ticket #${ticketId} actualizado a [${after.status.toUpperCase()}]`,
        `
          <div style="font-family: Arial, sans-serif; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
            <h3 style="color: #7c3aed; margin-top: 0;">Actualización de Ticket #${ticketId}</h3>
            <p>El ticket <strong>${after.title}</strong> ha cambiado de estado:</p>
            <p style="font-size: 1.1rem;">
              <span style="color: #64748b; text-decoration: line-through;">${before.status}</span> ➡️ <strong style="color: #7c3aed;">${after.status.toUpperCase()}</strong>
            </p>
          </div>
        `
      );
    }
  });

// Trigger 3: Cuando se añade un comentario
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

    const recipient = comment.authorRole === 'dev' ? ticket.authorEmail : 'dev.team@empresa.com';

    await sendEmailNotification(
      recipient,
      `[Ticketator] 💬 Nuevo comentario en #${ticketId}`,
      `
        <div style="font-family: Arial, sans-serif; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
          <h3 style="margin-top: 0;">Nuevo comentario de ${comment.authorName} (${comment.authorRole.toUpperCase()}):</h3>
          <div style="background: #f8fafc; padding: 12px; border-left: 3px solid #6366f1;">
            ${comment.content}
          </div>
        </div>
      `
    );
  });
