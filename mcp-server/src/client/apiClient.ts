import dotenv from 'dotenv';
dotenv.config();

export interface ApiClientConfig {
  baseUrl: string;
  apiKey: string;
}

export class TicketatorApiClient {
  private baseUrl: string;
  private apiKey: string;

  constructor(config?: Partial<ApiClientConfig>) {
    this.baseUrl = (config?.baseUrl || process.env.TICKETATOR_API_URL || 'http://localhost:4000/api/v1').replace(/\/$/, '');
    this.apiKey = config?.apiKey || process.env.TICKETATOR_API_KEY || '';
  }

  private async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const url = `${this.baseUrl}${endpoint}`;
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-API-Key': this.apiKey,
      ...(options.headers as Record<string, string> || {})
    };

    const res = await fetch(url, {
      ...options,
      headers
    });

    if (!res.ok) {
      let errBody: any;
      try {
        errBody = await res.json();
      } catch {
        errBody = { message: await res.text() };
      }
      throw new Error(`[API Error ${res.status}] ${errBody.message || res.statusText}`);
    }

    return res.json() as Promise<T>;
  }

  // --- Auth / Me ---
  async getMe() {
    return this.request<{ user: any }>('/auth/me');
  }

  // --- Tickets ---
  async listTickets(params: {
    status?: string;
    category?: string;
    priority?: string;
    companyName?: string;
    assignedDevId?: string;
    search?: string;
    limit?: number;
    fields?: string[] | string;
  } = {}) {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        if (key === 'fields' && Array.isArray(value)) {
          query.append(key, value.join(','));
        } else {
          query.append(key, String(value));
        }
      }
    });

    const queryString = query.toString() ? `?${query.toString()}` : '';
    return this.request<{ count: number; tickets: any[] }>(`/tickets${queryString}`);
  }

  async getTicket(id: string) {
    return this.request<{ ticket: any }>(`/tickets/${id}`);
  }

  async createTicket(ticketData: {
    title: string;
    description: string;
    category?: 'bug' | 'feature' | 'support';
    priority?: 'normal' | 'high' | 'urgent';
    companyName?: string;
    assignedDevId?: string;
  }) {
    return this.request<{ message: string; ticket: any }>('/tickets', {
      method: 'POST',
      body: JSON.stringify(ticketData)
    });
  }

  async updateTicket(id: string, updates: {
    title?: string;
    description?: string;
    status?: 'abierto' | 'en_revision' | 'requiere_info' | 'validar_usuario' | 'resuelto' | 'cerrado';
    priority?: 'normal' | 'high' | 'urgent';
    category?: 'bug' | 'feature' | 'support';
    assignedDevId?: string;
    assignedDevName?: string;
  }) {
    return this.request<{ message: string; ticket: any }>(`/tickets/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(updates)
    });
  }

  // --- Comments ---
  async getComments(ticketId: string) {
    return this.request<{ count: number; comments: any[] }>(`/tickets/${ticketId}/comments`);
  }

  async addComment(ticketId: string, data: { content: string; isInternal?: boolean }) {
    return this.request<{ message: string; comment: any }>(`/tickets/${ticketId}/comments`, {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  // --- AI ---
  async summarizeTicket(ticketId: string) {
    return this.request<{ ticketId: string; summary: string }>('/ai/summarize-ticket', {
      method: 'POST',
      body: JSON.stringify({ ticketId })
    });
  }
}
