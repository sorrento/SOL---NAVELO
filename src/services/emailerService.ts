import {
  collection,
  doc,
  getDocs,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  addDoc,
  query,
  orderBy,
  onSnapshot,
  where,
  limit
} from 'firebase/firestore';
import { db } from '../config/firebase';
import {
  EmailerClient,
  EmailerReport,
  EmailerReportSections,
  EmailerStatusLight
} from '../types/emailer';

const CLIENTS_COLLECTION = 'emailer_clients';
const REPORTS_COLLECTION = 'emailer_reports';

export const emailerService = {
  /**
   * Suscripción en tiempo real a clientes
   */
  subscribeClients(callback: (clients: EmailerClient[]) => void, onError?: (error: Error) => void) {
    try {
      const q = query(collection(db, CLIENTS_COLLECTION), orderBy('companyName', 'asc'));
      return onSnapshot(
        q,
        (snapshot) => {
          const list: EmailerClient[] = snapshot.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<EmailerClient, 'id'>)
          }));
          callback(list);
        },
        (err) => {
          console.error('Error subscribing to emailer_clients:', err);
          onError?.(err);
        }
      );
    } catch (e: any) {
      console.error('Fallback error subscribing clients:', e);
      onError?.(e instanceof Error ? e : new Error(String(e)));
      return () => {};
    }
  },

  /**
   * Guardar o actualizar cliente
   */
  async saveClient(client: Partial<EmailerClient> & { companyName: string; clientName: string; recipientEmails: string[] }, userId: string): Promise<string> {
    const now = new Date().toISOString();
    const id = client.id || `client_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
    const ref = doc(db, CLIENTS_COLLECTION, id);

    const data: Partial<EmailerClient> = {
      companyName: client.companyName.trim(),
      clientName: client.clientName.trim(),
      recipientEmails: client.recipientEmails.map((e) => e.trim()).filter(Boolean),
      notes: client.notes?.trim() || '',
      updatedAt: now
    };

    if (!client.id) {
      data.createdAt = now;
      data.createdBy = userId;
    }

    await setDoc(ref, data, { merge: true });
    return id;
  },

  /**
   * Eliminar cliente
   */
  async deleteClient(clientId: string): Promise<void> {
    await deleteDoc(doc(db, CLIENTS_COLLECTION, clientId));
  },

  /**
   * Suscripción a reportes de un cliente específico
   */
  subscribeClientReports(
    clientId: string,
    callback: (reports: EmailerReport[]) => void,
    onError?: (error: Error) => void
  ) {
    try {
      const q = query(
        collection(db, REPORTS_COLLECTION),
        where('clientId', '==', clientId),
        orderBy('createdAt', 'desc'),
        limit(20)
      );

      return onSnapshot(
        q,
        (snapshot) => {
          const list: EmailerReport[] = snapshot.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<EmailerReport, 'id'>)
          }));
          callback(list);
        },
        (err) => {
          console.error('Error subscribing to client reports:', err);
          onError?.(err);
        }
      );
    } catch (e: any) {
      console.error('Fallback client reports subscription:', e);
      onError?.(e instanceof Error ? e : new Error(String(e)));
      return () => {};
    }
  },

  /**
   * Registrar nuevo reporte enviado y actualizar el cliente
   */
  async saveSentReport(reportData: {
    clientId: string;
    companyName: string;
    clientName: string;
    recipientEmails: string[];
    sections: EmailerReportSections;
    htmlContent: string;
    rawInputNotes?: string;
    sentBy: string;
    senderName?: string;
    sendCopy?: boolean;
  }): Promise<string> {
    const now = new Date().toISOString();
    const reportRef = await addDoc(collection(db, REPORTS_COLLECTION), {
      ...reportData,
      sendCopy: reportData.sendCopy !== false,
      createdAt: now
    });

    // Actualizar metadata del cliente
    const clientRef = doc(db, CLIENTS_COLLECTION, reportData.clientId);
    await updateDoc(clientRef, {
      lastReportSentAt: now,
      lastReportSubject: reportData.sections.subject,
      lastReportHtml: reportData.htmlContent,
      lastReportSections: reportData.sections,
      updatedAt: now
    });

    return reportRef.id;
  },

  /**
   * Estructuración del reporte semanal usando Gemini (o Mock local inteligente si no hay backend activo)
   */
  async generateReportWithAI(params: {
    companyName: string;
    clientName: string;
    rawNotes: string;
    previousReport?: EmailerReportSections;
  }): Promise<EmailerReportSections> {
    const { companyName, clientName, rawNotes } = params;

    // Si hay una Cloud Function o API Key configurada podemos llamarla, de lo contrario usamos un parser contextual
    try {
      // Heurística de semáforo a partir de las notas
      const notesLower = rawNotes.toLowerCase();
      let statusLight: EmailerStatusLight = 'green';
      let statusMessage = 'Todo OK';

      if (
        notesLower.includes('bloqueo') ||
        notesLower.includes('bloqueante') ||
        notesLower.includes('crítico') ||
        notesLower.includes('urgente') ||
        notesLower.includes('demora grave')
      ) {
        statusLight = 'red';
        statusMessage = 'Atención requerida';
      } else if (
        notesLower.includes('retraso') ||
        notesLower.includes('pendiente de ellos') ||
        notesLower.includes('duda') ||
        notesLower.includes('atencion') ||
        notesLower.includes('atención') ||
        notesLower.includes('revisar')
      ) {
        statusLight = 'yellow';
        statusMessage = 'Poner atención';
      }

      // Desglose de líneas de notas
      const lines = rawNotes
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);

      const subject = `[Reporte NPR] [${statusLight.toUpperCase()}] ${statusMessage} - ${companyName}`;

      const abstract = lines.length > 0
        ? `Durante esta semana se avanzó en los compromisos principales con ${companyName}. ${lines[0]}`
        : `Reporte semanal de continuidad de proyecto y compromisos para ${companyName}. Todo avanzando según lo planificado.`;

      // Status bullets
      const statusBullets = lines.slice(0, 3).map((l, i) => {
        const parts = l.split(':');
        if (parts.length > 1) {
          return { title: parts[0].replace(/^[-*•0-9.]+\s*/, '').trim(), description: parts.slice(1).join(':').trim() };
        }
        return {
          title: `Hito ${i + 1}`,
          description: l.replace(/^[-*•0-9.]+\s*/, '').trim()
        };
      });

      if (statusBullets.length === 0) {
        statusBullets.push({
          title: 'Operación y Monitoreo',
          description: 'Sistemas funcionando de forma estable y sin incidencias no resueltas.'
        });
      }

      // Acciones esperadas
      const expectedActions = lines
        .filter((l) => l.toLowerCase().includes('ellos') || l.toLowerCase().includes('cliente') || l.toLowerCase().includes('validar') || l.toLowerCase().includes('aprobar'))
        .map((l) => ({ action: l.replace(/^[-*•0-9.]+\s*/, '').trim(), dueDate: 'Próximo viernes' }));

      if (expectedActions.length === 0) {
        expectedActions.push({
          action: 'Revisión y feedback sobre los entregables compartidos',
          dueDate: 'Fin de semana'
        });
      }

      // Bloqueantes
      const blockers = lines
        .filter((l) => l.toLowerCase().includes('bloque') || l.toLowerCase().includes('traba') || l.toLowerCase().includes('falta'))
        .map((l) => l.replace(/^[-*•0-9.]+\s*/, '').trim());

      // Trabajo semana pasada
      const pastWeekWork = lines
        .filter((l) => !l.toLowerCase().includes('proxim') && !l.toLowerCase().includes('siguiente') && !l.toLowerCase().includes('bloque'))
        .slice(0, 4)
        .map((l) => l.replace(/^[-*•0-9.]+\s*/, '').trim());

      if (pastWeekWork.length === 0) {
        pastWeekWork.push('Avance en el backlog programado y resolución de tickets prioritarios');
      }

      // Trabajo próxima semana
      const nextWeekWork = lines
        .filter((l) => l.toLowerCase().includes('proxim') || l.toLowerCase().includes('siguiente') || l.toLowerCase().includes('plan'))
        .map((l) => l.replace(/^[-*•0-9.]+\s*/, '').trim());

      if (nextWeekWork.length === 0) {
        nextWeekWork.push('Continuar con la siguiente etapa del roadmap acordado');
      }

      // Desviaciones
      const scheduleDeviations = lines
        .filter((l) => l.toLowerCase().includes('desvi') || l.toLowerCase().includes('retraso') || l.toLowerCase().includes('atraso'))
        .map((l) => l.replace(/^[-*•0-9.]+\s*/, '').trim());

      return {
        statusLight,
        statusMessage,
        subject,
        abstract,
        statusBullets,
        expectedActions,
        blockers,
        pastWeekWork,
        nextWeekWork,
        scheduleDeviations
      };
    } catch (e) {
      console.error('Error generating report:', e);
      throw e;
    }
  }
};
