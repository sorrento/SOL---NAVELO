import { GoogleGenerativeAI, Part } from '@google/generative-ai';
import { buildTriagePrompt } from './prompts';

const apiKey = process.env.GEMINI_API_KEY || '';
const configuredModel = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';

export interface AIAnalysisResult {
  title: string;
  description: string;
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
    knownCompanies: params.knownCompanies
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

      console.log(`✅ Success with ${modelName}: "${parsed.title}" [${parsed.priority}] (Company: ${deducedCompany || 'Not detected'})`);
      return {
        title: parsed.title || 'Reported Issue',
        description: parsed.description || params.rawText || 'No additional description provided.',
        transcription: parsed.transcription || params.transcription || params.rawText || '',
        companyName: deducedCompany,
        category: ['bug', 'feature', 'support'].includes(parsed.category) ? parsed.category : 'bug',
        priority: ['normal', 'high', 'urgent'].includes(parsed.priority) ? parsed.priority : 'normal'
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

