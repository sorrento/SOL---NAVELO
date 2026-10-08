import React, { useState } from 'react';
import {
  Building2,
  Plus,
  Clock,
  Mail,
  ChevronRight,
  Edit2,
  Calendar,
  History,
  AlertTriangle,
  CheckCircle2,
  Search
} from 'lucide-react';
import { EmailerClient } from '../../types/emailer';

interface ClientSelectorDrawerProps {
  clients: EmailerClient[];
  selectedClient: EmailerClient | null;
  onSelectClient: (client: EmailerClient) => void;
  onOpenNewClientModal: () => void;
  onEditClient: (client: EmailerClient) => void;
}

export const ClientSelectorDrawer: React.FC<ClientSelectorDrawerProps> = ({
  clients,
  selectedClient,
  onSelectClient,
  onOpenNewClientModal,
  onEditClient
}) => {
  const [searchTerm, setSearchTerm] = useState('');

  const filteredClients = clients.filter((c) => {
    if (!searchTerm.trim()) return true;
    const term = searchTerm.toLowerCase();
    return (
      c.companyName.toLowerCase().includes(term) ||
      c.clientName.toLowerCase().includes(term) ||
      c.recipientEmails.some((e) => e.toLowerCase().includes(term))
    );
  });

  const getDaysAgo = (dateStr?: string) => {
    if (!dateStr) return null;
    const past = new Date(dateStr).getTime();
    const now = new Date().getTime();
    const diffDays = Math.floor((now - past) / (1000 * 60 * 60 * 24));
    return diffDays;
  };

  return (
    <div style={{
      backgroundColor: '#ffffff',
      borderRadius: '12px',
      border: '1px solid #e2e8f0',
      display: 'flex',
      flexDirection: 'column',
      height: '100%',
      minHeight: '650px',
      overflow: 'hidden',
      boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.05)'
    }}>
      {/* Top Header */}
      <div style={{
        padding: '1rem',
        borderBottom: '1px solid #f1f5f9',
        backgroundColor: '#f8fafc',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center'
      }}>
        <div>
          <h3 style={{ fontSize: '0.95rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
            Empresas / Clientes
          </h3>
          <span style={{ fontSize: '0.72rem', color: '#64748b' }}>
            {clients.length} registrados
          </span>
        </div>

        <button
          type="button"
          onClick={onOpenNewClientModal}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '4px',
            backgroundColor: '#0284c7',
            color: '#ffffff',
            border: 'none',
            borderRadius: '6px',
            padding: '0.35rem 0.65rem',
            fontSize: '0.75rem',
            fontWeight: 700,
            cursor: 'pointer'
          }}
        >
          <Plus size={14} /> Nueva Empresa
        </button>
      </div>

      {/* Search Filter */}
      <div style={{ padding: '0.65rem 1rem', borderBottom: '1px solid #f1f5f9' }}>
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          backgroundColor: '#f8fafc',
          border: '1px solid #e2e8f0',
          borderRadius: '6px',
          padding: '0.35rem 0.6rem'
        }}>
          <Search size={14} color="#94a3b8" />
          <input
            type="text"
            placeholder="Buscar empresa o cliente..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{
              border: 'none',
              background: 'transparent',
              fontSize: '0.8rem',
              outline: 'none',
              width: '100%',
              color: '#334155'
            }}
          />
        </div>
      </div>

      {/* Client List */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '0.5rem' }}>
        {filteredClients.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '2rem 1rem', color: '#94a3b8' }}>
            <Building2 size={32} style={{ margin: '0 auto 0.5rem', opacity: 0.5 }} />
            <p style={{ fontSize: '0.8rem', margin: 0 }}>
              {searchTerm ? 'No se encontraron resultados' : 'No hay empresas registradas aún'}
            </p>
          </div>
        ) : (
          filteredClients.map((client) => {
            const isSelected = selectedClient?.id === client.id;
            const daysAgo = getDaysAgo(client.lastReportSentAt);

            let statusBadge = (
              <span style={{ fontSize: '0.68rem', color: '#94a3b8', display: 'flex', alignItems: 'center', gap: '3px' }}>
                <Clock size={11} /> Sin envíos registrados
              </span>
            );

            if (daysAgo !== null) {
              if (daysAgo >= 7) {
                statusBadge = (
                  <span style={{
                    fontSize: '0.68rem',
                    fontWeight: 700,
                    color: '#b91c1c',
                    backgroundColor: '#fee2e2',
                    padding: '2px 6px',
                    borderRadius: '4px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '3px'
                  }}>
                    <AlertTriangle size={11} /> Hace {daysAgo} días (Toca reporte)
                  </span>
                );
              } else if (daysAgo === 0) {
                statusBadge = (
                  <span style={{
                    fontSize: '0.68rem',
                    fontWeight: 700,
                    color: '#15803d',
                    backgroundColor: '#dcfce7',
                    padding: '2px 6px',
                    borderRadius: '4px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '3px'
                  }}>
                    <CheckCircle2 size={11} /> Enviado hoy
                  </span>
                );
              } else {
                statusBadge = (
                  <span style={{
                    fontSize: '0.68rem',
                    fontWeight: 600,
                    color: '#0369a1',
                    backgroundColor: '#e0f2fe',
                    padding: '2px 6px',
                    borderRadius: '4px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '3px'
                  }}>
                    <Clock size={11} /> Hace {daysAgo} días
                  </span>
                );
              }
            }

            return (
              <div
                key={client.id}
                onClick={() => onSelectClient(client)}
                style={{
                  padding: '0.75rem',
                  borderRadius: '8px',
                  marginBottom: '0.4rem',
                  cursor: 'pointer',
                  backgroundColor: isSelected ? '#f0f9ff' : '#ffffff',
                  border: isSelected ? '1px solid #0284c7' : '1px solid #f1f5f9',
                  transition: 'all 0.15s ease',
                  position: 'relative'
                }}
                onMouseEnter={(e) => {
                  if (!isSelected) e.currentTarget.style.backgroundColor = '#f8fafc';
                }}
                onMouseLeave={(e) => {
                  if (!isSelected) e.currentTarget.style.backgroundColor = '#ffffff';
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                    <span style={{ fontSize: '0.85rem', fontWeight: 800, color: isSelected ? '#0284c7' : '#0f172a' }}>
                      {client.companyName}
                    </span>
                    <span style={{ fontSize: '0.74rem', color: '#64748b' }}>
                      {client.clientName}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onEditClient(client);
                    }}
                    title="Editar datos de empresa"
                    style={{
                      background: 'none',
                      border: 'none',
                      color: '#94a3b8',
                      cursor: 'pointer',
                      padding: '2px'
                    }}
                  >
                    <Edit2 size={13} />
                  </button>
                </div>

                <div style={{ marginTop: '0.5rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  {statusBadge}
                  <ChevronRight size={14} color={isSelected ? '#0284c7' : '#cbd5e1'} />
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
