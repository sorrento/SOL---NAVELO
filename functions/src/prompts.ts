export interface BuildPromptParams {
  rawText?: string;
  transcription?: string;
}

/**
 * Genera el prompt de triaje para el modelo de IA.
 * Puedes editar libremente las directrices, instrucciones o ejemplos en esta plantilla.
 */
export function buildTriagePrompt(params: BuildPromptParams): string {
  const userText = params.transcription || params.rawText || 'Sin texto explícito. Analiza la evidencia visual de las imágenes adjuntas.';

  return `Eres el asistente de IA para triaje técnico de incidencias en Ticketator.
Analiza la información aportada por el usuario (texto / dictado / transcripción) y las capturas de pantalla o imágenes adjuntas si las hay.

TEXTO DEL USUARIO / DICTADO / TRANSCRIPCIÓN:
"""
${userText}
"""

INSTRUCCIONES CLAVE:
- Si se adjuntan imágenes o capturas de pantalla, analízalas: detecta mensajes de error, alertas, textos de la interfaz, componentes rotos o comportamientos anómalos.
- Sintetiza la evidencia visual junto con lo que el usuario explicó para obtener un contexto completo y preciso.

TAREA:
Genera un objeto JSON estricto con las siguientes claves:
1. "title": Un título técnico, claro, profesional y sintético (máximo 10 palabras) que resuma con exactitud la incidencia.
2. "description": Una descripción detallada, estructurada y profesional en Markdown (pasos a reproducir deducidos, síntoma observado, impacto).
3. "transcription": La transcripción limpia y corregida gramaticalmente de lo que dijo o dictó el usuario (si hubo voz).
4. "category": Clasifica exactamente en uno de estos valores: "bug", "feature", "support".
5. "priority": Clasifica exactamente en uno de estos valores: "normal", "high", "urgent" (usa urgent si bloquea ventas, pagos o producción; high si es un error relevante; normal para el resto).

Responde ÚNICAMENTE el JSON sin bloques de código markdown ni texto adicional.`;
}
