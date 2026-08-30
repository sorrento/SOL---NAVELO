export interface BuildPromptParams {
  rawText?: string;
  transcription?: string;
  knownCompanies?: string[];
}

/**
 * Genera el prompt de triaje para el modelo de IA.
 * Puedes editar libremente las directrices, instrucciones o ejemplos en esta plantilla.
 */
export function buildTriagePrompt(params: BuildPromptParams): string {
  const userText = params.transcription || params.rawText || 'Sin texto explícito. Analiza la evidencia visual de las imágenes adjuntas.';
  const companiesList = (params.knownCompanies && params.knownCompanies.length > 0)
    ? params.knownCompanies.join(', ')
    : 'ArtBPO, Ticketator, CRM Comercial, Portal Clientes, Facturación';

  return `Eres el asistente de IA para triaje técnico de incidencias en Ticketator.
Analiza la información aportada por el usuario (texto / dictado / transcripción) y las capturas de pantalla o imágenes adjuntas si las hay.

CATÁLOGO DE EMPRESAS / PRODUCTOS / APPS CONOCIDAS:
[${companiesList}]

TEXTO DEL USUARIO / DICTADO / TRANSCRIPCIÓN:
"""
${userText}
"""

INSTRUCCIONES CLAVE:
1. IMÁGENES / CAPTURAS: Analízalas con detalle (detecta mensajes de error, alertas, botones, textos de la interfaz, componentes rotos).
2. DETECCIÓN DE EMPRESA / APP:
   - Revisa logos, títulos en la barra de navegación, URLs visibles, cabeceras o nombres mencionados en el texto/voz.
   - Si coincide o se asemeja a una del catálogo conocido, usa ese nombre exacto.
   - Si no está en el catálogo pero identificas con certeza el nombre del producto/empresa en pantalla o voz, escribe ese nombre.
   - Si no hay pistas suficientes para deducir la empresa/app con claridad, devuelve null o "Desconocido".

TAREA:
Genera un objeto JSON estricto con las siguientes claves:
1. "title": Un título técnico, claro, profesional y sintético (máximo 10 palabras) que resuma con exactitud la incidencia.
2. "description": Una descripción detallada, estructurada y profesional en Markdown (pasos a reproducir deducidos, síntoma observado, impacto).
3. "transcription": La transcripción limpia y corregida gramaticalmente de lo que dijo o dictó el usuario (si hubo voz).
4. "companyName": Nombre de la empresa o app deducida (string o null si no se deduce).
5. "category": Clasifica exactamente en uno de estos valores: "bug", "feature", "support".
6. "priority": Clasifica exactamente en uno de estos valores: "normal", "high", "urgent" (usa urgent si bloquea ventas, pagos o producción; high si es un error relevante; normal para el resto).

Responde ÚNICAMENTE el JSON sin bloques de código markdown ni texto adicional.`;
}
