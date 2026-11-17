export interface ParsedClarification {
  understandingMarkdown: string;
  questions: string[];
}

const DOUBTS_HEADING_REGEX =
  /^#{1,6}\s+.*?(?:dudas|preguntas|puntos\s+a\s+confirmar|aclaraciones|por\s+confirmar|pendientes?\s+de\s+confirmar|cuestiones|questions).*$/i;

const NUMBERED_ITEM_REGEX = /^\s*\d+[.)]\s+(.*)$/;
const BULLET_ITEM_REGEX = /^[-*•]\s+(.*)$/;
const HR_REGEX = /^\s*(?:---+|___+|\*\*\*+)\s*$/;
const LOCAL_FILE_LINK_REGEX = /\[([^\]]+)\]\(file:\/\/\/[^)]+\)/g;
const AGENT_TOOL_LOG_LINE_REGEX =
  /^(?:Ran|Analyzed|Viewed|Listed|Searched|Found|Read|Edited|Updated|Created|Deleted|Checked|Canceled|Cancelled|Killed(?:\s+task)?|Thought\s+for)\s+\S+/;

function stripLeadingAgentToolLogs(text: string): string {
  const lines = text.split('\n');
  const firstHeadingIdx = lines.findIndex((line) => /^#{1,6}\s+/.test(line.trim()));

  // Si hay un encabezado Markdown (# ...) y antes de él hay líneas de log de herramientas,
  // descartar todo el bloque previo al primer encabezado.
  if (firstHeadingIdx > 0) {
    const preHeadingNonEmpty = lines.slice(0, firstHeadingIdx).filter((l) => l.trim().length > 0);
    const toolLogCount = preHeadingNonEmpty.filter((l) => AGENT_TOOL_LOG_LINE_REGEX.test(l.trim())).length;
    const allPreHeadingAreLogs = preHeadingNonEmpty.length > 0 && toolLogCount === preHeadingNonEmpty.length;

    if (toolLogCount >= 2 || allPreHeadingAreLogs) {
      return lines.slice(firstHeadingIdx).join('\n').trim();
    }
  }

  // Fallback sin encabezado: eliminar bloque contiguo de logs al inicio si hay al menos 2 líneas
  let i = 0;
  let matchedToolLines = 0;

  while (i < lines.length) {
    const trimmed = lines[i].trim();
    if (trimmed === '') {
      i++;
      continue;
    }
    if (AGENT_TOOL_LOG_LINE_REGEX.test(trimmed)) {
      matchedToolLines++;
      i++;
      continue;
    }
    break;
  }

  if (matchedToolLines < 2) {
    return text;
  }

  return lines.slice(i).join('\n').trim();
}

function cleanLocalFileLinks(text: string): string {
  return text.replace(LOCAL_FILE_LINK_REGEX, '`$1`');
}

function trimTrailingSeparators(lines: string[]): string[] {
  const result = [...lines];
  while (result.length > 0 && (result[result.length - 1].trim() === '' || HR_REGEX.test(result[result.length - 1]))) {
    result.pop();
  }
  return result;
}

function normalizeQuestionBlock(firstLine: string, childLines: string[]): string {
  const cleanedChildren = [...childLines];
  while (cleanedChildren.length > 0 && cleanedChildren[cleanedChildren.length - 1].trim() === '') {
    cleanedChildren.pop();
  }

  if (cleanedChildren.length === 0) {
    return firstLine.trim();
  }

  // Calcular la indentación mínima de las líneas hijas para desindentar un nivel de forma uniforme
  const nonEmptyChildren = cleanedChildren.filter((l) => l.trim().length > 0);
  const minIndent = nonEmptyChildren.reduce((min, line) => {
    const match = line.match(/^(\s*)/);
    const indent = match ? match[1].length : 0;
    return Math.min(min, indent);
  }, Infinity);

  const normalizedChildren = cleanedChildren.map((line) => {
    if (line.trim() === '') return '';
    return minIndent !== Infinity && minIndent > 0 ? line.slice(minIndent) : line;
  });

  return [firstLine.trim(), ...normalizedChildren].join('\n').trim();
}

function parseQuestionsFromBlock(blockText: string): string[] {
  const lines = blockText.split('\n');

  // 1. Intentar agrupar por lista numerada (1. ..., 2. ...) con sus sub-bullets
  const hasNumberedItems = lines.some((line) => NUMBERED_ITEM_REGEX.test(line));
  if (hasNumberedItems) {
    const items: string[] = [];
    let currentFirstLine: string | null = null;
    let currentChildren: string[] = [];

    for (const line of lines) {
      const numberedMatch = line.match(NUMBERED_ITEM_REGEX);
      if (numberedMatch) {
        if (currentFirstLine !== null) {
          items.push(normalizeQuestionBlock(currentFirstLine, currentChildren));
        }
        currentFirstLine = numberedMatch[1];
        currentChildren = [];
        continue;
      }

      if (currentFirstLine !== null) {
        if (HR_REGEX.test(line)) continue;
        currentChildren.push(line);
      }
    }

    if (currentFirstLine !== null) {
      items.push(normalizeQuestionBlock(currentFirstLine, currentChildren));
    }

    return items.filter((item) => item.trim().length > 0);
  }

  // 2. Intentar por lista de viñetas de nivel raíz (- ..., * ...)
  const hasRootBullets = lines.some((line) => BULLET_ITEM_REGEX.test(line));
  if (hasRootBullets) {
    const items: string[] = [];
    let currentFirstLine: string | null = null;
    let currentChildren: string[] = [];

    for (const line of lines) {
      const bulletMatch = line.match(BULLET_ITEM_REGEX);
      if (bulletMatch) {
        if (currentFirstLine !== null) {
          items.push(normalizeQuestionBlock(currentFirstLine, currentChildren));
        }
        currentFirstLine = bulletMatch[1];
        currentChildren = [];
        continue;
      }

      if (currentFirstLine !== null) {
        if (HR_REGEX.test(line)) continue;
        currentChildren.push(line);
      }
    }

    if (currentFirstLine !== null) {
      items.push(normalizeQuestionBlock(currentFirstLine, currentChildren));
    }

    return items.filter((item) => item.trim().length > 0);
  }

  // 3. Fallback: líneas sueltas con signo de interrogación
  return lines
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && line.includes('?'));
}

