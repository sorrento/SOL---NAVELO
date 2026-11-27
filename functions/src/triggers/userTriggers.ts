import * as functions from 'firebase-functions';
import { sendEmailNotification } from '../resend_service';
import { getDevEmails } from '../helpers/ticketHelpers';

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

export const ticketator_onUserUpdated = functions
  .firestore
  .database('ticketator')
  .document('users/{userId}')
  .onUpdate(async (change) => {
    const before = change.before.data();
    const after = change.after.data();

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
