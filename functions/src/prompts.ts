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
