import { Router, Request, Response } from 'express';
import { authenticate } from '../middlewares/auth.js';
import { getTicketById, getComments } from '../services/ticketService.js';
import { summarizeTicketText } from '../services/geminiService.js';
import { z } from 'zod';

const router = Router();
router.use(authenticate);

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
    return res.status(400).json({ error: 'Error', message: err.message });
  }
});

export default router;
