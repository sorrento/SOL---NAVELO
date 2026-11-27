import { db, getApiAuthHeaders, getApiUrl, storage } from '../config/firebase';
import { 
  collection, 
  doc, 
  setDoc, 
  getDocs, 
  query, 
  where, 
  orderBy, 
  deleteDoc 
} from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { ReleaseReport } from '../types/releaseReport';

const REPORTS_COLLECTION = 'releaseReports';
const LOCAL_STORAGE_KEY = 'ticketator_release_reports';

export const releaseReportService = {
  /**
   * Genera el informe con IA invocando Gemini (directo o via cloud function)
   */
  async generateWithAI(params: {
    projectName: string;
    fromVersion: string;
    toVersion: string;
    language: string;
    tickets: Array<{
      id: string;
      title: string;
      category?: string;
      description?: string;
      deployVersion?: string;
    }>;
  }): Promise<{
    summary: string;
    improvements: string[];
    bugFixes: string[];
    otherChanges: string[];
    markdownFull: string;
    isFallback?: boolean;
    warning?: string;
  }> {
    // 1. Llamar a API (Gemini en backend)
    const endpoint = getApiUrl('/api/v1/ai/release-notes');

    try {
      const headers = await getApiAuthHeaders({ 'Content-Type': 'application/json' });
      const response = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify(params)
      });

      if (response.ok) {
        const data = await response.json();
        return {
          summary: data.summary || '',
          improvements: data.improvements || [],
          bugFixes: data.bugFixes || [],
          otherChanges: data.otherChanges || [],
          markdownFull: data.markdownFull || '',
          isFallback: Boolean(data.isFallback),
          warning: data.warning
        };
      }
      console.warn(`Endpoint ${endpoint} respondió con status ${response.status}. Usando plantilla local de respaldo.`);
    } catch (err) {
      console.warn(`Error llamando a endpoint ${endpoint}:`, err);
    }

    // 3. Fallback en caso de que no haya conexión externa
    const improvements = params.tickets
      .filter(t => t.category === 'feature')
      .map(t => `${t.title}. ${t.description ? t.description.slice(0, 120) : ''} (Ref. #${t.id})`);

    const bugFixes = params.tickets
      .filter(t => t.category === 'bug')
      .map(t => `${t.title}. ${t.description ? t.description.slice(0, 120) : ''} (Ref. #${t.id})`);

    const otherChanges = params.tickets
      .filter(t => t.category !== 'feature' && t.category !== 'bug')
      .map(t => `${t.title}. (Ref. #${t.id})`);

    return {
      summary: `Despliegue para el proyecto ${params.projectName} desde la versión ${params.fromVersion} hasta ${params.toVersion}. Se han procesado un total de ${params.tickets.length} tickets, implementando nuevas características y corrigiendo anomalías reportadas.`,
      improvements,
      bugFixes,
      otherChanges,
      markdownFull: `# Release Notes: ${params.projectName}\n\n**Versiones:** ${params.fromVersion} → ${params.toVersion}`,
      isFallback: true,
      warning: 'No se pudo conectar con Gemini en el servidor. Se generó un borrador local sin IA.'
    };
  },

  /**
   * Sube el blob del PDF a Firebase Storage
   */
  async uploadPdf(reportId: string, pdfBlob: Blob): Promise<{ pdfUrl: string; pdfStoragePath: string }> {
    const storagePath = `release_reports/${reportId}/Release_${Date.now()}.pdf`;
    const storageRef = ref(storage, storagePath);
    await uploadBytes(storageRef, pdfBlob, { contentType: 'application/pdf' });
    const pdfUrl = await getDownloadURL(storageRef);
    return { pdfUrl, pdfStoragePath: storagePath };
  },

  /**
   * Guarda un reporte en Firestore y/o localStorage
   */
  async saveReport(report: ReleaseReport): Promise<void> {
    try {
      const docRef = doc(db, REPORTS_COLLECTION, report.id);
      await setDoc(docRef, report, { merge: true });
    } catch (err) {
      console.warn('Error guardando reporte en Firestore, guardando localmente:', err);
    }

    // Guardar también en localStorage
    try {
      const saved = this.getLocalReports();
      const filtered = saved.filter(r => r.id !== report.id);
      filtered.unshift(report);
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(filtered));
    } catch (e) {
      console.error('Error guardando en localStorage:', e);
    }
  },

  /**
   * Obtiene la lista de reportes guardados
   */
  async getReports(projectName?: string): Promise<ReleaseReport[]> {
    try {
      const colRef = collection(db, REPORTS_COLLECTION);
      let q = query(colRef, orderBy('createdAt', 'desc'));
      if (projectName) {
        q = query(colRef, where('projectName', '==', projectName), orderBy('createdAt', 'desc'));
      }
      const snapshot = await getDocs(q);
      if (!snapshot.empty) {
        return snapshot.docs.map(d => d.data() as ReleaseReport);
      }
    } catch (err) {
      console.warn('Error consultando reportes en Firestore, cargando locales:', err);
    }

    const localReports = this.getLocalReports();
    if (projectName) {
      return localReports.filter(r => r.projectName === projectName);
    }
    return localReports;
  },

  /**
   * Elimina un reporte
   */
  async deleteReport(id: string): Promise<void> {
    try {
      await deleteDoc(doc(db, REPORTS_COLLECTION, id));
    } catch (err) {
      console.warn('Error borrando reporte en Firestore:', err);
    }
    const local = this.getLocalReports().filter(r => r.id !== id);
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(local));
  },

  getLocalReports(): ReleaseReport[] {
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }
};

