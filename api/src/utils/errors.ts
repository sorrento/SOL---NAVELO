import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';

/**
 * Error HTTP controlado para propagar códigos de estado y mensajes seguros al cliente.
 */
export class HttpError extends Error {
  readonly statusCode: number;
  readonly errorCode: string;

  constructor(statusCode: number, errorCode: string, message: string) {
    super(message);
    this.name = 'HttpError';
    this.statusCode = statusCode;
    this.errorCode = errorCode;
  }
}

/**
 * Envía una respuesta HTTP estandarizada sin filtrar detalles internos en errores 5xx.
 */
export function sendRouteError(res: Response, context: string, err: unknown) {
  if (err instanceof z.ZodError) {
    return res.status(400).json({
      error: 'ValidationError',
      message: 'Payload inválido.',
      details: err.errors
    });
  }

  if (err instanceof HttpError) {
    return res.status(err.statusCode).json({
      error: err.errorCode,
      message: err.message
    });
  }

  console.error(`[API Error] ${context}:`, err);
  return res.status(500).json({
    error: 'InternalServerError',
    message: 'Error interno del servidor.'
  });
}

/**
 * Middleware global de manejo de errores de Express.
 */
export function globalErrorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  return sendRouteError(res, `${req.method} ${req.originalUrl}`, err);
}
