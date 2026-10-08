import { EmailerReportSections, EmailerStatusLight, ProjectMilestone } from '../types/emailer';

const STATUS_LIGHT_CONFIG: Record<
  EmailerStatusLight,
  { label: string; bg: string; text: string; border: string; badgeBg: string; badgeDot: string }
> = {
  green: {
    label: '🟢 Verde - Todo OK',
    bg: '#ecfdf5',
    text: '#065f46',
    border: '#a7f3d0',
    badgeBg: '#10b981',
    badgeDot: '#059669'
  },
  yellow: {
    label: '🟡 Amarillo - Poner atención',
    bg: '#fffbeb',
    text: '#92400e',
    border: '#fde68a',
    badgeBg: '#f59e0b',
    badgeDot: '#d97706'
  },
  red: {
    label: '🔴 Rojo - Atención requerida',
    bg: '#fef2f2',
    text: '#991b1b',
    border: '#fecaca',
    badgeBg: '#ef4444',
    badgeDot: '#dc2626'
  }
};

/**
 * Renderiza el bloque de Timeline de Hitos con imputación de retraso
 */
function renderMilestonesTimelineHtml(milestones?: ProjectMilestone[]): string {
  if (!milestones || milestones.length === 0) return '';

  const total = milestones.length;
  const completedCount = milestones.filter(m => m.status === 'completed').length;
  const percentage = Math.round((completedCount / total) * 100);

  const itemsHtml = milestones.map((m, idx) => {
    let icon = '⚪';
    let borderColor = '#cbd5e1';
    let bgCard = '#ffffff';
    let statusBadge = `<span style="font-size: 10.5px; font-weight: 700; color: #64748b; background-color: #f1f5f9; padding: 2px 7px; border-radius: 4px;">Pendiente</span>`;

    if (m.status === 'completed') {
      icon = '🟢';
      borderColor = '#86efac';
      bgCard = '#f0fdf4';
      statusBadge = `<span style="font-size: 10.5px; font-weight: 700; color: #166534; background-color: #dcfce7; padding: 2px 7px; border-radius: 4px;">✓ Completado</span>`;
    } else if (m.status === 'in_progress') {
      icon = '🔵';
      borderColor = '#93c5fd';
      bgCard = '#f0f9ff';
      statusBadge = `<span style="font-size: 10.5px; font-weight: 700; color: #1d4ed8; background-color: #dbeafe; padding: 2px 7px; border-radius: 4px;">⏳ En Curso</span>`;
    } else if (m.status === 'delayed') {
      icon = '🔴';
      borderColor = '#fca5a5';
      bgCard = '#fff5f5';
      statusBadge = `<span style="font-size: 10.5px; font-weight: 800; color: #991b1b; background-color: #fee2e2; padding: 2px 7px; border-radius: 4px;">⚠️ Retrasado</span>`;
    }

    // Delay attribution badge
    let delayAttributionHtml = '';
    if (m.status === 'delayed') {
      let ownerLabel = 'Tercero';
      let ownerBg = '#fef2f2';
      let ownerColor = '#991b1b';

      if (m.delayOwner === 'client') {
        ownerLabel = 'Pendiente de Cliente';
        ownerBg = '#fefce8';
        ownerColor = '#854d0e';
      } else if (m.delayOwner === 'npr') {
        ownerLabel = 'NPR Dev';
        ownerBg = '#f1f5f9';
        ownerColor = '#334155';
      } else {
        ownerLabel = `Tercero: ${m.delayOwnerName || 'Proveedor Externo'}`;
      }

      delayAttributionHtml = `
        <div style="margin-top: 6px; padding: 6px 10px; background-color: ${ownerBg}; border-radius: 6px; border: 1px dashed #fca5a5; font-size: 11.5px; color: ${ownerColor};">
          <strong>Causa del retraso:</strong> ${escapeHtml(m.delayReason || 'Bloqueo en entrega de información/accesos')}
          <span style="display: inline-block; margin-left: 6px; font-weight: 800; background-color: #ffffff; padding: 1px 6px; border-radius: 4px; border: 1px solid #fecaca;">
            Responsable: ${escapeHtml(ownerLabel)}
          </span>
        </div>
      `;
    }

    return `
      <div style="margin-bottom: 10px; padding: 10px 14px; background-color: ${bgCard}; border: 1px solid ${borderColor}; border-radius: 8px;">
        <div style="display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 6px;">
          <div style="display: flex; align-items: center; gap: 8px;">
            <span style="font-size: 13px;">${icon}</span>
            <strong style="font-size: 13px; color: #0f172a;">${escapeHtml(m.title)}</strong>
          </div>
          <div style="display: flex; align-items: center; gap: 8px;">
            <span style="font-size: 11.5px; color: ${m.revisedDate ? '#94a3b8; text-decoration: line-through;' : '#475569; font-weight: 600;'}">
              ${escapeHtml(m.targetDate)}
            </span>
            ${m.revisedDate ? `<strong style="font-size: 11.5px; color: #b91c1c; background-color: #fee2e2; padding: 2px 6px; border-radius: 4px;">Nueva fecha: ${escapeHtml(m.revisedDate)}</strong>` : ''}
            ${statusBadge}
          </div>
        </div>
        ${delayAttributionHtml}
      </div>
    `;
  }).join('');

  return `
  <!-- Timeline del Proyecto Completo -->
  <div style="margin-bottom: 24px; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 10px; padding: 16px;">
    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
      <div>
        <span style="font-size: 11px; font-weight: 800; text-transform: uppercase; color: #0284c7; letter-spacing: 0.05em; display: block;">
          Roadmap del Proyecto (Línea de Tiempo de Hitos)
        </span>
        <span style="font-size: 12px; color: #64748b;">
          Progreso global: <strong>${completedCount} de ${total} hitos completados (${percentage}%)</strong>
        </span>
      </div>
    </div>

    <!-- Progress Bar -->
    <div style="width: 100%; height: 8px; background-color: #e2e8f0; border-radius: 4px; overflow: hidden; margin-bottom: 14px;">
      <div style="width: ${percentage}%; height: 100%; background: linear-gradient(90deg, #0284c7, #10b981); border-radius: 4px;"></div>
    </div>

    <!-- Milestones List -->
    <div style="display: flex; flexDirection: column;">
      ${itemsHtml}
    </div>
  </div>
  `;
}

