import { db } from '../config/firebase.js';
import { Ticket, TicketComment, TicketStatus, AuthenticatedUser } from '../types/index.js';
import { HttpError } from '../utils/errors.js';

const TICKETS_COLLECTION = 'tickets';
const COMMENTS_COLLECTION = 'ticket_comments';

export interface TicketFilterOptions {
  status?: TicketStatus | string;
  category?: string;
  priority?: string;
  companyName?: string;
  assignedDevId?: string;
  authorId?: string;
  isArchived?: boolean;
  search?: string;
  limit?: number;
  fields?: string[];
}

/**
 * Listado de tickets aplicando filtros y restricciones de rol.
 */
export async function getTickets(user: AuthenticatedUser, filters: TicketFilterOptions): Promise<Partial<Ticket>[]> {
  let query: FirebaseFirestore.Query = db.collection(TICKETS_COLLECTION);

  // Si es un usuario cliente común, solo puede ver tickets creados por él o de su empresa
  if (user.role === 'user') {
    if (user.companyName) {
      query = query.where('companyName', '==', user.companyName);
    } else {
      query = query.where('authorId', '==', user.id);
    }
  }

  // Filtro de archivados (por defecto solo no archivados si no se especifica)
  if (filters.isArchived !== undefined) {
    query = query.where('isArchived', '==', filters.isArchived);
  }

  if (filters.status) {
    query = query.where('status', '==', filters.status);
  }
  if (filters.category) {
    query = query.where('category', '==', filters.category);
  }
  if (filters.priority) {
    query = query.where('priority', '==', filters.priority);
  }
  if (filters.companyName) {
    query = query.where('companyName', '==', filters.companyName);
  }
  if (filters.assignedDevId) {
    query = query.where('assignedDevId', '==', filters.assignedDevId);
  }
  if (filters.authorId && user.role !== 'user') {
    query = query.where('authorId', '==', filters.authorId);
  }

  // Límite de resultados
  const limitCount = Math.min(filters.limit || 50, 100);
  query = query.limit(limitCount);

  const snapshot = await query.get();
  let tickets = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Ticket));

  // Filtro de búsqueda textual en memoria (título o descripción) si se pasa `search`
  if (filters.search) {
    const q = filters.search.toLowerCase();
    tickets = tickets.filter(t => 
      t.title?.toLowerCase().includes(q) || 
      t.description?.toLowerCase().includes(q)
    );
  }

  // Proyección de campos si se solicita
  if (filters.fields && filters.fields.length > 0) {
    const allowedFields = new Set(['id', ...filters.fields]);
    return tickets.map(ticket => {
      const projected: Record<string, any> = {};
      for (const key of allowedFields) {
        if ((ticket as any)[key] !== undefined) {
          projected[key] = (ticket as any)[key];
        }
      }
      return projected as Partial<Ticket>;
    });
  }

  return tickets;
}

/**
 * Obtener detalle de un ticket por ID.
 */
export async function getTicketById(user: AuthenticatedUser, ticketId: string): Promise<Ticket | null> {
  const doc = await db.collection(TICKETS_COLLECTION).doc(ticketId).get();
  if (!doc.exists) return null;

  const ticket = { id: doc.id, ...doc.data() } as Ticket;

  // Validación de acceso para rol user
  if (user.role === 'user') {
    const isAuthor = ticket.authorId === user.id;
    const sameCompany = user.companyName && ticket.companyName === user.companyName;
    if (!isAuthor && !sameCompany) {
      throw new HttpError(403, 'Forbidden', 'No tienes permiso para acceder a este ticket.');
    }
  }

  return ticket;
}

/**
 * Crear un nuevo ticket garantizando la autoría del usuario/agente.
 */
