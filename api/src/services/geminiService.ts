import { GoogleGenerativeAI, Part } from '@google/generative-ai';
import dotenv from 'dotenv';
dotenv.config();

const apiKey = process.env.GEMINI_API_KEY || '';
const configuredModel = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';

const TRIAGE_MODEL_CANDIDATES = [
  configuredModel,
  'gemini-3.7-flash',
  'gemini-3.6-flash',
  'gemini-3.5-flash',
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite'
].filter((val, idx, arr) => arr.indexOf(val) === idx);

const CHECKLIST_MODEL_CANDIDATES = [
  configuredModel,
  'gemini-3.5-flash-lite',
  'gemini-3.5-flash',
  'gemini-3.1-flash-lite'
].filter((val, idx, arr) => arr.indexOf(val) === idx);

function stripJsonCodeFences(text: string): string {
  return text.replace(/```json/gi, '').replace(/```/gi, '').trim();
}

async function fetchImagePart(url: string, mimeType = 'image/jpeg'): Promise<Part | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const arrayBuffer = await res.arrayBuffer();
    const base64 = Buffer.from(arrayBuffer).toString('base64');
    const finalMime = res.headers.get('content-type') || mimeType;

    return {
      inlineData: {
        data: base64,
        mimeType: finalMime.split(';')[0]
      }
    };
  } catch (err) {
    console.warn(`No se pudo descargar imagen para análisis multimodal (${url}):`, err);
    return null;
  }
}

function buildTriagePrompt(params: {
  rawText?: string;
  transcription?: string;
  knownCompanies?: string[];
  skipCompanyPrediction?: boolean;
}): string {
  const userText = params.transcription || params.rawText || 'No explicit text provided. Analyze visual evidence in attached images.';
  const companiesList = params.knownCompanies && params.knownCompanies.length > 0
    ? params.knownCompanies.join(', ')
    : 'One Shipping, ArtBPO, Ticketator, Commercial CRM, Customer Portal, Billing';

  const companyDetectionInstruction = params.skipCompanyPrediction
    ? `2. COMPANY / APP DETECTION:
   - The user/author explicitly defines the project/company.
   - DO NOT predict or deduce the company/app. Always return null for "companyName".`
    : `2. COMPANY / APP DETECTION:
   - Do NOT attempt to guess or invent the company/app. Return null for "companyName".`;

  return `You are an AI assistant for technical ticket triage in Ticketator.
Analyze the information provided by the user (text / voice dictation / transcription) and any attached screenshots or images.

KNOWN COMPANIES / PRODUCTS / APPS CATALOG:
[${companiesList}]

USER TEXT / DICTATION / TRANSCRIPTION:
"""
${userText}
"""

KEY INSTRUCTIONS:
1. IMAGES / SCREENSHOTS: Analyze them thoroughly (detect error messages, modal alerts, broken UI elements, console logs).
${companyDetectionInstruction}

TASK:
Generate a strict JSON object with the following keys:
1. "title": A technical, clear, concise, professional title (max 10 words) accurately summarizing the issue. It MUST be written in the exact same language as the user input/transcription (e.g. Spanish if the user writes/dictates in Spanish).
2. "transcription": The clean, grammatically corrected transcription of what the user dictated (if voice audio was provided).
3. "companyName": null. (Company is strictly managed by user selection, always return null).
4. "category": Classify strictly into one of: "bug", "feature", "support".

Return ONLY the raw JSON object without markdown code fences or additional commentary.`;
}

export interface AIAnalysisResult {
  title: string;
  description?: string;
  transcription?: string;
  companyName?: string;
  category: 'bug' | 'feature' | 'support';
  priority: 'normal' | 'high' | 'urgent';
}

export interface GenerateReleaseNotesParams {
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
}

export interface ReleaseNotesAIResult {
  summary: string;
  improvements: string[];
  bugFixes: string[];
  otherChanges: string[];
  markdownFull: string;
}

/**
 * Resume un ticket y su historial de comentarios usando Gemini.
 */
export async function summarizeTicketText(title: string, description: string, comments: string[]): Promise<string> {
  if (!apiKey) {
    return 'Resumen no disponible: GEMINI_API_KEY no configurada.';
  }

  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({ model: configuredModel });

  const prompt = `Eres un asistente técnico de soporte en Ticketator.
Resume de forma muy concisa (máximo 4 puntos o viñetas) el estado actual del siguiente ticket y las últimas acciones realizadas:

TÍTULO: ${title}
DESCRIPCIÓN ORIGINAL: ${description}
HISTORIAL DE COMENTARIOS:
${comments.length > 0 ? comments.join('\n---\n') : 'Sin comentarios adicionales.'}

Responde en español de forma profesional y orientada a la acción.`;

  try {
    const response = await model.generateContent(prompt);
    return response.response.text();
  } catch (err: any) {
    console.error('[Gemini Service] Error generando resumen:', err);
    return `Error generando resumen con IA: ${err.message}`;
  }
}