/**
 * Extrae automáticamente la sección de entendimiento y la lista de preguntas
 * a partir de un texto Markdown pegado en el modal de aclaraciones.
 */
export function extractClarificationFromMarkdown(rawText: string): ParsedClarification {
  const normalized = stripLeadingAgentToolLogs(
    cleanLocalFileLinks(rawText.replace(/\r\n/g, '\n')).trim()
  );
  if (!normalized) {
    return { understandingMarkdown: '', questions: [] };
  }

  const lines = normalized.split('\n');

  // Estrategia A: Buscar un encabezado explícito de dudas / preguntas (tomamos el último por seguridad)
  let splitIndex = -1;
  for (let i = lines.length - 1; i >= 0; i--) {
    if (DOUBTS_HEADING_REGEX.test(lines[i].trim())) {
      splitIndex = i;
      break;
    }
  }

  if (splitIndex !== -1) {
    const understandingLines = trimTrailingSeparators(lines.slice(0, splitIndex));
    const questionsBlock = lines.slice(splitIndex + 1).join('\n');
    const questions = parseQuestionsFromBlock(questionsBlock);

    if (questions.length > 0) {
      return {
        understandingMarkdown: understandingLines.join('\n').trim(),
        questions
      };
    }
  }

  // Estrategia B: Buscar el último separador --- seguido de una lista numerada con preguntas (?)
  for (let i = lines.length - 1; i >= 0; i--) {
    if (HR_REGEX.test(lines[i])) {
      const afterHr = lines.slice(i + 1).join('\n');
      const candidateQuestions = parseQuestionsFromBlock(afterHr);
      if (candidateQuestions.length > 0 && candidateQuestions.some((q) => q.includes('?'))) {
        const understandingLines = trimTrailingSeparators(lines.slice(0, i));
        return {
          understandingMarkdown: understandingLines.join('\n').trim(),
          questions: candidateQuestions
        };
      }
    }
  }

  // Estrategia C: Sin encabezado ni separador, buscar un bloque final de ítems numerados con '?'
  const firstNumberedIdx = lines.findIndex((line) => NUMBERED_ITEM_REGEX.test(line));
  if (firstNumberedIdx !== -1) {
    const tailText = lines.slice(firstNumberedIdx).join('\n');
    const candidateQuestions = parseQuestionsFromBlock(tailText);
    if (candidateQuestions.length > 0 && candidateQuestions.some((q) => q.includes('?'))) {
      const understandingLines = trimTrailingSeparators(lines.slice(0, firstNumberedIdx));
      return {
        understandingMarkdown: understandingLines.join('\n').trim(),
        questions: candidateQuestions
      };
    }
  }

  return {
    understandingMarkdown: normalized,
    questions: []
  };
}
