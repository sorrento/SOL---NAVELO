export interface BuildPromptParams {
  rawText?: string;
  transcription?: string;
  knownCompanies?: string[];
  skipCompanyPrediction?: boolean;
}

/**
 * Generates the triage prompt for the AI model.
 */
export function buildTriagePrompt(params: BuildPromptParams): string {
  const userText = params.transcription || params.rawText || 'No explicit text provided. Analyze visual evidence in attached images.';
  const companiesList = (params.knownCompanies && params.knownCompanies.length > 0)
    ? params.knownCompanies.join(', ')
    : 'One Shipping, ArtBPO, Ticketator, Commercial CRM, Customer Portal, Billing';

  const companyDetectionInstruction = params.skipCompanyPrediction
    ? `2. COMPANY / APP DETECTION:
   - The user/author has already explicitly specified and fixed the project/company.
   - DO NOT predict or deduce the company/app. Always return null for "companyName".`
    : `2. COMPANY / APP DETECTION:
   - Check logos, navbar headers, visible URLs, or mentions in voice/text.
   - If it matches or resembles an entry from the known catalog, use that exact name.
   - If not in catalog but you can identify the product/company name from the screen with certainty, write that name.
   - If there is not enough evidence to deduce the company/app, return null or "Unknown".`;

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
1. "title": A technical, clear, concise, professional title (max 10 words) accurately summarizing the issue in English.
2. "description": A detailed, structured, professional Markdown description in English (steps to reproduce deduced, observed symptom, impact).
3. "transcription": The clean, grammatically corrected transcription of what the user dictated (if voice audio was provided).
4. "companyName": Name of the deduced company or app (${params.skipCompanyPrediction ? 'MUST BE null' : 'string or null'}).
5. "category": Classify strictly into one of: "bug", "feature", "support".
6. "priority": Classify strictly into one of: "normal", "high", "urgent" (use urgent if blocking billing, production, or checkout; high for major issues; normal for general items).

Return ONLY the raw JSON object without markdown code fences or additional commentary.`;
}
