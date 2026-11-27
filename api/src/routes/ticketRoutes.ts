import { Router, Request, Response } from 'express';
import { authenticate, requireRole } from '../middlewares/auth.js';
import {
  getTickets,
  getTicketById,
  createTicket,
  updateTicket,
  getComments,
  addComment
} from '../services/ticketService.js';
import { sendPendingClientReminders } from '../services/reminderService.js';
import { sendRouteError } from '../utils/errors.js';
import { z } from 'zod';

const router = Router();

// Todas las rutas de tickets requieren autenticación (API Key o JWT)
router.use(authenticate);

/**
 * POST /api/v1/tickets/reminders/send
 * Envía recordatorios por email a clientes con tickets en espera >= 24h.
 */
router.post('/reminders/send', requireRole(['dev', 'admin']), async (_req: Request, res: Response) => {
  try {
    const result = await sendPendingClientReminders();
    return res.json({ success: true, ...result });
  } catch (err: unknown) {
    return sendRouteError(res, 'POST /api/v1/tickets/reminders/send', err);
  }
});

/**
 * GET /api/v1/tickets
 * Filtra y lista tickets según los permisos del usuario.
 */
router.get('/', async (req: Request, res: Response) => {
  try {
    const filters = {
      status: req.query.status as string,
      category: req.query.category as string,
      priority: req.query.priority as string,
      companyName: req.query.companyName as string,
      assignedDevId: req.query.assignedDevId as string,
      authorId: req.query.authorId as string,
      isArchived: req.query.isArchived === 'true' ? true : req.query.isArchived === 'false' ? false : undefined,
      search: req.query.search as string,
      limit: req.query.limit ? parseInt(req.query.limit as string, 10) : undefined,
      fields: req.query.fields
        ? (Array.isArray(req.query.fields)
            ? (req.query.fields as string[]).join(',').split(',')
            : (req.query.fields as string).split(',')
          ).map(f => f.trim()).filter(Boolean)
        : undefined
    };

    const tickets = await getTickets(req.user!, filters);
    return res.json({ count: tickets.length, tickets });
  } catch (err: unknown) {
    return sendRouteError(res, 'GET /api/v1/tickets', err);
  }
});

/**
 * GET /api/v1/tickets/:id
 * Detalle completo de un ticket.
 */
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const ticket = await getTicketById(req.user!, req.params.id);
    if (!ticket) {
      return res.status(404).json({ error: 'NotFound', message: 'Ticket no encontrado.' });
    }
    return res.json({ ticket });
  } catch (err: unknown) {
    return sendRouteError(res, 'GET /api/v1/tickets/:id', err);
  }
});

const createTicketSchema = z.object({
  title: z.string().min(3),
  description: z.string().min(5),
  category: z.enum(['bug', 'feature', 'support']).optional(),
  priority: z.enum(['normal', 'high', 'urgent']).optional(),
  companyName: z.string().optional(),
  assignedDevId: z.string().optional(),
  assignedDevName: z.string().optional(),
  videoUrl: z.string().url().optional(),
  imageUrl: z.string().url().optional()
});

/**
 * POST /api/v1/tickets
 * Crear un nuevo ticket.
 */
router.post('/', async (req: Request, res: Response) => {
  try {
    const body = createTicketSchema.parse(req.body);
    const newTicket = await createTicket(req.user!, body);
    return res.status(201).json({
      message: 'Ticket creado exitosamente.',
      ticket: newTicket
    });
  } catch (err: unknown) {
    return sendRouteError(res, 'POST /api/v1/tickets', err);
  }
});

const updateTicketSchema = z.object({
  title: z.string().min(3).optional(),
  description: z.string().min(5).optional(),
  category: z.enum(['bug', 'feature', 'support']).optional(),
  priority: z.enum(['normal', 'high', 'urgent']).optional(),
  status: z.enum(['abierto', 'en_revision', 'requiere_info', 'validar_usuario', 'resuelto', 'cerrado']).optional(),
  assignedDevId: z.string().optional(),
  assignedDevName: z.string().optional(),
  companyName: z.string().optional()
});

/**
 * PATCH /api/v1/tickets/:id
 * Actualizar atributos del ticket o cambiar estado.
 */
router.patch('/:id', async (req: Request, res: Response) => {
  try {
    const body = updateTicketSchema.parse(req.body);
    const updated = await updateTicket(req.user!, req.params.id, body);
    return res.json({
      message: 'Ticket actualizado.',
      ticket: updated
    });
  } catch (err: unknown) {
    return sendRouteError(res, 'PATCH /api/v1/tickets/:id', err);
  }
});

/**
 * GET /api/v1/tickets/:id/comments
 * Obtiene los comentarios de un ticket.
 */
router.get('/:id/comments', async (req: Request, res: Response) => {
  try {
    const comments = await getComments(req.user!, req.params.id);
    return res.json({ count: comments.length, comments });
  } catch (err: unknown) {
    return sendRouteError(res, 'GET /api/v1/tickets/:id/comments', err);
  }
});

const addCommentSchema = z.object({
  content: z.string().min(1),
  isInternal: z.boolean().optional()
});

/**
 * POST /api/v1/tickets/:id/comments
 * Añade un nuevo comentario o nota interna.
 */
router.post('/:id/comments', async (req: Request, res: Response) => {
  try {
    const body = addCommentSchema.parse(req.body);
    const comment = await addComment(req.user!, req.params.id, body);
    return res.status(201).json({
      message: 'Comentario añadido.',
      comment
    });
  } catch (err: unknown) {
    return sendRouteError(res, 'POST /api/v1/tickets/:id/comments', err);
  }
});

export default router;
