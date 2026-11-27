import { Router, Request, Response } from 'express';
import { authenticate, requireRole } from '../middlewares/auth.js';
import { getTicketById, getComments } from '../services/ticketService.js';
import {
  generateChecklistWithGemini,
  generateReleaseNotesWithGemini,
  summarizeTicketText
} from '../services/geminiService.js';
import { processTicketAndEnrich } from '../services/ticketEnrichService.js';
import { sendRouteError } from '../utils/errors.js';
import { z } from 'zod';

const router = Router();
router.use(authenticate);

function handleRouteError(res: Response, routeLabel: string, err: unknown) {
  return sendRouteError(res, `AI Routes - ${routeLabel}`, err);
}

const summarizeSchema = z.object({
  ticketId: z.string().min(1)
});

/**
 * POST /api/v1/ai/summarize-ticket
 * Genera un resumen ejecutivo del ticket y su hilo de comentarios.
 */
router.post('/summarize-ticket', async (req: Request, res: Response) => {
  try {
    const { ticketId } = summarizeSchema.parse(req.body);
    const ticket = await getTicketById(req.user!, ticketId);
    if (!ticket) {
      return res.status(404).json({ error: 'NotFound', message: 'Ticket no encontrado.' });
    }

    const comments = await getComments(req.user!, ticketId);
    const commentTexts = comments.map(c => `${c.authorName} (${c.createdAt}): ${c.content}`);

    const summary = await summarizeTicketText(ticket.title, ticket.description, commentTexts);

    return res.json({
      ticketId,
      summary
    });
  } catch (err: any) {
    return handleRouteError(res, 'POST /summarize-ticket', err);
  }
});

const processTicketSchema = z.object({
  ticketId: z.string().min(1),
  ticketData: z.record(z.any()).optional()
});

/**
 * POST /api/v1/ai/process-ticket
 * Enriquece un ticket recién creado con Gemini y envía la notificación inicial.
 */
router.post('/process-ticket', async (req: Request, res: Response) => {
  try {
    const { ticketId } = processTicketSchema.parse(req.body);
    const ticket = await getTicketById(req.user!, ticketId);
    if (!ticket) {
      return res.status(404).json({ error: 'NotFound', message: 'Ticket no encontrado.' });
    }
    const result = await processTicketAndEnrich(ticketId, ticket);
    return res.json({ success: true, ...result });
  } catch (err: unknown) {
    return handleRouteError(res, 'POST /process-ticket', err);
  }
});

const releaseNotesSchema = z.object({
  projectName: z.string().min(1),
  fromVersion: z.string().min(1),
  toVersion: z.string().min(1),
  language: z.string().optional(),
  tickets: z.array(
    z.object({
      id: z.string().min(1),
      title: z.string(),
      category: z.string().optional(),
      description: z.string().optional(),
      deployVersion: z.string().optional()
    })
  )
});

/**
 * POST /api/v1/ai/release-notes
 * Genera notas de release estructuradas con Gemini.
 */
router.post('/release-notes', requireRole(['dev', 'admin']), async (req: Request, res: Response) => {
  try {
    const body = releaseNotesSchema.parse(req.body);
    const result = await generateReleaseNotesWithGemini({
      projectName: body.projectName,
      fromVersion: body.fromVersion,
      toVersion: body.toVersion,
      language: body.language || 'es',
      tickets: body.tickets
    });
    return res.json({ success: true, ...result });
  } catch (err: any) {
    return handleRouteError(res, 'POST /release-notes', err);
  }
});

const checklistSchema = z.object({
  description: z.string().trim().min(1)
});

/**
 * POST /api/v1/ai/checklist
 * Genera un listado de tareas técnicas a partir de la descripción de un ticket.
 */
router.post('/checklist', requireRole(['dev', 'admin']), async (req: Request, res: Response) => {
  try {
    const { description } = checklistSchema.parse(req.body);
    const tasks = await generateChecklistWithGemini(description);
    return res.json({ success: true, tasks });
  } catch (err: any) {
    return handleRouteError(res, 'POST /checklist', err);
  }
});

export default router;
