import crypto from 'crypto';
import { db } from '../config/firebase.js';
import { ApiKeyDoc, AuthenticatedUser, Role } from '../types/index.js';
import { HttpError } from '../utils/errors.js';

const API_KEYS_COLLECTION = 'api_keys';

/**
 * Genera un hash seguro SHA-256 para guardar en base de datos.
 */
export function hashApiKey(rawKey: string): string {
  return crypto.createHash('sha256').update(rawKey).digest('hex');
}

/**
 * Genera una nueva API Key para un usuario específico (On-behalf-of).
 * Retorna el secret sin hashear para mostrarlo una sola vez al usuario.
 */
export async function createApiKeyForUser(params: {
  userId: string;
  userEmail: string;
  userName: string;
  role: Role;
  companyName?: string;
  name?: string;
  permissions?: string[];
}): Promise<{ rawKey: string; doc: ApiKeyDoc }> {
  const randomBytes = crypto.randomBytes(24).toString('hex');
  const userPrefix = params.userName.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8);
  const rawKey = `tk_${userPrefix}_${randomBytes}`;
  const keyHash = hashApiKey(rawKey);
  const prefix = rawKey.slice(0, 15) + '...';

  const defaultPermissions = params.role === 'dev' || params.role === 'admin'
    ? ['*']
    : ['tickets:read', 'tickets:write', 'comments:create'];

  const now = new Date().toISOString();

  const docData: Omit<ApiKeyDoc, 'id'> = {
    keyHash,
    prefix,
    userId: params.userId,
    userEmail: params.userEmail,
    userName: params.userName,
    role: params.role,
    companyName: params.companyName || '',
    permissions: params.permissions || defaultPermissions,
    isActive: true,
    name: params.name || 'Personal Agent Key',
    createdAt: now
  };

  const ref = await db.collection(API_KEYS_COLLECTION).add(docData);

  return {
    rawKey,
    doc: {
      id: ref.id,
      ...docData
    }
  };
}

/**
 * Valida una API Key cruda y actualiza su fecha de último uso.
 */
export async function validateApiKey(rawKey: string): Promise<ApiKeyDoc | null> {
  const keyHash = hashApiKey(rawKey);
  const snapshot = await db.collection(API_KEYS_COLLECTION)
    .where('keyHash', '==', keyHash)
    .where('isActive', '==', true)
    .limit(1)
    .get();

  if (snapshot.empty) {
    return null;
  }

  const docSnap = snapshot.docs[0];
  const data = docSnap.data() as Omit<ApiKeyDoc, 'id'>;

  // Actualizar último uso sin bloquear
  docSnap.ref.update({
    lastUsedAt: new Date().toISOString()
  }).catch(err => console.warn('[ApiKeyService] Error actualizando lastUsedAt:', err));

  return {
    id: docSnap.id,
    ...data
  };
}

/**
 * Lista las API Keys activas asociadas a un usuario (sin revelar los hashes completos).
 */
export async function listUserApiKeys(userId: string): Promise<Array<Omit<ApiKeyDoc, 'keyHash'>>> {
  const snapshot = await db.collection(API_KEYS_COLLECTION)
    .where('userId', '==', userId)
    .where('isActive', '==', true)
    .get();

  return snapshot.docs.map(doc => {
    const data = doc.data() as ApiKeyDoc;
    return {
      id: doc.id,
      prefix: data.prefix,
      userId: data.userId,
      userEmail: data.userEmail,
      userName: data.userName,
      role: data.role,
      companyName: data.companyName,
      permissions: data.permissions,
      isActive: data.isActive,
      name: data.name,
      createdAt: data.createdAt,
      lastUsedAt: data.lastUsedAt
    };
  });
}

/**
 * Revoca (desactiva) una API Key por ID.
 */
export async function revokeApiKey(keyId: string, currentUser: AuthenticatedUser): Promise<boolean> {
  const ref = db.collection(API_KEYS_COLLECTION).doc(keyId);
  const doc = await ref.get();

  if (!doc.exists) return false;

  const data = doc.data() as ApiKeyDoc;
  if (data.userId !== currentUser.id && currentUser.role !== 'dev' && currentUser.role !== 'admin') {
    throw new HttpError(403, 'Forbidden', 'No autorizado para revocar esta clave.');
  }

  await ref.update({ isActive: false });
  return true;
}
