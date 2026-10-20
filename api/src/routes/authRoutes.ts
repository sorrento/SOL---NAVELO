import { Router, Request, Response } from 'express';
import { authenticate } from '../middlewares/auth.js';
import { createApiKeyForUser, listUserApiKeys, revokeApiKey } from '../services/apiKeyService.js';
import { z } from 'zod';

const router = Router();

/**
 * GET /api/v1/auth/me
 * Obtiene el perfil actual y rol del usuario autenticado (sea vía JWT o API Key).
 */
router.get('/me', authenticate, (req: Request, res: Response) => {
  return res.json({
    user: req.user
  });
});

/**
 * GET /api/v1/auth/keys
 * Lista las API Keys activas del usuario en sesión.
 */
router.get('/keys', authenticate, async (req: Request, res: Response) => {
  try {
    const keys = await listUserApiKeys(req.user!.id);
    return res.json({ keys });
  } catch (err: any) {
    return res.status(500).json({ error: 'InternalError', message: err.message });
  }
});

const createKeySchema = z.object({
  name: z.string().optional(),
  permissions: z.array(z.string()).optional()
});

/**
 * POST /api/v1/auth/keys
 * Genera una nueva API Key personal ("On-Behalf-Of").
 * Devuelve el token en texto plano una sola vez.
 */
router.post('/keys', authenticate, async (req: Request, res: Response) => {
  try {
    const parsed = createKeySchema.parse(req.body);

    const result = await createApiKeyForUser({
      userId: req.user!.id,
      userEmail: req.user!.email,
      userName: req.user!.name,
      role: req.user!.role,
      companyName: req.user!.companyName,
      name: parsed.name || 'Personal Agent Key',
      permissions: parsed.permissions
    });

    return res.status(201).json({
      message: 'API Key generada con éxito. Guárdala en un lugar seguro, no se volverá a mostrar.',
      apiKey: result.rawKey,
      keyInfo: result.doc
    });
  } catch (err: any) {
    return res.status(400).json({ error: 'ValidationError', message: err.message });
  }
});

/**
 * DELETE /api/v1/auth/keys/:id
 * Revoca de inmediato una API Key.
 */
router.delete('/keys/:id', authenticate, async (req: Request, res: Response) => {
  try {
    const success = await revokeApiKey(req.params.id, req.user!.id);
    if (!success) {
      return res.status(404).json({ error: 'NotFound', message: 'API Key no encontrada.' });
    }
    return res.json({ message: 'API Key revocada correctamente.' });
  } catch (err: any) {
    return res.status(403).json({ error: 'Forbidden', message: err.message });
  }
});

export default router;
