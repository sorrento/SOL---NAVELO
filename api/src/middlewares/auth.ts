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
      const decoded = await auth.verifyIdToken(token);

      // Obtener datos complementarios del perfil en Firestore
      let userRole: Role = 'user';
      let userName = decoded.name || decoded.email || 'Usuario';
      let companyName = '';

      const userDoc = await db.collection('users').doc(decoded.uid).get();
      if (userDoc.exists) {
        const userData = userDoc.data();
        if (userData?.role) userRole = userData.role;
        if (userData?.name) userName = userData.name;
        if (userData?.companyName) companyName = userData.companyName;
      } else {
        // Fallback para admin definido en variables
        const devAdminEmail = process.env.DEV_ADMIN_EMAIL || 'brain@npr.cl';
        if (decoded.email && decoded.email.toLowerCase() === devAdminEmail.toLowerCase()) {
          userRole = 'dev';
        }
      }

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
    console.error('[Auth Middleware] Error autenticando:', err);
    return res.status(401).json({
      error: 'Unauthorized',
      message: 'Credenciales inválidas o expiradas.'
    });
  }
}

/**
 * Middleware para exigir roles específicos (ej: requireRole(['dev', 'admin'])).
 */
export function requireRole(allowedRoles: Role[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized', message: 'No autenticado.' });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: 'Forbidden',
        message: `El rol '${req.user.role}' no tiene permisos suficientes para esta acción. Requerido: ${allowedRoles.join(', ')}.`
      });
    }

    next();
  };
}

/**
 * Middleware para exigir permisos puntuales (ej: requirePermission('tickets:write')).
 */
export function requirePermission(permission: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized', message: 'No autenticado.' });
    }

    // Admins y devs tienen bypass
    if (req.user.role === 'admin' || req.user.role === 'dev') {
      return next();
    }

    const permissions = req.user.permissions || [];
    if (!permissions.includes('*') && !permissions.includes(permission)) {
      return res.status(403).json({
        error: 'Forbidden',
        message: `Permiso insuficiente: requiere '${permission}'.`
      });
    }

    next();
  };
}
