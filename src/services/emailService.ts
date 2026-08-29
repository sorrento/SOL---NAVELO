import { Ticket, TicketComment } from '../types/ticket';
import { UserProfile } from '../types/user';

// En producción y arquitectura limpia, los emails se despachan de forma 100% segura
// desde el backend (Firebase Cloud Functions) escuchando los eventos de Firestore.
// De esta forma la API Key de Resend NUNCA se expone al navegador ni al bundle de Vite.

export const emailService = {
  async notifyTicketCreated(ticket: Ticket, author: UserProfile) {
    console.log(`📧 [EMAIL EVENT TRIGGER] Notificación en cola para Cloud Function (Ticket #${ticket.id})`);
    return { success: true, message: 'Cloud Function procesará el envío de email de forma segura' };
  },

  async notifyStatusChanged(ticket: Ticket, oldStatus: string, newStatus: string, updatedBy: string) {
    console.log(`📧 [EMAIL EVENT TRIGGER] Notificación en cola para Cloud Function (Status -> ${newStatus})`);
    return { success: true, message: 'Cloud Function procesará el cambio de estado' };
  },

  async notifyNewComment(ticket: Ticket, comment: TicketComment) {
    console.log(`📧 [EMAIL EVENT TRIGGER] Notificación en cola para Cloud Function (Nuevo comentario de ${comment.authorName})`);
    return { success: true, message: 'Cloud Function procesará el comentario' };
  }
};