export async function createTicket(user: AuthenticatedUser, data: {
  title: string;
  description: string;
  category?: Ticket['category'];
  priority?: Ticket['priority'];
  companyName?: string;
  assignedDevId?: string;
  assignedDevName?: string;
  videoUrl?: string;
  imageUrl?: string;
}): Promise<Ticket> {
  const now = new Date().toISOString();

  const newTicket: Omit<Ticket, 'id'> = {
    title: data.title,
    description: data.description,
    category: data.category || 'support',
    priority: data.priority || 'normal',
    status: 'abierto',
    waitingFor: 'dev',
    companyName: data.companyName || user.companyName || 'General',
    authorId: user.id,
    authorName: user.name + (user.isAgent ? ' (Agente IA)' : ''),
    authorEmail: user.email,
    assignedDevId: data.assignedDevId || '',
    assignedDevName: data.assignedDevName || '',
    videoUrl: data.videoUrl || '',
    imageUrl: data.imageUrl || '',
    tasks: [],
    isArchived: false,
    createdAt: now,
    updatedAt: now
  };

  const docRef = db.collection(TICKETS_COLLECTION).doc(); const ticketWithId = { id: docRef.id, ...newTicket }; await docRef.set(ticketWithId); return ticketWithId;
  
}

/**
 * Actualizar estado o propiedades de un ticket con registro de auditoría.
 */
export async function updateTicket(user: AuthenticatedUser, ticketId: string, updates: Partial<Ticket>): Promise<Ticket> {
  const current = await getTicketById(user, ticketId);
  if (!current) {
    throw new HttpError(404, 'NotFound', 'Ticket no encontrado.');
  }

  // Si es un usuario cliente, restringir campos editables y cambios de estado
  if (user.role === 'user') {
    if (updates.status && updates.status !== 'cerrado') {
      throw new HttpError(403, 'Forbidden', 'Los clientes solo pueden marcar sus tickets como cerrados.');
    }
    if (
      updates.companyName !== undefined ||
      updates.assignedDevId !== undefined ||
      updates.assignedDevName !== undefined
    ) {
      throw new HttpError(403, 'Forbidden', 'Los clientes no pueden modificar la empresa ni la asignación del ticket.');
    }
  }

  const ticketRef = db.collection(TICKETS_COLLECTION).doc(ticketId);
  const patch: Partial<Ticket> = {
    ...updates,
    updatedAt: new Date().toISOString()
  };

  await ticketRef.update(patch);

  // Si cambió el estado, registrar un comentario automático de auditoría
  if (updates.status && updates.status !== current.status) {
    await addComment(user, ticketId, {
      content: `🔄 Estado cambiado de **${current.status}** a **${updates.status}**`
    });
  }

  return { ...current, ...patch, id: ticketId };
}

/**
 * Comentarios: Obtener comentarios de un ticket.
 */
export async function getComments(user: AuthenticatedUser, ticketId: string): Promise<TicketComment[]> {
  await getTicketById(user, ticketId); // Valida acceso al ticket

  const snapshot = await db.collection(COMMENTS_COLLECTION)
    .where('ticketId', '==', ticketId)
    .get();

  let comments = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as TicketComment));

  // Si es cliente, ocultar notas internas
  if (user.role === 'user') {
    comments = comments.filter(c => !c.isInternal);
  }

  return comments.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

/**
 * Comentarios: Añadir comentario o nota interna.
 */
export async function addComment(user: AuthenticatedUser, ticketId: string, data: {
  content: string;
  isInternal?: boolean;
}): Promise<TicketComment> {
  await getTicketById(user, ticketId); // Valida acceso

  const isInternal = data.isInternal && (user.role === 'dev' || user.role === 'admin');

  const newComment: Omit<TicketComment, 'id'> = {
    ticketId,
    authorId: user.id,
    authorName: user.name + (user.isAgent ? ' (Agente IA)' : ''),
    authorEmail: user.email,
    authorRole: user.role,
    content: data.content,
    isInternal: Boolean(isInternal),
    isAgent: Boolean(user.isAgent),
    createdAt: new Date().toISOString()
  };

  const ref = await db.collection(COMMENTS_COLLECTION).add(newComment);
  return { id: ref.id, ...newComment };
}
