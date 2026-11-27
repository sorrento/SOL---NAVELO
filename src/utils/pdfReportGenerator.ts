import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';
import { escapeHtml, formatSafeBoldMarkdown, sanitizeHtml } from './htmlSanitizer';

export interface GeneratePdfOptions {
  projectName: string;
  fromVersion: string;
  toVersion: string;
  createdAt: string;
  language: string;
  summary: string;
  improvements: string[];
  bugFixes: string[];
  otherChanges?: string[];
  tickets: Array<{
    id: string;
    title: string;
    category?: string;
    deployVersion?: string;
  }>;
}

/**
 * Convierte sintaxis markdown básica (**negrita**) a HTML con <strong>
 */
function formatMarkdownInline(text: string): string {
  return formatSafeBoldMarkdown(text, 'style="font-weight: 700; color: #0f172a;"');
}

/**
 * Genera un PDF visualmente atractivo y corporativo a partir de una plantilla HTML estilizada
 * Retorna el Blob del archivo PDF y la instancia de jsPDF.
 */
export async function createReleaseNotesPdf(options: GeneratePdfOptions): Promise<{ blob: Blob; doc: any }> {
  // Crear un contenedor temporal fuera de pantalla pero renderizado por el DOM
  const container = document.createElement('div');
  container.style.position = 'fixed';
  container.style.left = '-9999px';
  container.style.top = '0';
  container.style.width = '794px'; // ~ 210mm a 96dpi (A4)
  container.style.backgroundColor = '#ffffff';
  container.style.color = '#1e293b';
  container.style.fontFamily = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
  container.style.boxSizing = 'border-box';
  container.style.padding = '36px 42px 60px 42px'; // Margen inferior generoso para evitar cortes
  container.style.lineHeight = '1.5';

  const isSpanish = (options.language || 'es').toLowerCase().startsWith('es');

  const labelSummary = isSpanish ? 'Resumen Ejecutivo' : 'Executive Summary';
  const labelImprovements = isSpanish ? 'Mejoras y Nuevas Funcionalidades' : 'Improvements & Features';
  const labelBugFixes = isSpanish ? 'Bugs y Correcciones' : 'Bug Fixes & Patches';
  const labelOther = isSpanish ? 'Otros Cambios' : 'Other Updates';
  const labelTickets = isSpanish ? 'Detalle de Tickets Desplegados' : 'Deployed Tickets Detail';
  const labelDate = isSpanish ? 'Fecha de Generación' : 'Date';
  const labelRange = isSpanish ? 'Rango de Versiones' : 'Version Range';
  const labelTotal = isSpanish ? 'Total Tickets' : 'Total Tickets';

  const improvementsHtml = options.improvements && options.improvements.length > 0
    ? options.improvements.map(item => `
      <li style="margin-bottom: 10px; color: #334155; font-size: 13px; line-height: 1.5;">
        <span style="display: inline-block; width: 6px; height: 6px; background-color: #2563eb; border-radius: 50%; margin-right: 8px; vertical-align: middle;"></span>
        ${formatMarkdownInline(item)}
      </li>
    `).join('')
    : `<p style="font-size: 13px; color: #64748b; font-style: italic;">${isSpanish ? 'No se han registrado mejoras específicas.' : 'No specific improvements registered.'}</p>`;

  const bugFixesHtml = options.bugFixes && options.bugFixes.length > 0
    ? options.bugFixes.map(item => `
      <li style="margin-bottom: 10px; color: #334155; font-size: 13px; line-height: 1.5;">
        <span style="display: inline-block; width: 6px; height: 6px; background-color: #dc2626; border-radius: 50%; margin-right: 8px; vertical-align: middle;"></span>
        ${formatMarkdownInline(item)}
      </li>
    `).join('')
    : `<p style="font-size: 13px; color: #64748b; font-style: italic;">${isSpanish ? 'Sin correcciones de bugs en este rango.' : 'No bug fixes in this range.'}</p>`;

  const otherChangesHtml = options.otherChanges && options.otherChanges.length > 0
    ? `
      <div style="margin-top: 24px;">
        <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 12px; border-bottom: 1px solid #e2e8f0; padding-bottom: 6px;">
          <div style="width: 4px; height: 16px; background: #64748b; border-radius: 2px;"></div>
          <h3 style="margin: 0; font-size: 15px; font-weight: 700; color: #334155; text-transform: uppercase; letter-spacing: 0.5px;">${labelOther}</h3>
        </div>
        <ul style="list-style: none; padding-left: 4px; margin: 0;">
          ${options.otherChanges.map(item => `
            <li style="margin-bottom: 10px; color: #334155; font-size: 13px; line-height: 1.5;">
              <span style="display: inline-block; width: 6px; height: 6px; background-color: #64748b; border-radius: 50%; margin-right: 8px; vertical-align: middle;"></span>
              ${formatMarkdownInline(item)}
            </li>
          `).join('')}
        </ul>
      </div>
    `
    : '';

  const ticketRowsHtml = options.tickets.map((t, idx) => {
    const isEven = idx % 2 === 0;
    const catBadge = t.category === 'feature'
      ? `<span style="background: #e0f2fe; color: #0369a1; padding: 2px 7px; border-radius: 4px; font-weight: 600; font-size: 10px; text-transform: uppercase;">Feature</span>`
      : (t.category === 'bug'
        ? `<span style="background: #fee2e2; color: #b91c1c; padding: 2px 7px; border-radius: 4px; font-weight: 600; font-size: 10px; text-transform: uppercase;">Bug</span>`
        : `<span style="background: #f1f5f9; color: #475569; padding: 2px 7px; border-radius: 4px; font-weight: 600; font-size: 10px; text-transform: uppercase;">${escapeHtml(t.category || 'Support')}</span>`);

    return `
      <tr style="background-color: ${isEven ? '#ffffff' : '#f8fafc'}; border-bottom: 1px solid #f1f5f9;">
        <td style="padding: 6px 10px; font-weight: 700; color: #0f172a; width: 80px;">#${escapeHtml(t.id)}</td>
        <td style="padding: 6px 10px; color: #334155; font-weight: 500;">${escapeHtml(t.title)}</td>
        <td style="padding: 6px 10px; text-align: center; width: 75px;">${catBadge}</td>
        <td style="padding: 6px 10px; font-size: 10px; color: #64748b; font-family: monospace; width: 120px; text-align: right;">${escapeHtml(t.deployVersion || '-')}</td>
      </tr>
    `;
  }).join('');

  container.innerHTML = sanitizeHtml(`
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
      <!-- Header / Banner -->
      <div style="background: linear-gradient(135deg, #1e1b4b 0%, #312e81 50%, #4338ca 100%); padding: 26px 30px; border-radius: 12px; color: #ffffff; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1); margin-bottom: 24px;">
        <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 14px;">
          <div>
            <div style="display: inline-block; background: rgba(255, 255, 255, 0.18); padding: 3px 10px; border-radius: 12px; font-size: 11px; font-weight: 600; letter-spacing: 1px; text-transform: uppercase; margin-bottom: 8px;">
              Deployment Release Notes
            </div>
            <h1 style="margin: 0; font-size: 24px; font-weight: 800; letter-spacing: -0.5px;">${escapeHtml(options.projectName)}</h1>
          </div>
          <div style="text-align: right; background: rgba(0, 0, 0, 0.25); padding: 8px 14px; border-radius: 8px;">
            <div style="font-size: 10px; opacity: 0.8; text-transform: uppercase; letter-spacing: 0.5px;">${labelRange}</div>
            <div style="font-size: 13px; font-weight: 700; font-family: monospace; color: #a5b4fc; margin-top: 2px;">
              ${escapeHtml(options.fromVersion)} → ${escapeHtml(options.toVersion)}
            </div>
          </div>
        </div>
        
        <div style="display: flex; gap: 20px; font-size: 11.5px; border-top: 1px solid rgba(255,255,255,0.15); padding-top: 12px; opacity: 0.9;">
          <div><strong>${labelDate}:</strong> ${new Date(options.createdAt).toLocaleDateString()}</div>
          <div>•</div>
          <div><strong>${labelTotal}:</strong> ${options.tickets.length}</div>
        </div>
      </div>

      <!-- Resumen Ejecutivo (Conciso con formato Markdown) -->
      <div style="margin-bottom: 24px; background: #f8fafc; border-left: 4px solid #4f46e5; padding: 14px 18px; border-radius: 0 8px 8px 0;">
        <h3 style="margin: 0 0 8px 0; font-size: 13px; font-weight: 700; color: #1e1b4b; text-transform: uppercase; letter-spacing: 0.5px;">
          ${labelSummary}
        </h3>
        <div style="margin: 0; font-size: 13px; color: #334155; line-height: 1.6; white-space: pre-line;">
          ${formatMarkdownInline(options.summary)}
        </div>
      </div>

      <!-- Mejoras / Features -->
      <div style="margin-bottom: 24px;">
        <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 12px; border-bottom: 2px solid #e0f2fe; padding-bottom: 6px;">
          <div style="width: 4px; height: 16px; background: #0284c7; border-radius: 2px;"></div>
          <h3 style="margin: 0; font-size: 15px; font-weight: 700; color: #0369a1; text-transform: uppercase; letter-spacing: 0.5px;">
            ${labelImprovements}
          </h3>
        </div>
        <ul style="list-style: none; padding-left: 4px; margin: 0;">
          ${improvementsHtml}
        </ul>
      </div>

      <!-- Bugs Reparados -->
      <div style="margin-bottom: 26px;">
        <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 12px; border-bottom: 2px solid #fee2e2; padding-bottom: 6px;">
          <div style="width: 4px; height: 16px; background: #dc2626; border-radius: 2px;"></div>
          <h3 style="margin: 0; font-size: 15px; font-weight: 700; color: #b91c1c; text-transform: uppercase; letter-spacing: 0.5px;">
            ${labelBugFixes}
          </h3>
        </div>
        <ul style="list-style: none; padding-left: 4px; margin: 0;">
          ${bugFixesHtml}
        </ul>
      </div>

      ${otherChangesHtml}

      <!-- Matriz Detallada de Tickets (Sección discreta al final) -->
      <div style="margin-top: 36px; padding-top: 20px; border-top: 1px dashed #cbd5e1;">
        <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px;">
          <h4 style="margin: 0; font-size: 11px; font-weight: 700; color: #64748b; text-transform: uppercase; letter-spacing: 0.5px;">
            ${labelTickets} (Trazabilidad interna)
          </h4>
          <span style="font-size: 10px; color: #94a3b8;">${options.tickets.length} tickets referenciados</span>
        </div>
        
        <table style="width: 100%; border-collapse: collapse; text-align: left; background: #fafafa; border: 1px solid #e2e8f0; border-radius: 4px; overflow: hidden; font-size: 10.5px;">
          <thead>
            <tr style="background: #f1f5f9; color: #64748b; font-size: 9.5px; text-transform: uppercase;">
              <th style="padding: 6px 10px; width: 75px;">Ticket</th>
              <th style="padding: 6px 10px;">Título / Descripción</th>
              <th style="padding: 6px 10px; text-align: center; width: 70px;">Tipo</th>
              <th style="padding: 6px 10px; text-align: right; width: 120px;">Versión</th>
            </tr>
          </thead>
          <tbody>
            ${ticketRowsHtml}
          </tbody>
        </table>
      </div>

      <!-- Footer -->
      <div style="margin-top: 36px; padding-top: 14px; border-top: 1px solid #e2e8f0; display: flex; justify-content: space-between; font-size: 10px; color: #94a3b8;">
        <div>Generado automáticamente con IA en Ticketator</div>
        <div>Confidencial • Uso Interno & Clientes</div>
      </div>
    </div>
  `);

  document.body.appendChild(container);

  try {
    const canvas = await html2canvas(container, {
      scale: 2, // Mayor resolución / nitidez
      useCORS: true,
      logging: false,
      backgroundColor: '#ffffff'
    });

    const imgData = canvas.toDataURL('image/jpeg', 0.95);
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4'
    });

    const pdfWidth = pdf.internal.pageSize.getWidth();
    const pdfHeight = pdf.internal.pageSize.getHeight();
    const imgWidth = pdfWidth;
    const imgHeight = (canvas.height * pdfWidth) / canvas.width;

    let heightLeft = imgHeight;
    let position = 0;

    // Primera página
    pdf.addImage(imgData, 'JPEG', 0, position, imgWidth, imgHeight);
    heightLeft -= pdfHeight;

    // Páginas subsiguientes si el contenido desborda una sola página A4
    while (heightLeft > 0) {
      position = heightLeft - imgHeight;
      pdf.addPage();
      pdf.addImage(imgData, 'JPEG', 0, position, imgWidth, imgHeight);
      heightLeft -= pdfHeight;
    }

    const blob = pdf.output('blob');
    return { blob, doc: pdf };
  } finally {
    document.body.removeChild(container);
  }
}

