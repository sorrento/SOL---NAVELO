import { auth } from '../config/firebase';

const API_BASE_URL = 'https://ticketator-api-zlkwvwa5la-uc.a.run.app/api/v1';

export interface UserApiKeyInfo {
  id: string;
  name: string;
  prefix: string;
  permissions: string[];
  createdAt: string;
  lastUsedAt?: string;
}

export const mcpAuthService = {
  /**
   * Retrieves the current user's active API keys.
   */
  async getKeys(): Promise<UserApiKeyInfo[]> {
    const user = auth.currentUser;
    if (!user) throw new Error('User is not authenticated');

    const token = await user.getIdToken();
    const res = await fetch(`${API_BASE_URL}/auth/keys`, {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({ message: res.statusText }));
      throw new Error(err.message || 'Failed to fetch API keys');
    }

    const data = await res.json();
    return data.keys || [];
  },

  /**
   * Generates a new personal API key for the authenticated user.
   */
  async createKey(name = 'Personal AI Agent'): Promise<{ apiKey: string; keyInfo: UserApiKeyInfo }> {
    const user = auth.currentUser;
    if (!user) throw new Error('User is not authenticated');

    const token = await user.getIdToken();
    const res = await fetch(`${API_BASE_URL}/auth/keys`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ name })
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({ message: res.statusText }));
      throw new Error(err.message || 'Failed to create API key');
    }

    const data = await res.json();
    return {
      apiKey: data.apiKey,
      keyInfo: data.keyInfo
    };
  },

  /**
   * Revokes an existing API key.
   */
  async revokeKey(keyId: string): Promise<void> {
    const user = auth.currentUser;
    if (!user) throw new Error('User is not authenticated');

    const token = await user.getIdToken();
    const res = await fetch(`${API_BASE_URL}/auth/keys/${keyId}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${token}`
      }
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({ message: res.statusText }));
      throw new Error(err.message || 'Failed to revoke API key');
    }
  }
};
