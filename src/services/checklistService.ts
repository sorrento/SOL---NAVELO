import { getApiAuthHeaders, getApiUrl } from '../config/firebase';

const GENERATE_CHECKLIST_ENDPOINT = getApiUrl('/api/v1/ai/checklist');

export interface GenerateChecklistResult {
  tasks: string[];
  source: 'ai' | 'heuristic';
}

/**
 * Extracts actionable checklist task strings from plain text using line/sentence heuristics.
 */
export function extractChecklistTasksHeuristically(description: string): string[] {
  const trimmed = description.trim();
  if (!trimmed) return [];

  const rawLines = trimmed
    .split(/\r?\n|(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚ])/)
    .map((line) => line.trim())
    .filter(Boolean);

  const tasks: string[] = [];
  for (const line of rawLines) {
    const clean = line.replace(/^[-*•\d.)\]\s]+/, '').trim();
    if (clean.length > 15 && clean.length < 180) {
      tasks.push(clean);
    }
  }
  return tasks;
}

/**
 * Generates checklist tasks from a ticket description via the backend Cloud Function,
 * falling back to heuristic extraction when the AI endpoint fails or returns no tasks.
 */
export async function generateChecklistTasks(
  description: string,
  fetchFn: typeof fetch = fetch
): Promise<GenerateChecklistResult> {
  const textContent = description.trim();
  if (!textContent) {
    return { tasks: [], source: 'heuristic' };
  }

  try {
    const headers = await getApiAuthHeaders({ 'Content-Type': 'application/json' });
    const response = await fetchFn(GENERATE_CHECKLIST_ENDPOINT, {
      method: 'POST',
      headers,
      body: JSON.stringify({ description: textContent })
    });

    if (response.ok) {
      const data = await response.json();
      if (Array.isArray(data?.tasks) && data.tasks.length > 0) {
        const aiTasks = data.tasks.map((item: unknown) => String(item).trim()).filter(Boolean);
        if (aiTasks.length > 0) {
          return { tasks: aiTasks, source: 'ai' };
        }
      }
    }
  } catch (err) {
    console.warn('Fallo generación con Gemini, usando extracción heurística:', err);
  }

  return {
    tasks: extractChecklistTasksHeuristically(textContent),
    source: 'heuristic'
  };
}
