import { Request, Response, NextFunction } from 'express';
import { auth, db } from '../config/firebase.js';
import { validateApiKey } from '../services/apiKeyService.js';
import { AuthenticatedUser, Role } from '../types/index.js';

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

/**
 * Middleware de Autenticación Híbrida:
 * Acepta tanto X-API-Key (agentes/MCP) como Bearer JWT (frontend web).
 */
export async function authenticate(req: Request, res: Response, next: NextFunction) {
  try {
    const apiKeyHeader = req.headers['x-api-key'] as string;
    const authHeader = req.headers.authorization;

    // 1. Caso API Key (Agente / MCP / M2M)
    if (apiKeyHeader) {
      const apiKeyDoc = await validateApiKey(apiKeyHeader.trim());
      if (!apiKeyDoc) {
        return res.status(401).json({
          error: 'Unauthorized',
          message: 'API Key inválida o revocada.'
        });
      }

      req.user = {
        id: apiKeyDoc.userId,
        email: apiKeyDoc.userEmail,
        name: apiKeyDoc.userName,
        role: apiKeyDoc.role,
        companyName: apiKeyDoc.companyName,
        isAgent: true,
        apiKeyId: apiKeyDoc.id,
        permissions: apiKeyDoc.permissions
      };

      return next();
    }

    // 2. Caso Bearer JWT (Firebase Auth)
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.split('Bearer ')[1].trim();
      let decoded;
      try {
        decoded = await auth.verifyIdToken(token);
      } catch (tokenErr: any) {
        console.error('[Auth Middleware] Token inválido o expirado:', tokenErr);
        return res.status(401).json({
          error: 'Unauthorized',
          message: 'Credenciales inválidas o expiradas.'
        });
      }

      // Obtener datos complementarios del perfil en Firestore
      let userDoc;
      try {
        userDoc = await db.collection('users').doc(decoded.uid).get();
      } catch (dbErr: any) {
        console.error('[Auth Middleware] Error consultando perfil en Firestore:', dbErr);
        return res.status(503).json({
          error: 'Service Unavailable',
          message: 'No se pudo verificar el perfil de usuario en la base de datos.'
        });
      }

      if (!userDoc.exists) {
        return res.status(403).json({
          error: 'Forbidden',
          message: 'Usuario no registrado en el sistema.'
        });
      }

      const userData = userDoc.data();
      if (userData?.status !== 'approved') {
        return res.status(403).json({
          error: 'Forbidden',
          message: 'Tu cuenta aún no ha sido aprobada o se encuentra deshabilitada.'
        });
      }

      const userRole: Role = userData?.role || 'user';
      const userName = userData?.name || decoded.name || decoded.email || 'Usuario';
      const companyName = userData?.companyName || '';

      req.user = {
        id: decoded.uid,
        email: decoded.email || '',
        name: userName,
        role: userRole,
        companyName,
        isAgent: false
      };

      return next();
    }

    return res.status(401).json({
      error: 'Unauthorized',
      message: 'Falta cabecera de autenticación (X-API-Key o Authorization Bearer).'
    });
  } catch (err: any) {
    console.error('[Auth Middleware] Error inesperado autenticando:', err);
    return res.status(500).json({
      error: 'Internal Server Error',
      message: 'Error interno al procesar la autenticación.'
    });
  }
}

/**
 * Middleware de autorización por rol.
 */
export function requireRole(allowedRoles: Role[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'Autenticación requerida.'
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'No tienes permisos suficientes para realizar esta acción.'
      });
    }

    return next();
  };
}
