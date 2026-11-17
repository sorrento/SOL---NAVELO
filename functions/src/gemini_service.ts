import { GoogleGenerativeAI, Part } from '@google/generative-ai';
import { buildTriagePrompt } from './prompts';

const apiKey = process.env.GEMINI_API_KEY || '';
const configuredModel = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';

export interface AIAnalysisResult {
  title: string;
  description?: string;
  transcription?: string;
  companyName?: string;
  category: 'bug' | 'feature' | 'support';
  priority: 'normal' | 'high' | 'urgent';
}

/**
 * Descarga una imagen remota y la convierte en parte inlineData para Gemini
 */
async function fetchImagePart(url: string, mimeType: string = 'image/jpeg'): Promise<Part | null> {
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
  // Modelos candidatos compatibles con las nuevas claves de Google Generative AI
  const modelCandidates = [
    configuredModel,
    'gemini-3.7-flash',
    'gemini-3.6-flash',
    'gemini-3.5-flash',
    'gemini-3.5-flash-lite',
    'gemini-3.1-flash-lite'
  ].filter((val, idx, arr) => arr.indexOf(val) === idx);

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

  // Recolectar URLs de imágenes (máximo 3 imágenes para optimizar latencia y tokens)
  const imageUrlsToFetch: Array<{ url: string; mimeType: string }> = [];

  if (params.imageUrl) {
    imageUrlsToFetch.push({ url: params.imageUrl, mimeType: 'image/jpeg' });
  }

  if (params.attachments && params.attachments.length > 0) {
    for (const att of params.attachments) {
      if (imageUrlsToFetch.length >= 3) break;
      if (att.url && (!att.type || att.type.startsWith('image/')) && !imageUrlsToFetch.some(item => item.url === att.url)) {
        imageUrlsToFetch.push({ url: att.url, mimeType: att.type || 'image/jpeg' });
      }
    }
  }

  // Descargar partes de imágenes concurrentemente
  const imageParts: Part[] = [];
  if (imageUrlsToFetch.length > 0) {
    console.log(`🖼️ Downloading ${imageUrlsToFetch.length} image(s) for visual analysis with Gemini...`);
    const fetched = await Promise.all(
      imageUrlsToFetch.map(item => fetchImagePart(item.url, item.mimeType))
    );
    for (const part of fetched) {
      if (part) imageParts.push(part);
    }
    console.log(`✅ ${imageParts.length} image(s) ready for Gemini.`);
  }

  const prompt = buildTriagePrompt({
    rawText: params.rawText,
    transcription: params.transcription,
    knownCompanies: params.knownCompanies,
    skipCompanyPrediction: params.skipCompanyPrediction
  });

  const genAI = new GoogleGenerativeAI(apiKey);

  for (const modelName of modelCandidates) {
    try {
      console.log(`🧠 Invoking ${modelName} with ${imageParts.length} images...`);
      const model = genAI.getGenerativeModel({ model: modelName });

      const contents = imageParts.length > 0 ? [prompt, ...imageParts] : prompt;
      const result = await model.generateContent(contents);
      const response = await result.response;
      const text = response.text() || '';

      const cleanedJson = text.replace(/```json/g, '').replace(/```/g, '').trim();
      const parsed = JSON.parse(cleanedJson);

      const deducedCompany = parsed.companyName && parsed.companyName !== 'Desconocido' && parsed.companyName !== 'null'
        ? parsed.companyName.trim()
        : undefined;

      console.log(`✅ Success with ${modelName}: "${parsed.title}" (Company: ${deducedCompany || 'Not detected'})`);
      return {
        title: parsed.title || 'Reported Issue',
        description: params.rawText || '',
        transcription: parsed.transcription || params.transcription || params.rawText || '',
        companyName: deducedCompany,
        category: ['bug', 'feature', 'support'].includes(parsed.category) ? parsed.category : 'bug',
        priority: 'normal'
      };
    } catch (err: any) {
      console.warn(`⚠️ Failed with ${modelName} (${err?.message || err}). Trying next candidate...`);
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

export async function generateReleaseNotesWithGemini(
  params: GenerateReleaseNotesParams
): Promise<ReleaseNotesAIResult> {
  const modelCandidates = [
    configuredModel,
    'gemini-3.7-flash',
    'gemini-3.6-flash',
    'gemini-3.5-flash',
    'gemini-3.5-flash-lite',
    'gemini-3.1-flash-lite'
  ].filter((val, idx, arr) => arr.indexOf(val) === idx);

  const lang = params.language || 'es';
  const isSpanish = lang.toLowerCase().startsWith('es');
  const langName = isSpanish ? 'Spanish (Español)' : (lang.toLowerCase().startsWith('en') ? 'English' : lang);

  const ticketsText = params.tickets.map(t => 
    `- Ticket #${t.id} [${(t.category || 'other').toUpperCase()}]: ${t.title}\n  Version: ${t.deployVersion || 'N/A'}\n  Description: ${t.description ? t.description.slice(0, 300) : ''}`
  ).join('\n\n');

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

  if (!apiKey) {
    console.warn('⚠️ GEMINI_API_KEY not set for release notes generation.');
    return {
      summary: `Release summary for ${params.projectName} (${params.fromVersion} -> ${params.toVersion}). Total tickets: ${params.tickets.length}.`,
      improvements: params.tickets.filter(t => t.category === 'feature').map(t => `#${t.id}: ${t.title}`),
      bugFixes: params.tickets.filter(t => t.category === 'bug').map(t => `#${t.id}: ${t.title}`),
      otherChanges: params.tickets.filter(t => t.category !== 'feature' && t.category !== 'bug').map(t => `#${t.id}: ${t.title}`),
      markdownFull: `# Release Notes - ${params.projectName}\n\n**Range:** ${params.fromVersion} to ${params.toVersion}\n\nTotal tickets: ${params.tickets.length}`
    };
  }

  const genAI = new GoogleGenerativeAI(apiKey);

  for (const modelName of modelCandidates) {
    try {
      console.log(`🧠 [ReleaseNotes] Invoking ${modelName}...`);
      const model = genAI.getGenerativeModel({ model: modelName });
      const result = await model.generateContent(prompt);
      const response = await result.response;
      const text = response.text() || '';

      const cleanedJson = text.replace(/```json/g, '').replace(/```/g, '').trim();
      const parsed = JSON.parse(cleanedJson);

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

  // Fallback
  return {
    summary: `Release notes for ${params.projectName} spanning versions ${params.fromVersion} to ${params.toVersion}. Including ${params.tickets.length} tickets.`,
    improvements: params.tickets.filter(t => t.category === 'feature').map(t => `#${t.id}: ${t.title}`),
    bugFixes: params.tickets.filter(t => t.category === 'bug').map(t => `#${t.id}: ${t.title}`),
    otherChanges: params.tickets.filter(t => t.category !== 'feature' && t.category !== 'bug').map(t => `#${t.id}: ${t.title}`),
    markdownFull: `# Release Notes: ${params.projectName}\n\nFrom **${params.fromVersion}** to **${params.toVersion}**`
  };
}

/**
 * Genera una lista de tareas técnicas (checklist) a partir de la descripción de un ticket
 */
export async function generateChecklistWithGemini(description: string): Promise<string[]> {
  if (!apiKey) {
    console.warn('⚠️ GEMINI_API_KEY not set for checklist generation.');
    return [];
  }

  const modelCandidates = [
    configuredModel,
    'gemini-3.5-flash-lite',
    'gemini-3.5-flash',
    'gemini-3.1-flash-lite'
  ].filter((val, idx, arr) => arr.indexOf(val) === idx);

  const prompt = `Eres un Lead Software Developer y gestor técnico. A partir de la siguiente descripción de una petición de software, extrae un listado de tareas técnicas claras, concretas y procesables para un checklist de desarrollo.
Reglas:
- Cada tarea debe comenzar con un verbo en infinitivo o un objetivo claro (ej: "Implementar campo editable...", "Renombrar sección...", "Ampliar vista de haberes...").
- Mantén cada tarea concisa (máximo 12-15 palabras).
- No inventes requerimientos que no estén en el texto.
- Devuelve ÚNICAMENTE un array JSON válido de strings con las tareas (por ejemplo: ["Tarea 1", "Tarea 2"]).

DESCRIPCIÓN DE LA PETICIÓN:
${description}`;

  const genAI = new GoogleGenerativeAI(apiKey);

  for (const modelName of modelCandidates) {
    try {
      const model = genAI.getGenerativeModel({ model: modelName });
      const res = await model.generateContent(prompt);
      const responseText = res.response.text() || '';
      const cleanedJson = responseText.replace(/```json/gi, '').replace(/```/gi, '').trim();
      const parsed = JSON.parse(cleanedJson);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map((item: unknown) => String(item).trim()).filter(Boolean);
      }
    } catch (err: any) {
      console.warn(`⚠️ [Checklist] Failed with ${modelName}:`, err?.message || err);
    }
  }

  return [];
}


