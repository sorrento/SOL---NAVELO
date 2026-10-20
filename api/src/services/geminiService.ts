import { GoogleGenerativeAI } from '@google/generative-ai';
import dotenv from 'dotenv';
dotenv.config();

const apiKey = process.env.GEMINI_API_KEY || '';
const configuredModel = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';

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
