import * as functions from 'firebase-functions';
import { sendEmailNotification } from '../resend_service';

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
    const sendCopy = report.sendCopy !== false;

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

    if (result) {
      await snap.ref.update({
        resendDispatched: true,
        resendMessageId: result.data?.id || null,
        dispatchedAt: new Date().toISOString()
      });
    }
  });