/**
 * Analiza un ticket recién creado (texto + imágenes adjuntas) para generar título y categoría.
 */
export async function processTicketWithGemini(params: {
  rawText?: string;
  transcription?: string;
  videoUrl?: string;
  imageUrl?: string;
  audioUrl?: string;
  attachments?: Array<{ url: string; type?: string }>;
  knownCompanies?: string[];
  skipCompanyPrediction?: boolean;
}): Promise<AIAnalysisResult> {
  if (!apiKey) {
    console.log('⚠️ GEMINI_API_KEY not configured. Generating fallback structured data.');
    const fallbackTitle = params.rawText
      ? params.rawText.slice(0, 50) + (params.rawText.length > 50 ? '...' : '')
      : 'Reported issue with multimedia evidence';

    return {
      title: fallbackTitle,
      description: params.rawText || 'Reported issue with screenshot/audio attached for development team review.',
      transcription: params.transcription || params.rawText || '',
      category: 'bug',
      priority: 'normal'
    };
  }

  const imageUrlsToFetch: Array<{ url: string; mimeType: string }> = [];
  if (params.imageUrl) {
    imageUrlsToFetch.push({ url: params.imageUrl, mimeType: 'image/jpeg' });
  }
  if (params.attachments && params.attachments.length > 0) {
    for (const att of params.attachments) {
      if (imageUrlsToFetch.length >= 3) break;
      if (att.url && (!att.type || att.type.startsWith('image/')) && !imageUrlsToFetch.some((item) => item.url === att.url)) {
        imageUrlsToFetch.push({ url: att.url, mimeType: att.type || 'image/jpeg' });
      }
    }
  }

  const imageParts: Part[] = [];
  if (imageUrlsToFetch.length > 0) {
    const fetched = await Promise.all(imageUrlsToFetch.map((item) => fetchImagePart(item.url, item.mimeType)));
    for (const part of fetched) {
      if (part) imageParts.push(part);
    }
  }

  const prompt = buildTriagePrompt({
    rawText: params.rawText,
    transcription: params.transcription,
    knownCompanies: params.knownCompanies,
    skipCompanyPrediction: params.skipCompanyPrediction
  });

  const genAI = new GoogleGenerativeAI(apiKey);

  for (const modelName of TRIAGE_MODEL_CANDIDATES) {
    try {
      const model = genAI.getGenerativeModel({ model: modelName });
      const contents = imageParts.length > 0 ? [prompt, ...imageParts] : prompt;
      const result = await model.generateContent(contents);
      const text = result.response.text() || '';
      const parsed = JSON.parse(stripJsonCodeFences(text));

      const deducedCompany =
        parsed.companyName && parsed.companyName !== 'Desconocido' && parsed.companyName !== 'null'
          ? String(parsed.companyName).trim()
          : undefined;

      return {
        title: parsed.title || 'Reported Issue',
        description: params.rawText || '',
        transcription: parsed.transcription || params.transcription || params.rawText || '',
        companyName: deducedCompany,
        category: ['bug', 'feature', 'support'].includes(parsed.category) ? parsed.category : 'bug',
        priority: 'normal'
      };
    } catch (err: any) {
      console.warn(`⚠️ [ProcessTicket] Failed with ${modelName}:`, err?.message || err);
    }
  }

  return {
    title: params.rawText ? params.rawText.slice(0, 60) : 'Reported Technical Issue',
    description: params.rawText || 'Issue processed with fallback.',
    transcription: params.transcription || params.rawText || '',
    category: 'bug',
    priority: 'normal'
  };
}

/**
 * Genera notas de release estructuradas a partir de un conjunto de tickets.
 */
