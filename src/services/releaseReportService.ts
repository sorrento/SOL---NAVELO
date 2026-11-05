import { db, storage } from '../config/firebase';
import { GoogleGenerativeAI } from '@google/generative-ai';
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
  }> {
    const isSpanish = (params.language || 'es').toLowerCase().startsWith('es');
    const targetLangName = isSpanish ? 'español' : 'inglés';

    // 1. Intentar llamadas directas a Gemini desde el frontend con la API Key configurada
    const apiKey = import.meta.env.VITE_GEMINI_API_KEY || '';
    if (apiKey) {
      try {
        const genAI = new GoogleGenerativeAI(apiKey);
        // Usar modelo flash-lite eficiente y rápido
        const model = genAI.getGenerativeModel({ model: 'gemini-3.5-flash-lite' });

        const ticketsContent = params.tickets.map(t => 
          `ID: ${t.id} | Tipo: ${t.category || 'ticket'} | Versión: ${t.deployVersion || 'N/A'}\nTítulo: ${t.title}\nContenido / Descripción completa del problema y solución:\n${t.description || 'Sin descripción adicional'}`
        ).join('\n---\n');

        const prompt = `Eres un Release Manager y Technical Writer senior.
Debes redactar el documento oficial de Notas de Despliegue (Release Notes) para el proyecto "${params.projectName}", cubriendo el rango de versiones desde "${params.fromVersion}" hasta "${params.toVersion}".

REGLAS ESTRICTAS DE IDIOMA:
- TODO el contenido DEBE estar redactado 100% en ${targetLangName.toUpperCase()}.
- Traduce cualquier término o título en inglés de forma natural y elegante al ${targetLangName}.

REGLAS DE ESTRUCTURA Y CONCISIÓN (MUY IMPORTANTE):
1. "summary" (Resumen Ejecutivo):
   - NO te enrolles. Debe ser CONCISO, directo al grano y de máximo 1 o 2 párrafos breves.
   - Usa negritas (**término clave**) en las palabras o áreas más importantes para guiar la lectura rápida (ej: **módulo de facturación**, **estabilidad operativa**, **tarifas 2026**).
   - Resume el impacto y valor sin frases de relleno.

2. "improvements" (Mejoras y Nuevas Funcionalidades):
   - Cada ítem debe comenzar con el nombre de la mejora en negrita: "**Nombre de la mejora**: breve explicación de qué se agregó o mejoró (Ref. #ID)".
   - Resalta palabras clave con negritas si ayuda a la claridad.

3. "bugFixes" (Bugs y Correcciones):
   - Cada ítem debe comenzar con el error corregido en negrita: "**Error o módulo corregido**: explicación concreta de qué fallaba y cómo quedó solucionado (Ref. #ID)".
   - Resalta palabras clave con negritas si ayuda a la claridad.

4. "otherChanges":
   - Ajustes técnicos o menores en el mismo formato con negrita al inicio (o array vacío si no hay).

INFORMACIÓN COMPLETA DE LOS TICKETS A ANALIZAR:
${ticketsContent}

FORMATO DE SALIDA (JSON ESTRICTO):
{
  "summary": "Resumen conciso con **negritas** estratégicas...",
  "improvements": [
    "**Título mejora**: Explicación concisa y directa. (Ref. #ID)"
  ],
  "bugFixes": [
    "**Título corrección**: Explicación concisa del fix. (Ref. #ID)"
  ],
  "otherChanges": [],
  "markdownFull": "Markdown completo en ${targetLangName}"
}
Devuelve EXCLUSIVAMENTE el JSON, sin comillas triples ni texto previo/posterior.`;

        const result = await model.generateContent(prompt);
        const response = await result.response;
        const text = response.text() || '';
        const cleanedJson = text.replace(/```json/g, '').replace(/```/g, '').trim();
        const parsed = JSON.parse(cleanedJson);

        return {
          summary: parsed.summary || '',
          improvements: Array.isArray(parsed.improvements) ? parsed.improvements : [],
          bugFixes: Array.isArray(parsed.bugFixes) ? parsed.bugFixes : [],
          otherChanges: Array.isArray(parsed.otherChanges) ? parsed.otherChanges : [],
          markdownFull: parsed.markdownFull || ''
        };
      } catch (geminiErr) {
        console.warn('⚠️ Intento directo con Gemini falló, intentando endpoints HTTP:', geminiErr);
      }
    }

    // 2. Intentar llamar a endpoints HTTP / Cloud Functions
    const endpoints = [
      'https://us-central1-artbpo.cloudfunctions.net/ticketator_generateReleaseNotesHttp',
      'https://ticketator-api-zlkwvwa5la-uc.a.run.app/api/v1/generate-release-notes'
    ];

    for (const endpoint of endpoints) {
      try {
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(params)
        });

        if (response.ok) {
          const data = await response.json();
          return {
            summary: data.summary || '',
            improvements: data.improvements || [],
            bugFixes: data.bugFixes || [],
            otherChanges: data.otherChanges || [],
            markdownFull: data.markdownFull || ''
          };
        }
      } catch (err) {
        console.warn(`Error llamando a endpoint ${endpoint}:`, err);
      }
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
      markdownFull: `# Release Notes: ${params.projectName}\n\n**Versiones:** ${params.fromVersion} → ${params.toVersion}`
    };
  },

  /**
   * Sube el blob del PDF a Firebase Storage
   */
  async uploadPdf(reportId: string, pdfBlob: Blob): Promise<{ pdfUrl: string; pdfStoragePath: string }> {
    const storagePath = `release_reports/${reportId}/Release_${Date.now()}.pdf`;
    try {
      const storageRef = ref(storage, storagePath);
      await uploadBytes(storageRef, pdfBlob, { contentType: 'application/pdf' });
      const pdfUrl = await getDownloadURL(storageRef);
      return { pdfUrl, pdfStoragePath: storagePath };
    } catch (err) {
      console.warn('Error subiendo PDF a Firebase Storage:', err);
      // Fallback a objeto local
      const localUrl = URL.createObjectURL(pdfBlob);
      return { pdfUrl: localUrl, pdfStoragePath: storagePath };
    }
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

