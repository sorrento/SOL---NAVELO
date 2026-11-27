import { ClarificationRequest, Ticket } from '../../../types/ticket';

export function buildClarificationClipboardMarkdown(params: {
  ticket: Ticket;
  currentMode: 'create' | 'answer' | 'view';
  understanding: string;
  questions: string[];
  activeClarification?: ClarificationRequest;
  answers: Record<string, string>;
  userGeneralNote: string;
}): string {
  const { ticket, currentMode, understanding, questions, activeClarification, answers, userGeneralNote } = params;
  let md = `# Aclaraciones - Ticket #${ticket.id}: ${ticket.title}\n\n`;

  const desc = currentMode === 'create'
    ? understanding
    : (activeClarification?.understandingMarkdown || ticket.description || '');
  if (desc && desc.trim()) {
    md += `## Entendimiento y Análisis del Problema\n\n`;
    md += `${desc.trim()}\n\n`;
  }

  md += `## Preguntas y Aclaraciones\n\n`;

  if (currentMode === 'create') {
    const validQuestions = questions.filter((q) => q.trim().length > 0);
    validQuestions.forEach((q, idx) => {
      md += `### ${idx + 1}. ${q.trim()}\n\n`;
      md += `> *(Pendiente de respuesta del usuario)*\n\n`;
    });
  } else if (activeClarification?.questions) {
    activeClarification.questions.forEach((q, idx) => {
      md += `### ${idx + 1}. ${q.question.trim()}\n\n`;
      const currentAnswer = answers[q.id] || q.answer;
      if (currentAnswer && currentAnswer.trim()) {
        md += `**Respuesta:**\n${currentAnswer.trim()}\n\n`;
      } else {
        md += `> *(Sin respuesta)*\n\n`;
      }
    });
  }

  if (userGeneralNote && userGeneralNote.trim()) {
    md += `## Nota Adicional del Usuario\n\n`;
    md += `> ${userGeneralNote.trim()}\n\n`;
  }

  return md.trim() + '\n';
}