export async function generateReleaseNotesWithGemini(
  params: GenerateReleaseNotesParams
): Promise<ReleaseNotesAIResult> {
  const buildFallback = (): ReleaseNotesAIResult => ({
    summary: `Release notes for ${params.projectName} spanning versions ${params.fromVersion} to ${params.toVersion}. Including ${params.tickets.length} tickets.`,
    improvements: params.tickets.filter((t) => t.category === 'feature').map((t) => `#${t.id}: ${t.title}`),
    bugFixes: params.tickets.filter((t) => t.category === 'bug').map((t) => `#${t.id}: ${t.title}`),
    otherChanges: params.tickets.filter((t) => t.category !== 'feature' && t.category !== 'bug').map((t) => `#${t.id}: ${t.title}`),
    markdownFull: `# Release Notes: ${params.projectName}\n\nFrom **${params.fromVersion}** to **${params.toVersion}**`
  });

  if (!apiKey) {
    console.warn('⚠️ GEMINI_API_KEY not set for release notes generation.');
    return buildFallback();
  }

  const lang = params.language || 'es';
  const isSpanish = lang.toLowerCase().startsWith('es');
  const langName = isSpanish ? 'Spanish (Español)' : lang.toLowerCase().startsWith('en') ? 'English' : lang;

  const ticketsText = params.tickets
    .map(
      (t) =>
        `- Ticket #${t.id} [${(t.category || 'other').toUpperCase()}]: ${t.title}\n  Version: ${t.deployVersion || 'N/A'}\n  Description: ${t.description ? t.description.slice(0, 300) : ''}`
    )
    .join('\n\n');

  const prompt = `You are a software release manager and technical writer.
Generate comprehensive and executive release notes for the product/project "${params.projectName}".
Version range: from "${params.fromVersion}" to "${params.toVersion}".
Target Language: MUST BE ENTIRELY IN ${langName}.

Tickets included in this release range:
${ticketsText}

INSTRUCTIONS:
1. "summary": Provide a clear, executive, high-level overview (1-3 paragraphs) summarizing the main achievements, theme, and business/technical value of this release range.
2. "improvements": Array of key improvements, new features, UI enhancements or optimizations, written clearly and highlighting the user/business benefit. Reference ticket IDs if applicable (e.g. "[#123] ...").
3. "bugFixes": Array of bugs resolved, stability improvements, or resolved errors, explaining what was fixed clearly. Reference ticket IDs if applicable.
4. "otherChanges": Array of other technical, configuration, or operational updates (can be empty if none).
5. "markdownFull": A beautifully formatted, professional Markdown document containing the entire report (Title, Badges/Header info, Executive Summary, New Features & Enhancements, Bug Fixes, and Detailed Ticket Matrix).

OUTPUT FORMAT:
Respond with a strict raw JSON object with the keys:
{
  "summary": "...",
  "improvements": ["...", "..."],
  "bugFixes": ["...", "..."],
  "otherChanges": ["..."],
  "markdownFull": "..."
}
Return ONLY the raw JSON without markdown code blocks.`;

  const genAI = new GoogleGenerativeAI(apiKey);

  for (const modelName of TRIAGE_MODEL_CANDIDATES) {
    try {
      const model = genAI.getGenerativeModel({ model: modelName });
      const result = await model.generateContent(prompt);
      const text = result.response.text() || '';
      const parsed = JSON.parse(stripJsonCodeFences(text));

      return {
        summary: parsed.summary || 'Summary generated.',
        improvements: Array.isArray(parsed.improvements) ? parsed.improvements : [],
        bugFixes: Array.isArray(parsed.bugFixes) ? parsed.bugFixes : [],
        otherChanges: Array.isArray(parsed.otherChanges) ? parsed.otherChanges : [],
        markdownFull: parsed.markdownFull || ''
      };
    } catch (err: any) {
      console.warn(`⚠️ [ReleaseNotes] Failed with ${modelName}:`, err?.message || err);
    }
  }

  return buildFallback();
}

/**
 * Genera una lista de tareas técnicas (checklist) a partir de la descripción de un ticket.
 */
export async function generateChecklistWithGemini(description: string): Promise<string[]> {
  if (!apiKey) {
    console.warn('⚠️ GEMINI_API_KEY not set for checklist generation.');
    return [];
  }

  const prompt = `Eres un Lead Software Developer y gestor técnico. A partir de la siguiente descripción de una petición de software, extrae un listado de tareas técnicas claras, concretas y procesables para un checklist de desarrollo.
Reglas:
- Cada tarea debe comenzar con un verbo en infinitivo o un objetivo claro (ej: "Implementar campo editable...", "Renombrar sección...", "Ampliar vista de haberes...").
- Mantén cada tarea concisa (máximo 12-15 palabras).
- No inventes requerimientos que no estén en el texto.
- Devuelve ÚNICAMENTE un array JSON válido de strings con las tareas (por ejemplo: ["Tarea 1", "Tarea 2"]).

DESCRIPCIÓN DE LA PETICIÓN:
${description}`;

  const genAI = new GoogleGenerativeAI(apiKey);

  for (const modelName of CHECKLIST_MODEL_CANDIDATES) {
    try {
      const model = genAI.getGenerativeModel({ model: modelName });
      const res = await model.generateContent(prompt);
      const parsed = JSON.parse(stripJsonCodeFences(res.response.text() || ''));
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map((item: unknown) => String(item).trim()).filter(Boolean);
      }
    } catch (err: any) {
      console.warn(`⚠️ [Checklist] Failed with ${modelName}:`, err?.message || err);
    }
  }

  return [];
}
