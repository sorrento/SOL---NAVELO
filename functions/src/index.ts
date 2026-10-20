import * as functions from 'firebase-functions';
import * as admin from 'firebase-admin';
import { getFirestore } from 'firebase-admin/firestore';
import { sendEmailNotification } from './resend_service';
import { processTicketWithGemini } from './gemini_service';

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

  // Get dev recipients and author
  const devEmails = await getDevEmails();
  const recipients = Array.from(new Set([...devEmails, rawTicket.authorEmail].filter(Boolean)));

  // Get project partner CC recipients
  const projectCc = await getProjectCcEmails(finalCompanyName);

  // Send email via Resend
  await sendEmailNotification(
    recipients,
    `[Ticketator] 📥 New Ticket #${ticketId}: ${finalTitle}`,
    `
      <div style="font-family: Arial, sans-serif; max-width: 600px; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #ffffff; color: #1e293b;">
        <div style="border-bottom: 2px solid #0284c7; padding-bottom: 12px; margin-bottom: 16px;">
          <h2 style="color: #0284c7; margin: 0; font-size: 20px;">🎬 New Ticket Processed by AI</h2>
        </div>
        <p style="margin: 6px 0;"><strong>ID:</strong> #${ticketId}</p>
        <p style="margin: 6px 0;"><strong>Title:</strong> ${finalTitle}</p>
        <p style="margin: 6px 0;"><strong>Reported By:</strong> ${rawTicket.authorName || 'User'} (${rawTicket.authorEmail})</p>
        ${finalCompanyName ? `<p style="margin: 6px 0;"><strong>Organization / App:</strong> ${finalCompanyName}</p>` : ''}
        <p style="margin: 6px 0;"><strong>Priority:</strong> <span style="font-weight: bold; color: ${finalPriority === 'urgent' ? '#dc2626' : finalPriority === 'high' ? '#ea580c' : '#2563eb'}">${formatPriorityName(finalPriority)}</span></p>
        <p style="margin: 6px 0;"><strong>Category:</strong> ${formatCategoryName(finalCategory)}</p>
        
        <h4 style="margin: 16px 0 6px 0; color: #334155;">AI-Generated Summary & Description:</h4>
        <div style="background: #f8fafc; padding: 14px; border-left: 4px solid #0284c7; border-radius: 4px; margin: 8px 0; line-height: 1.5; color: #1e293b;">
          ${finalDescription}
        </div>

        ${finalTranscription ? `
          <div style="background: #f0f9ff; padding: 10px 14px; border-left: 4px solid #38bdf8; border-radius: 4px; margin: 12px 0;">
            <p style="margin: 0; font-size: 13px; color: #0369a1;"><strong>Voice Dictation:</strong> <em>"${finalTranscription}"</em></p>
          </div>
        ` : ''}

        <div style="margin-top: 18px;">
          ${rawTicket.videoUrl ? `<a href="${rawTicket.videoUrl}" style="background: #0284c7; color: white; padding: 8px 16px; border-radius: 6px; text-decoration: none; font-size: 13px; font-weight: bold; display: inline-block; margin-right: 8px; margin-bottom: 8px;">▶️ View Screen Clip</a>` : ''}
          ${rawTicket.imageUrl ? `<a href="${rawTicket.imageUrl}" style="background: #4f46e5; color: white; padding: 8px 16px; border-radius: 6px; text-decoration: none; font-size: 13px; font-weight: bold; display: inline-block; margin-bottom: 8px;">🖼️ View Screenshot</a>` : ''}
        </div>

        <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
        <p style="font-size: 12px; color: #64748b; margin: 0;">Ticketator Automated Notification System</p>
      </div>
    `,
    { cc: projectCc }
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
      
      // Si el cambio de estado viene acompañado de un comentario, el trigger de comentarios enviará el email unificado
      if (after.statusChangeCommentId) {
        console.log(`ℹ️ [Ticketator] Status change bundled with comment #${after.statusChangeCommentId}, skipping standalone status email.`);
        return;
      }

      const devEmails = await getDevEmails();
      const actorEmail = (after.lastUpdatedByEmail || after.statusChangedByEmail || '').toLowerCase().trim();
      const recipients = Array.from(
        new Set([...devEmails, after.authorEmail].filter(e => Boolean(e) && e.toLowerCase().trim() !== actorEmail))
      );

      if (recipients.length === 0) return;

      const projectCc = await getProjectCcEmails(after.companyName);

      await sendEmailNotification(
        recipients,
        `[Ticketator] 🔄 Ticket #${ticketId} Status: ${formatStatusName(before.status)} ➔ ${formatStatusName(after.status)}`,
        `
          <div style="font-family: Arial, sans-serif; max-width: 600px; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #ffffff; color: #1e293b;">
            <div style="border-bottom: 2px solid #7c3aed; padding-bottom: 12px; margin-bottom: 16px;">
              <h2 style="color: #7c3aed; margin: 0; font-size: 20px;">🔄 Ticket #${ticketId} Status Update</h2>
            </div>
            <p style="font-size: 15px; margin-bottom: 12px;">The status for ticket <strong>"${after.title}"</strong> has been updated:</p>
            
            <div style="background: #f8fafc; padding: 16px; border-radius: 8px; border: 1px solid #e2e8f0; margin: 16px 0; text-align: center;">
              <span style="font-size: 15px; color: #64748b; text-decoration: line-through; margin-right: 12px;">${formatStatusName(before.status)}</span>
              <span style="font-size: 18px; margin-right: 12px;">➡️</span>
              <strong style="font-size: 16px; color: #7c3aed; background: #f5f3ff; padding: 6px 14px; border-radius: 6px; border: 1px solid #ddd6fe;">${formatStatusName(after.status)}</strong>
            </div>

            <p style="margin: 6px 0; font-size: 13px; color: #475569;"><strong>Updated by:</strong> ${after.lastActorName || 'Team Member'}</p>
            <p style="margin: 6px 0; font-size: 13px; color: #475569;"><strong>Author:</strong> ${after.authorName || 'User'} (${after.authorEmail})</p>
            ${after.companyName ? `<p style="margin: 6px 0; font-size: 13px; color: #475569;"><strong>Organization / App:</strong> ${after.companyName}</p>` : ''}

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

    const isDevAuthor = comment.authorRole === 'dev';
    let rawRecipients: string[] = [];

    if (isDevAuthor) {
      // Dev commented -> notify ticket author
      if (ticket.authorEmail) rawRecipients.push(ticket.authorEmail);
    } else {
      // User commented -> notify dev team
      const devEmails = await getDevEmails();
      rawRecipients.push(...devEmails);
    }

    const commentActorEmail = (comment.authorEmail || '').toLowerCase().trim();
    const recipients = Array.from(
      new Set(rawRecipients.filter(e => Boolean(e) && e.toLowerCase().trim() !== commentActorEmail))
    );

    if (recipients.length === 0) return;

    const hasStatusChange = Boolean(comment.statusChange);
    const subject = hasStatusChange
      ? `[Ticketator] 🔄 [${formatStatusName(comment.statusChange.to)}] #${ticketId}: ${ticket.title || ''}`
      : `[Ticketator] 💬 New comment on #${ticketId}: ${ticket.title || ''}`;

    const projectCc = await getProjectCcEmails(ticket.companyName);

    await sendEmailNotification(
      recipients,
      subject,
      `
        <div style="font-family: Arial, sans-serif; max-width: 600px; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #ffffff; color: #1e293b;">
          <div style="border-bottom: 2px solid ${hasStatusChange ? '#7c3aed' : '#6366f1'}; padding-bottom: 12px; margin-bottom: 16px;">
            <h2 style="color: ${hasStatusChange ? '#7c3aed' : '#4f46e5'}; margin: 0; font-size: 20px;">
              ${hasStatusChange ? '🔄 Ticket Status Update & Response' : '💬 New Comment on Ticket'} #${ticketId}
            </h2>
          </div>

          <p style="font-size: 14px; margin: 6px 0;"><strong>Ticket:</strong> ${ticket.title}</p>
          <p style="font-size: 14px; margin: 6px 0;"><strong>Author:</strong> ${comment.authorName} <span style="font-size: 12px; color: #6366f1; background: #eef2ff; padding: 2px 6px; border-radius: 4px; font-weight: bold;">${isDevAuthor ? 'DEV TEAM' : 'USER'}</span></p>

          ${hasStatusChange ? `
            <div style="background: #f5f3ff; padding: 12px 16px; border-radius: 8px; border: 1px solid #ddd6fe; margin: 14px 0; text-align: center;">
              <span style="font-size: 14px; color: #64748b; text-decoration: line-through; margin-right: 10px;">${formatStatusName(comment.statusChange.from)}</span>
              <span style="font-size: 16px; margin-right: 10px;">➡️</span>
              <strong style="font-size: 15px; color: #7c3aed; background: #ffffff; padding: 4px 10px; border-radius: 6px; border: 1px solid #c4b5fd;">${formatStatusName(comment.statusChange.to)}</strong>
            </div>
          ` : ''}

          <div style="background: #f8fafc; padding: 14px; border-left: 4px solid ${hasStatusChange ? '#7c3aed' : '#6366f1'}; border-radius: 4px; margin: 16px 0; line-height: 1.5; color: #1e293b;">
            ${comment.content}
          </div>

          ${comment.attachments && comment.attachments.length > 0 ? `
            <div style="margin-top: 12px; font-size: 13px; color: #475569;">
              <strong>📎 Attached Files (${comment.attachments.length}):</strong>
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

