import { GoogleGenerativeAI } from '@google/generative-ai';

const apiKey = process.env.GEMINI_API_KEY || '';
const configuredModel = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

export interface AIAnalysisResult {
  title: string;
  description: string;
  transcription?: string;
  category: 'bug' | 'feature' | 'support';
  priority: 'normal' | 'high' | 'urgent';
}

export async function processTicketWithGemini(params: {
  rawText?: string;
  transcription?: string;
  videoUrl?: string;
  imageUrl?: string;
  audioUrl?: string;
}): Promise<AIAnalysisResult> {
  // Modelo configurado por variable de entorno con fallback de seguridad
  const modelCandidates = [
    configuredModel,
    'gemini-2.5-flash',
    'gemini-2.0-flash',
    'gemini-1.5-flash-latest'
  ].filter((val, idx, arr) => arr.indexOf(val) === idx); // Quitar duplicados


  if (!apiKey) {
    console.log('⚠️ GEMINI_API_KEY no configurada. Generando datos estructurados.');
    const fallbackTitle = params.rawText 
      ? params.rawText.slice(0, 50) + (params.rawText.length > 50 ? '...' : '')
      : 'Incidencia reportada con evidencia multimedia';

    return {
      title: fallbackTitle,
      description: params.rawText || 'Problema reportado con captura/audio adjunto para revisión del equipo de desarrollo.',
      transcription: params.transcription || params.rawText || '',
      category: 'bug',
      priority: 'normal'
    };
  }

  const prompt = `Eres el asistente de IA para triaje técnico de incidencias en Ticketator.
Analiza la siguiente información aportada por un usuario (puede contener texto dictado, transcripción de voz o notas):

TEXTO DEL USUARIO / DICTADO:
"""
${params.transcription || params.rawText || 'Sin texto explicito, verificar evidencia multimedia.'}
"""

INFORMACIÓN ADICIONAL:
- ¿Contiene clip de vídeo/pantalla?: ${params.videoUrl ? 'Sí' : 'No'}
- ¿Contiene captura de pantalla pegada?: ${params.imageUrl ? 'Sí' : 'No'}
- ¿Contiene audio grabado?: ${params.audioUrl ? 'Sí' : 'No'}

TAREA:
Genera un objeto JSON estricto con:
1. "title": Un título técnico, claro, profesional y sintético (máximo 10 palabras) que resuma la incidencia.
2. "description": Una descripción detallada, estructurada y profesional en Markdown (pasos a reproducir si se deducen, síntoma observado, impacto).
3. "transcription": La transcripción limpia y corregida gramaticalmente de lo que dijo o dictó el usuario.
4. "category": Clasifica exactamente en uno de estos valores: "bug", "feature", "support".
5. "priority": Clasifica exactamente en uno de estos valores: "normal", "high", "urgent" (usa urgent si bloquea ventas, pagos o producción; high si es un error relevante; normal para el resto).

Responde ÚNICAMENTE el JSON sin bloques de código markdown ni texto adicional.`;

  const genAI = new GoogleGenerativeAI(apiKey);

  for (const modelName of modelCandidates) {
    try {
      console.log(`🧠 Intentando inferencia con modelo: ${modelName}...`);
      const model = genAI.getGenerativeModel({ model: modelName });
      const result = await model.generateContent(prompt);
      const response = await result.response;
      const text = response.text() || '';

      const cleanedJson = text.replace(/```json/g, '').replace(/```/g, '').trim();
      const parsed = JSON.parse(cleanedJson);

      console.log(`✅ Éxito con ${modelName}: "${parsed.title}" [${parsed.priority}]`);
      return {
        title: parsed.title || 'Incidencia reportada',
        description: parsed.description || params.rawText || 'Sin descripción adicional.',
        transcription: parsed.transcription || params.transcription || params.rawText || '',
        category: ['bug', 'feature', 'support'].includes(parsed.category) ? parsed.category : 'bug',
        priority: ['normal', 'high', 'urgent'].includes(parsed.priority) ? parsed.priority : 'normal'
      };
    } catch (err: any) {
      console.warn(`⚠️ Falló con ${modelName} (${err?.message || err}). Probando siguiente candidato...`);
    }
  }

  return {
    title: params.rawText ? params.rawText.slice(0, 60) : 'Incidencia técnica reportada',
    description: params.rawText || 'Error procesado con fallback.',
    transcription: params.transcription || params.rawText || '',
    category: 'bug',
    priority: 'normal'
  };
}