/**
 * Genera el documento HTML con estilos inline optimizados para Gmail y clientes de correo modernos
 */
export function generateEmailerHtml(params: {
  companyName: string;
  clientName: string;
  sections: EmailerReportSections;
  senderName?: string;
  senderEmail?: string;
}): string {
  const { companyName, clientName, sections, senderName = 'Equipo NPR', senderEmail = 'brain@npr.cl' } = params;
  const cfg = STATUS_LIGHT_CONFIG[sections.statusLight] || STATUS_LIGHT_CONFIG.green;

  const todayFormatted = new Intl.DateTimeFormat('es-CL', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  }).format(new Date());

  const timelineHtml = renderMilestonesTimelineHtml(sections.milestones);

  // Render Status Bullets
  const statusBulletsHtml = sections.statusBullets && sections.statusBullets.length > 0
    ? sections.statusBullets
        .map(
          (b, idx) => `
          <li style="margin-bottom: 8px; line-height: 1.5; color: #1e293b;">
            <strong style="color: #0f172a; font-weight: 700;">${idx + 1}. ${escapeHtml(b.title)}:</strong>
            <span style="color: #334155;">${escapeHtml(b.description)}</span>
          </li>`
        )
        .join('')
    : '<li style="color: #64748b; font-style: italic;">Sin novedades críticas esta semana.</li>';

  // Render Expected Actions
  const expectedActionsHtml = sections.expectedActions && sections.expectedActions.length > 0
    ? sections.expectedActions
        .map(
          (act) => `
          <li style="margin-bottom: 8px; line-height: 1.5; color: #1e293b;">
            <strong style="color: #0f172a;">${escapeHtml(act.action)}</strong>
            ${act.dueDate ? `<span style="background-color: #f1f5f9; color: #475569; padding: 2px 6px; border-radius: 4px; font-size: 11px; margin-left: 6px; font-weight: 600;">Fecha: ${escapeHtml(act.dueDate)}</span>` : ''}
          </li>`
        )
        .join('')
    : '<li style="color: #64748b; font-style: italic;">No hay acciones pendientes requeridas del cliente por el momento.</li>';

  // Render Blockers
  const blockersHtml = sections.blockers && sections.blockers.length > 0
    ? sections.blockers
        .map(
          (blk) => `
          <li style="margin-bottom: 6px; line-height: 1.4; color: #b91c1c;">
            <span style="color: #991b1b; font-weight: 600;">⚠️ ${escapeHtml(blk)}</span>
          </li>`
        )
        .join('')
    : '<li style="color: #059669; font-weight: 500;">✓ Sin bloqueantes activos identificados.</li>';

  // Render Past Week Work
  const pastWeekHtml = sections.pastWeekWork && sections.pastWeekWork.length > 0
    ? sections.pastWeekWork
        .map(
          (item) => `
          <li style="margin-bottom: 6px; line-height: 1.4; color: #334155;">
            ${escapeHtml(item)}
          </li>`
        )
        .join('')
    : '<li style="color: #64748b; font-style: italic;">Continuidad operativa y monitoreo estándar.</li>';

  // Render Next Week Work
  const nextWeekHtml = sections.nextWeekWork && sections.nextWeekWork.length > 0
    ? sections.nextWeekWork
        .map(
          (item) => `
          <li style="margin-bottom: 6px; line-height: 1.4; color: #334155;">
            ${escapeHtml(item)}
          </li>`
        )
        .join('')
    : '<li style="color: #64748b; font-style: italic;">Sprint semanal en planificación.</li>';

  // Render Deviations
  const deviationsHtml = sections.scheduleDeviations && sections.scheduleDeviations.length > 0
    ? sections.scheduleDeviations
        .map(
          (dev) => `
          <li style="margin-bottom: 6px; line-height: 1.4; color: #854d0e;">
            ${escapeHtml(dev)}
          </li>`
        )
        .join('')
    : '<li style="color: #059669; font-weight: 500;">✓ Alineado 100% al cronograma acordado.</li>';

  return `
<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 680px; margin: 0 auto; background-color: #ffffff; color: #0f172a; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; box-shadow: 0 4px 12px rgba(0,0,0,0.03);">
  
  <!-- Header Branding & Date -->
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-bottom: 2px solid #f1f5f9; padding-bottom: 16px; margin-bottom: 20px;">
    <tr>
      <td align="left" style="vertical-align: middle;">
        <span style="font-size: 18px; font-weight: 800; color: #0284c7; letter-spacing: -0.02em;">NPR</span>
        <span style="font-size: 14px; font-weight: 700; color: #475569; margin-left: 8px;">| Reporte Semanal</span>
      </td>
      <td align="right" style="vertical-align: middle; font-size: 12px; color: #64748b; text-transform: capitalize;">
        ${todayFormatted}
      </td>
    </tr>
  </table>

  <!-- Saludo y Destinatario -->
  <div style="margin-bottom: 16px;">
    <p style="font-size: 15px; margin: 0 0 4px 0; color: #334155;">Hola <strong>${escapeHtml(clientName || 'Equipo')}</strong> (${escapeHtml(companyName)}),</p>
    <p style="font-size: 13px; margin: 0; color: #64748b;">A continuación compartimos el estado de avance, compromisos y planificación de la semana:</p>
  </div>

  <!-- Status Light Banner -->
  <div style="background-color: ${cfg.bg}; border: 1px solid ${cfg.border}; border-radius: 8px; padding: 12px 16px; margin-bottom: 20px;">
    <div style="display: flex; align-items: center; justify-content: space-between;">
      <div>
        <span style="font-size: 12px; font-weight: 700; text-transform: uppercase; color: ${cfg.text}; letter-spacing: 0.04em;">Estado General</span>
        <div style="font-size: 15px; font-weight: 800; color: ${cfg.text}; margin-top: 2px;">
          ${escapeHtml(sections.statusMessage || cfg.label)}
        </div>
      </div>
    </div>
  </div>

  <!-- Timeline de Hitos (debajo de Estado General) -->
  ${timelineHtml}

  <!-- Abstract -->
  <div style="background-color: #f8fafc; border-left: 4px solid #0284c7; padding: 12px 16px; border-radius: 0 8px 8px 0; margin-bottom: 24px;">
    <span style="font-size: 11px; font-weight: 800; text-transform: uppercase; color: #0284c7; letter-spacing: 0.05em; display: block; margin-bottom: 4px;">Resumen Ejecutivo (Abstract)</span>
    <p style="margin: 0; font-size: 13.5px; line-height: 1.55; color: #1e293b; font-weight: 500;">
      ${escapeHtml(sections.abstract)}
    </p>
  </div>

  <!-- 1. Status Detallado -->
  <div style="margin-bottom: 22px;">
    <h3 style="font-size: 14px; font-weight: 800; color: #0f172a; text-transform: uppercase; letter-spacing: 0.02em; margin: 0 0 10px 0; border-bottom: 1px solid #f1f5f9; padding-bottom: 4px;">
      1. Status del Proyecto
    </h3>
    <ul style="margin: 0; padding-left: 20px; font-size: 13.5px;">
      ${statusBulletsHtml}
    </ul>
  </div>

  <!-- 2. Acciones Esperadas por Ellos -->
  <div style="margin-bottom: 22px; background-color: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 8px; padding: 14px 16px;">
    <h3 style="font-size: 13px; font-weight: 800; color: #166534; text-transform: uppercase; letter-spacing: 0.02em; margin: 0 0 8px 0;">
      2. Acciones requeridas de su parte & Fechas
    </h3>
    <ul style="margin: 0; padding-left: 20px; font-size: 13px;">
      ${expectedActionsHtml}
    </ul>
  </div>

  <!-- 3. Bloqueantes -->
  <div style="margin-bottom: 22px;">
    <h3 style="font-size: 14px; font-weight: 800; color: #991b1b; text-transform: uppercase; letter-spacing: 0.02em; margin: 0 0 8px 0; border-bottom: 1px solid #fee2e2; padding-bottom: 4px;">
      3. Bloqueantes
    </h3>
    <ul style="margin: 0; padding-left: 20px; font-size: 13px;">
      ${blockersHtml}
    </ul>
  </div>

  <!-- 4. Trabajo Semana Pasada -->
  <div style="margin-bottom: 22px;">
    <h3 style="font-size: 14px; font-weight: 800; color: #0f172a; text-transform: uppercase; letter-spacing: 0.02em; margin: 0 0 8px 0; border-bottom: 1px solid #f1f5f9; padding-bottom: 4px;">
      4. Trabajo Realizado (Semana Pasada)
    </h3>
    <ul style="margin: 0; padding-left: 20px; font-size: 13px;">
      ${pastWeekHtml}
    </ul>
  </div>

  <!-- 5. Trabajo Próxima Semana -->
  <div style="margin-bottom: 22px;">
    <h3 style="font-size: 14px; font-weight: 800; color: #0f172a; text-transform: uppercase; letter-spacing: 0.02em; margin: 0 0 8px 0; border-bottom: 1px solid #f1f5f9; padding-bottom: 4px;">
      5. Próximos Pasos (Próxima Semana)
    </h3>
    <ul style="margin: 0; padding-left: 20px; font-size: 13px;">
      ${nextWeekHtml}
    </ul>
  </div>

  <!-- 6. Desviaciones respecto a Planificación -->
  <div style="margin-bottom: 24px;">
    <h3 style="font-size: 14px; font-weight: 800; color: #854d0e; text-transform: uppercase; letter-spacing: 0.02em; margin: 0 0 8px 0; border-bottom: 1px solid #fef3c7; padding-bottom: 4px;">
      6. Desviaciones respecto a Planificación
    </h3>
    <ul style="margin: 0; padding-left: 20px; font-size: 13px;">
      ${deviationsHtml}
    </ul>
  </div>

  <!-- Footer & Contact -->
  <div style="border-top: 1px solid #e2e8f0; padding-top: 16px; margin-top: 24px; font-size: 12px; color: #64748b; line-height: 1.5;">
    <p style="margin: 0 0 4px 0;">Quedamos atentos a cualquier duda o comentario.</p>
    <p style="margin: 0; font-weight: 700; color: #334155;">${escapeHtml(senderName)} <span style="font-weight: 400; color: #94a3b8;">(${escapeHtml(senderEmail)})</span></p>
  </div>

</div>
`.trim();
}

