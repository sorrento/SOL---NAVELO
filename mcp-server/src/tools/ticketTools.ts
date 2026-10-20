import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema
} from '@modelcontextprotocol/sdk/types.js';
import { TicketatorApiClient } from '../client/apiClient.js';

export function registerTicketatorTools(server: Server, getClient: (apiKey?: string) => TicketatorApiClient) {
  server.setRequestHandler(ListToolsRequestSchema, async () => {
    return {
      tools: [
        {
          name: 'get_my_profile',
          description: 'Obtiene el perfil y rol del usuario vinculado a la API Key actual (On-Behalf-Of).',
          inputSchema: {
            type: 'object',
            properties: {}
          }
        },
        {
          name: 'list_tickets',
          description: 'Lista y busca tickets en Ticketator respetando los permisos del usuario.',
          inputSchema: {
            type: 'object',
            properties: {
              status: {
                type: 'string',
                description: 'Filtrar por estado: abierto, en_revision, requiere_info, validar_usuario, resuelto, cerrado'
              },
              priority: {
                type: 'string',
                description: 'Filtrar por prioridad: normal, high, urgent'
              },
              category: {
                type: 'string',
                description: 'Filtrar por categoría: bug, feature, support'
              },
              companyName: {
                type: 'string',
                description: 'Filtrar por empresa o proyecto'
              },
              search: {
                type: 'string',
                description: 'Búsqueda por texto libre en título o descripción'
              },
              limit: {
                type: 'number',
                description: 'Cantidad máxima de tickets a devolver (máx 100)'
              },
              fields: {
                type: 'array',
                items: { type: 'string' },
                description: 'Lista de campos específicos a retornar (proyección), ej: ["id", "title", "companyName", "status", "priority"]. Si se omite, retorna los campos compactos para máxima velocidad.'
              }
            }
          }
        },
        {
          name: 'get_ticket_details',
          description: 'Obtiene el detalle completo de un ticket por su ID.',
          inputSchema: {
            type: 'object',
            properties: {
              ticketId: {
                type: 'string',
                description: 'ID del ticket en Firestore'
              }
            },
            required: ['ticketId']
          }
        },
        {
          name: 'create_ticket',
          description: 'Crea un nuevo ticket en Ticketator en nombre del usuario autenticado.',
          inputSchema: {
            type: 'object',
            properties: {
              title: {
                type: 'string',
                description: 'Título conciso del ticket'
              },
              description: {
                type: 'string',
                description: 'Descripción detallada del problema o requerimiento'
              },
              category: {
                type: 'string',
                enum: ['bug', 'feature', 'support'],
                description: 'Categoría del ticket'
              },
              priority: {
                type: 'string',
                enum: ['normal', 'high', 'urgent'],
                description: 'Nivel de prioridad'
              },
              companyName: {
                type: 'string',
                description: 'Nombre de la empresa o cliente asociado'
              }
            },
            required: ['title', 'description']
          }
        },
        {
          name: 'update_ticket_status',
          description: 'Actualiza el estado de un ticket (ej. abierto -> en_revision -> resuelto).',
          inputSchema: {
            type: 'object',
            properties: {
              ticketId: {
                type: 'string',
                description: 'ID del ticket a actualizar'
              },
              status: {
                type: 'string',
                enum: ['abierto', 'en_revision', 'requiere_info', 'validar_usuario', 'resuelto', 'cerrado'],
                description: 'Nuevo estado del ticket'
              }
            },
            required: ['ticketId', 'status']
          }
        },
        {
          name: 'add_ticket_comment',
          description: 'Añade un comentario o nota interna en un ticket.',
          inputSchema: {
            type: 'object',
            properties: {
              ticketId: {
                type: 'string',
                description: 'ID del ticket'
              },
              content: {
                type: 'string',
                description: 'Texto del comentario (soporta Markdown)'
              },
              isInternal: {
                type: 'boolean',
                description: 'Si es true, se registra como nota interna solo visible para devs/admin'
              }
            },
            required: ['ticketId', 'content']
          }
        },
        {
          name: 'summarize_ticket_ai',
          description: 'Pide a la IA (Gemini) un resumen ejecutivo y los últimos avances del ticket.',
          inputSchema: {
            type: 'object',
            properties: {
              ticketId: {
                type: 'string',
                description: 'ID del ticket a resumir'
              }
            },
            required: ['ticketId']
          }
        }
      ]
    };
  });

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;
    const client = getClient();

    try {
      switch (name) {
        case 'get_my_profile': {
          const res = await client.getMe();
          return {
            content: [{ type: 'text', text: JSON.stringify(res, null, 2) }]
          };
        }

        case 'list_tickets': {
          const listArgs = { ...(args as any) };
          // Si no se solicitan campos específicos, proyectamos los campos más relevantes
          // para evitar salidas de texto gigantescas (attachments, transcripciones) y truncamiento
          if (!listArgs.fields) {
            listArgs.fields = ['id', 'title', 'status', 'priority', 'category', 'companyName', 'authorName', 'assignedDevName', 'createdAt', 'updatedAt'];
          }
          const res = await client.listTickets(listArgs);
          return {
            content: [{ type: 'text', text: JSON.stringify(res, null, 2) }]
          };
        }

        case 'get_ticket_details': {
          const { ticketId } = args as { ticketId: string };
          const res = await client.getTicket(ticketId);
          const comments = await client.getComments(ticketId);
          return {
            content: [{
              type: 'text',
              text: JSON.stringify({ ...res, ...comments }, null, 2)
            }]
          };
        }

        case 'create_ticket': {
          const res = await client.createTicket(args as any);
          return {
            content: [{ type: 'text', text: JSON.stringify(res, null, 2) }]
          };
        }

        case 'update_ticket_status': {
          const { ticketId, status } = args as { ticketId: string; status: any };
          const res = await client.updateTicket(ticketId, { status });
          return {
            content: [{ type: 'text', text: JSON.stringify(res, null, 2) }]
          };
        }

        case 'add_ticket_comment': {
          const { ticketId, content, isInternal } = args as { ticketId: string; content: string; isInternal?: boolean };
          const res = await client.addComment(ticketId, { content, isInternal });
          return {
            content: [{ type: 'text', text: JSON.stringify(res, null, 2) }]
          };
        }

        case 'summarize_ticket_ai': {
          const { ticketId } = args as { ticketId: string };
          const res = await client.summarizeTicket(ticketId);
          return {
            content: [{ type: 'text', text: JSON.stringify(res, null, 2) }]
          };
        }

        default:
          throw new Error(`Herramienta no reconocida: ${name}`);
      }
    } catch (err: any) {
      return {
        isError: true,
        content: [{ type: 'text', text: `Error ejecutando ${name}: ${err.message}` }]
      };
    }
  });
}
