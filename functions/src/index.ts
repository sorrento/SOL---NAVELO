import * as functions from 'firebase-functions';
import * as admin from 'firebase-admin';
import { getFirestore } from 'firebase-admin/firestore';
import { sendEmailNotification } from './resend_service';
import { processTicketWithGemini } from './gemini_service';

const app = admin.initializeApp();
// Database connection to 'ticketator' Firestore database
const db = getFirestore(app, 'ticketator');

// Common helper to process a ticket with Gemini and send email notifications
async function processTicketAndEnrich(ticketId: string, rawTicket: any) {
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
      try {
        const cleanId = finalCompanyName.toLowerCase().replace(/[^a-z0-9]/g, '_');
        await db.collection('companies').doc(cleanId).set({
          id: cleanId,
          name: finalCompanyName,
          createdAt: new Date().toISOString()
        }, { merge: true });
      } catch (_) {}
    }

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

  // Send email via Resend
  await sendEmailNotification(
    ['dev.team@empresa.com', rawTicket.authorEmail],
    `[Ticketator] 📥 New Ticket #${ticketId}: ${finalTitle}`,
    `
      <div style="font-family: Arial, sans-serif; max-width: 600px; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
        <h2 style="color: #0284c7; margin-top: 0;">🎬 New Ticket Processed by AI</h2>
        <p><strong>ID:</strong> #${ticketId}</p>
        <p><strong>Title:</strong> ${finalTitle}</p>
        <p><strong>Author:</strong> ${rawTicket.authorName} (${rawTicket.authorEmail})</p>
        <p><strong>Priority:</strong> <span style="font-weight: bold; color: ${finalPriority === 'urgent' ? '#dc2626' : '#2563eb'}">${finalPriority.toUpperCase()}</span></p>
        <p><strong>Category:</strong> ${finalCategory.toUpperCase()}</p>
        
        <h4 style="margin-bottom: 5px;">AI-Generated Description:</h4>
        <div style="background: #f8fafc; padding: 12px; border-left: 4px solid #0284c7; margin: 10px 0;">
          ${finalDescription}
        </div>

        ${finalTranscription ? `<p><strong>Voice Transcription:</strong> <em>"${finalTranscription}"</em></p>` : ''}
        ${rawTicket.videoUrl ? `<p><a href="${rawTicket.videoUrl}" style="background: #0284c7; color: white; padding: 8px 16px; border-radius: 4px; text-decoration: none; display: inline-block;">▶️ View Video Clip</a></p>` : ''}
        ${rawTicket.imageUrl ? `<p><a href="${rawTicket.imageUrl}" style="background: #4f46e5; color: white; padding: 8px 16px; border-radius: 4px; text-decoration: none; display: inline-block;">🖼️ View Screenshot</a></p>` : ''}
      </div>
    `
  );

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

// Trigger 3: Ticket Status Updated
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
      await sendEmailNotification(
        after.authorEmail,
        `[Ticketator] 🔄 Ticket #${ticketId} status updated to [${after.status.toUpperCase()}]`,
        `
          <div style="font-family: Arial, sans-serif; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
            <h3 style="color: #7c3aed; margin-top: 0;">Ticket #${ticketId} Status Update</h3>
            <p>The ticket <strong>${after.title}</strong> has changed status:</p>
            <p style="font-size: 1.1rem;">
              <span style="color: #64748b; text-decoration: line-through;">${before.status}</span> ➡️ <strong style="color: #7c3aed;">${after.status.toUpperCase()}</strong>
            </p>
          </div>
        `
      );
    }
  });

// Trigger 4: Comment Created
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
      `[Ticketator] 💬 New comment on #${ticketId}`,
      `
        <div style="font-family: Arial, sans-serif; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
          <h3 style="margin-top: 0;">New comment from ${comment.authorName} (${comment.authorRole.toUpperCase()}):</h3>
          <div style="background: #f8fafc; padding: 12px; border-left: 3px solid #6366f1;">
            ${comment.content}
          </div>
        </div>
      `
    );
  });

// Trigger 5: User Access Request Created (Notification to brain@npr.cl)
export const ticketator_onUserCreated = functions
  .firestore
  .database('ticketator')
  .document('users/{userId}')
  .onCreate(async (snap, context) => {
    const user = snap.data();
    const userId = context.params.userId;

    if (user.status === 'pending') {
      console.log(`👤 [Ticketator] New user registration request from: ${user.email}`);

      await sendEmailNotification(
        'brain@npr.cl',
        `[Ticketator] 👤 New access request: ${user.name} (${user.email})`,
        `
          <div style="font-family: Arial, sans-serif; max-width: 600px; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
            <h2 style="color: #0284c7; margin-top: 0;">👤 Access Request to Ticketator</h2>
            <p>A new user has signed in and requires your authorization to access the platform:</p>
            
            <div style="background: #f8fafc; padding: 14px; border-left: 4px solid #0284c7; margin: 15px 0;">
              <p style="margin: 4px 0;"><strong>Name:</strong> ${user.name}</p>
              <p style="margin: 4px 0;"><strong>Email:</strong> ${user.email}</p>
              <p style="margin: 4px 0;"><strong>User ID:</strong> ${userId}</p>
              <p style="margin: 4px 0;"><strong>Registration Date:</strong> ${new Date().toUTCString()}</p>
            </div>

            <p style="color: #64748b; font-size: 0.9rem;">
              To approve access, assign a company, and grant permissions, please go to <strong>"User Management"</strong> in the Ticketator control panel.
            </p>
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
