import * as functions from 'firebase-functions';
import { db } from '../firebaseAdmin';
import { sendEmailNotification } from '../resend_service';
import {
  formatCategoryName,
  formatStatusName,
  getDevEmails,
  getProjectCcEmails,
  processTicketAndEnrich
} from '../helpers/ticketHelpers';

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

      if (after.status === 'pendiente_despliegue') {
        console.log(`ℹ️ [Ticketator] Status changed to 'pendiente_despliegue', skipping email notification for everyone.`);
        return;
      }

      if (before.status === 'resuelto' && after.status === 'cerrado') {
        console.log(`ℹ️ [Ticketator] Status changed from 'resuelto' to 'cerrado' (auto-close/silent close), skipping email notification.`);
        return;
      }

      const actorId = after.lastActorId || '';
      const actorName = after.lastActorName || '';
      if (actorId === 'system_auto_close' || actorName.includes('Auto-cierre') || after.suppressEmail) {
        console.log(`ℹ️ [Ticketator] Status changed by system/auto-close, skipping email notification.`);
        return;
      }

      if (after.batchDeployId || after.suppressIndividualEmail) {
        console.log(`ℹ️ [Ticketator] Status changed to '${after.status}' via batch deploy #${after.batchDeployId || ''}, skipping individual email.`);
        return;
      }

      if (after.statusChangeCommentId && after.statusChangeCommentId !== before.statusChangeCommentId) {
        console.log(`ℹ️ [Ticketator] Status change accompanied by comment #${after.statusChangeCommentId}. Skipping separate status email to prevent duplicate.`);
        return;
      }

      const devEmails = await getDevEmails();
      const actorEmail = (after.lastUpdatedByEmail || after.statusChangedByEmail || '').toLowerCase().trim();
      const recipients = Array.from(
        new Set([...devEmails, after.authorEmail].filter((e) => Boolean(e) && e.toLowerCase().trim() !== actorEmail))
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

    const rawRecipients: string[] = [...devEmails];
    if (ticket.authorEmail) rawRecipients.push(ticket.authorEmail);

    const recipients = Array.from(
      new Set(rawRecipients.filter((e) => Boolean(e) && e.toLowerCase().trim() !== commentActorEmail))
    );

    console.log(`📨 [onCommentCreated] Resolved recipients for ticket #${ticketId}:`, recipients);

    if (recipients.length === 0) {
      console.log(`ℹ️ [onCommentCreated] No external recipients to notify for comment by ${commentActorEmail}`);
      return;
    }

    const hasStatusChange = Boolean(comment.statusChange);

    if (comment.statusChange?.to === 'pendiente_despliegue') {
      console.log(`ℹ️ [onCommentCreated] Comment status changed to 'pendiente_despliegue', skipping email notification for everyone.`);
      return;
    }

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

    const byAuthor: Record<string, {
      authorName: string;
      authorEmail: string;
      companyName?: string;
      tickets: Array<{ id: string; title: string; category?: string; priority?: string }>;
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
                    ${deployVersion.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).join(' • ')}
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

              <div style="text-align: center; margin: 26px 0 16px 0;">
                <a href="https://ticketator.web.app" style="background-color: #0284c7; color: #ffffff; padding: 12px 28px; border-radius: 8px; text-decoration: none; font-weight: bold; font-size: 14px; display: inline-block; box-shadow: 0 2px 4px rgba(2, 132, 199, 0.25);">
                  Ingresar a Ticketator y Validar
                </a>
              </div>
            </div>

            <div style="background: #f8fafc; padding: 14px 24px; border-top: 1px solid #e2e8f0; font-size: 12px; color: #94a3b8; text-align: center;">
              Ticketator Deployment Automation • Sistema de Notificación Unificada
            </div>
          </div>
        `;

        const subject = `${emailPrefix} 🚀 Solución Desplegada: ${count} ticket${count > 1 ? 's listos' : ' listo'} para validación`;

        await sendEmailNotification(recipients, subject, html, {
          cc: projectCc,
          from: 'Ticketator <notificaciones@npr.cl>'
        });

        console.log(`✅ [DeployBatch] Unified email sent to ${group.authorEmail} (${group.companyName}) for ${count} tickets.`);
      } catch (err) {
        console.error(`❌ [DeployBatch] Error sending unified email to ${group.authorEmail} (${group.companyName}):`, err);
      }
    }
  });