/**
 * Genera texto plano de respaldo
 */
export function generateEmailerPlainText(params: {
  companyName: string;
  clientName: string;
  sections: EmailerReportSections;
}): string {
  const { companyName, clientName, sections } = params;

  const milestonesText = sections.milestones && sections.milestones.length > 0
    ? `\nROADMAP / TIMELINE:\n${sections.milestones.map(m => `- [${m.status.toUpperCase()}] ${m.title} (${m.targetDate}${m.revisedDate ? ` -> Nueva: ${m.revisedDate}` : ''})${m.delayReason ? ` [Causa retraso: ${m.delayReason} - Resp: ${m.delayOwnerName || m.delayOwner}]` : ''}`).join('\n')}\n`
    : '';

  return `
REPORTE SEMANAL NPR - ${companyName.toUpperCase()}
Cliente: ${clientName}
Asunto: ${sections.subject}
Estado: ${sections.statusLight.toUpperCase()} (${sections.statusMessage})
${milestonesText}
RESUMEN EJECUTIVO:
${sections.abstract}

1. STATUS DEL PROYECTO:
${sections.statusBullets.map((b, i) => `${i + 1}. ${b.title}: ${b.description}`).join('\n')}

2. ACCIONES REQUERIDAS & FECHAS:
${sections.expectedActions.map((a) => `- ${a.action} ${a.dueDate ? `[Fecha: ${a.dueDate}]` : ''}`).join('\n')}

3. BLOQUEANTES:
${sections.blockers.map((b) => `- ${b}`).join('\n')}

4. TRABAJO SEMANA PASADA:
${sections.pastWeekWork.map((w) => `- ${w}`).join('\n')}

5. TRABAJO PRÓXIMA SEMANA:
${sections.nextWeekWork.map((w) => `- ${w}`).join('\n')}

6. DESVIACIONES DE PLANIFICACIÓN:
${sections.scheduleDeviations.map((d) => `- ${d}`).join('\n')}
`.trim();
}

function escapeHtml(text?: string): string {
  if (!text) return '';
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
