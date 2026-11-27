import { STATUS_CONFIG, Ticket, TicketComment } from '../../../types/ticket';

export function buildFullTicketMarkdown(ticket: Ticket, comments: TicketComment[]): string {
  const currentStatusConf = STATUS_CONFIG[ticket.status] || STATUS_CONFIG.abierto;

  let md = `# [Ticket #${ticket.id}] ${ticket.title}\n\n`;
  md += `**Estado:** ${currentStatusConf.label}  \n`;
  if (ticket.companyName) {
    md += `**Empresa/App:** ${ticket.companyName}  \n`;
  }
  md += `**Reportado por:** ${ticket.authorName} (${ticket.authorEmail})  \n`;
  md += `**Prioridad:** ${ticket.priority.toUpperCase()} | **Categoría:** ${ticket.category.toUpperCase()}  \n`;
  md += `**Fecha de creación:** ${new Date(ticket.createdAt).toLocaleString('es-ES')}  \n`;
  if (ticket.deployVersion) {
    md += `**Versión desplegada:** ${ticket.deployVersion.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).join(' • ')}  \n`;
  }
  md += `\n---\n\n`;

  md += `## Petición / Descripción Inicial\n\n`;
  const requestText = ticket.transcription || ticket.rawInputText || ticket.description;
  md += requestText ? `${requestText.trim()}\n\n` : `*(Sin texto de descripción o transcripción)*\n\n`;

  if (ticket.attachments && ticket.attachments.length > 0) {
    md += `### Adjuntos de la petición:\n`;
    ticket.attachments.forEach((att) => {
      md += `- [${att.name}](${att.url})\n`;
    });
    md += `\n`;
  }

  if (ticket.checklist && ticket.checklist.length > 0) {
    md += `### Checklist / Sub-tareas:\n`;
    ticket.checklist.forEach((item) => {
      md += `- [${item.completed ? 'x' : ' '}] ${item.text}\n`;
    });
    md += `\n`;
  }

  if (ticket.activeClarification) {
    md += `### Aclaraciones / RFC\n\n`;
    md += `**Dev:** ${ticket.activeClarification.devName}  \n`;
    md += `**Entendimiento previo:**\n${ticket.activeClarification.understandingMarkdown}\n\n`;
    if (ticket.activeClarification.questions && ticket.activeClarification.questions.length > 0) {
      md += `**Preguntas y respuestas:**\n`;
      ticket.activeClarification.questions.forEach((q, idx) => {
        md += `${idx + 1}. **${q.question}**\n`;
        md += q.answer ? `   - *Respuesta:* ${q.answer}\n` : `   - *(Pendiente de respuesta)*\n`;
      });
      md += `\n`;
    }
  }

  md += `---\n\n## Hilo de Conversación / Comentarios (${comments.length})\n\n`;
  if (comments.length === 0) {
    md += `*(No hay comentarios registrados)*\n\n`;
  } else {
    comments.forEach((c, idx) => {
      const dateStr = new Date(c.createdAt).toLocaleString('es-ES');
      const roleLabel = c.authorRole === 'dev' ? '👨‍💻 Dev' : '👤 Usuario';
      md += `### #${idx + 1} - ${c.authorName} (${roleLabel}) - ${dateStr}\n\n`;
      if (c.statusChange) {
        md += `> **Cambio de estado:** ${STATUS_CONFIG[c.statusChange.from]?.label || c.statusChange.from} ➔ ${STATUS_CONFIG[c.statusChange.to]?.label || c.statusChange.to}\n\n`;
      }
      if (c.content) {
        md += `${c.content.trim()}\n\n`;
      }
      if (c.attachments && c.attachments.length > 0) {
        md += `**Adjuntos:**\n`;
        c.attachments.forEach((att) => {
          md += `- [${att.name}](${att.url})\n`;
        });
        md += `\n`;
      }
    });
  }

  return md.trim();
}
