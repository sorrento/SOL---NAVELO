import React, { useState, useEffect } from 'react';
import {
  X,
  Bot,
  Copy,
  Check,
  RefreshCw,
  Terminal,
  ShieldCheck,
  ExternalLink,
  Key,
  Info
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { mcpAuthService, UserApiKeyInfo } from '../../services/mcpAuthService';

interface McpConnectModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const MCP_SSE_BASE_URL = 'https://ticketator-mcp-zlkwvwa5la-uc.a.run.app/sse';

export const McpConnectModal: React.FC<McpConnectModalProps> = ({ isOpen, onClose }) => {
  const { currentUser } = useAuth();
  const { toast } = useToast();

  const [loading, setLoading] = useState(false);
  const [keys, setKeys] = useState<UserApiKeyInfo[]>([]);
  const [rawGeneratedKey, setRawGeneratedKey] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'cursor' | 'claude' | 'antigravity'>('cursor');
  const [copiedKey, setCopiedKey] = useState(false);
  const [copiedConfig, setCopiedConfig] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    loadKeys();
  }, [isOpen]);

  const loadKeys = async () => {
    try {
      setLoading(true);
      const userKeys = await mcpAuthService.getKeys();
      setKeys(userKeys);
    } catch (err: any) {
      console.error('Error fetching API keys:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateKey = async () => {
    try {
      setLoading(true);
      const res = await mcpAuthService.createKey('Personal AI Agent');
      setRawGeneratedKey(res.apiKey);
      await loadKeys();
      toast.success('New Agent Key generated securely.', 'API Key Created');
    } catch (err: any) {
      toast.error(err.message || 'Could not generate API key.');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  const currentDisplayKey = rawGeneratedKey || (keys.length > 0 ? `${keys[0].prefix}` : null);
  const currentFullKeyForUrl = rawGeneratedKey || (keys.length > 0 ? `${keys[0].prefix}` : 'YOUR_API_KEY');
  const mcpEndpointUrl = `${MCP_SSE_BASE_URL}?apiKey=${currentFullKeyForUrl}`;

  const cursorClaudeSnippet = JSON.stringify(
    {
      mcpServers: {
        ticketator: {
          url: mcpEndpointUrl
        }
      }
    },
    null,
    2
  );

  const antigravitySnippet = cursorClaudeSnippet;

  const copyToClipboard = (text: string, setStatus: (val: boolean) => void) => {
    navigator.clipboard.writeText(text);
    setStatus(true);
    setTimeout(() => setStatus(false), 2000);
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.65)',
        backdropFilter: 'blur(4px)',
        zIndex: 9999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1.25rem',
        animation: 'fadeIn 0.15s ease-out'
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        style={{
          backgroundColor: '#ffffff',
          borderRadius: '14px',
          width: '100%',
          maxWidth: '640px',
          maxHeight: '92vh',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
          border: '1px solid #e2e8f0',
          overflow: 'hidden'
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: '1.25rem 1.5rem',
            borderBottom: '1px solid #e2e8f0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: '#f8fafc'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '8px',
                backgroundColor: '#0f172a',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <Bot size={20} strokeWidth={2} />
            </div>
            <div>
              <h2 style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                Connect AI Agent (MCP)
              </h2>
              <span style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 500 }}>
                Model Context Protocol remote integration for {currentUser?.email}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            style={{
              background: 'none',
              border: 'none',
              color: '#94a3b8',
              cursor: 'pointer',
              padding: '0.35rem',
              borderRadius: '6px',
              display: 'flex',
              alignItems: 'center'
            }}
            onMouseEnter={(e) => (e.currentTarget.style.color = '#0f172a')}
            onMouseLeave={(e) => (e.currentTarget.style.color = '#94a3b8')}
          >
            <X size={18} />
          </button>
        </div>

        {/* Content */}
        <div style={{ padding: '1.5rem', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {/* Key Section */}
          <div
            style={{
              backgroundColor: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: '10px',
              padding: '1rem 1.25rem'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Key size={15} color="#475569" />
                <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#334155' }}>
                  Personal Access Key (On-Behalf-Of)
                </span>
              </div>
              <button
                type="button"
                onClick={handleGenerateKey}
                disabled={loading}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  backgroundColor: '#ffffff',
                  color: '#0f172a',
                  border: '1px solid #cbd5e1',
                  borderRadius: '6px',
                  padding: '0.3rem 0.65rem',
                  cursor: loading ? 'not-allowed' : 'pointer'
                }}
              >
                <RefreshCw size={12} className={loading ? 'animate-spin' : ''} />
                {keys.length === 0 ? 'Generate Key' : 'Regenerate Key'}
              </button>
            </div>

            {rawGeneratedKey ? (
              <div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    backgroundColor: '#ffffff',
                    border: '1px solid #cbd5e1',
                    borderRadius: '6px',
                    padding: '0.45rem 0.75rem'
                  }}
                >
                  <code style={{ fontSize: '0.8rem', fontFamily: 'monospace', color: '#0f172a', flex: 1, wordBreak: 'break-all' }}>
                    {rawGeneratedKey}
                  </code>
                  <button
                    type="button"
                    onClick={() => copyToClipboard(rawGeneratedKey, setCopiedKey)}
                    title="Copy Key"
                    style={{
                      background: 'none',
                      border: 'none',
                      color: copiedKey ? '#16a34a' : '#64748b',
                      cursor: 'pointer',
                      padding: '0.2rem',
                      display: 'flex',
                      alignItems: 'center'
                    }}
                  >
                    {copiedKey ? <Check size={16} /> : <Copy size={16} />}
                  </button>
                </div>
                <p style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '0.35rem' }}>
                  This key will only be shown in full once. It is already embedded in the configuration below.
                </p>
              </div>
            ) : keys.length > 0 ? (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: '0.8rem', color: '#64748b', fontFamily: 'monospace' }}>
                  {keys[0].prefix} (Active)
                </span>
                <span style={{ fontSize: '0.72rem', color: '#16a34a', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                  <ShieldCheck size={13} /> Ready
                </span>
              </div>
            ) : (
              <p style={{ fontSize: '0.8rem', color: '#64748b', margin: 0 }}>
                No active key found. Click "Generate Key" to authorize your AI agent.
              </p>
            )}
          </div>

          {/* MCP Endpoint URL */}
          <div>
            <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '0.4rem' }}>
              Remote SSE Endpoint
            </label>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                backgroundColor: '#f1f5f9',
                border: '1px solid #e2e8f0',
                borderRadius: '8px',
                padding: '0.45rem 0.75rem',
                gap: '0.5rem'
              }}
            >
              <code style={{ fontSize: '0.78rem', fontFamily: 'monospace', color: '#0f172a', flex: 1, overflowX: 'auto', whiteSpace: 'nowrap' }}>
                {mcpEndpointUrl}
              </code>
              <button
                type="button"
                onClick={() => copyToClipboard(mcpEndpointUrl, setCopiedUrl)}
                title="Copy URL"
                style={{
                  background: 'none',
                  border: 'none',
                  color: copiedUrl ? '#16a34a' : '#64748b',
                  cursor: 'pointer',
                  padding: '0.2rem',
                  display: 'flex',
                  alignItems: 'center'
                }}
              >
                {copiedUrl ? <Check size={15} /> : <Copy size={15} />}
              </button>
            </div>
          </div>

          {/* IDE / Client Instructions Tabs */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
              <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#334155' }}>
                Client Setup Instructions
              </span>

              {/* Tabs */}
              <div style={{ display: 'flex', backgroundColor: '#f1f5f9', padding: '0.2rem', borderRadius: '6px', gap: '2px' }}>
                {(['cursor', 'claude', 'antigravity'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setActiveTab(tab)}
                    style={{
                      border: 'none',
                      backgroundColor: activeTab === tab ? '#ffffff' : 'transparent',
                      color: activeTab === tab ? '#0f172a' : '#64748b',
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      padding: '0.25rem 0.6rem',
                      borderRadius: '4px',
                      cursor: 'pointer',
                      boxShadow: activeTab === tab ? '0 1px 2px rgba(0,0,0,0.05)' : 'none',
                      textTransform: 'capitalize'
                    }}
                  >
                    {tab === 'antigravity' ? 'Antigravity' : tab === 'claude' ? 'Claude' : 'Cursor'}
                  </button>
                ))}
              </div>
            </div>

            {/* Instruction description */}
            <div style={{ fontSize: '0.75rem', color: '#64748b', marginBottom: '0.6rem', display: 'flex', alignItems: 'flex-start', gap: '0.4rem' }}>
              <Info size={14} color="#64748b" style={{ marginTop: '0.1rem', flexShrink: 0 }} />
              <span>
                {activeTab === 'cursor' && (
                  <>Add to <code>.cursor/mcp.json</code> or open <b>Cursor Settings → Features → MCP → Add New MCP Server</b>.</>
                )}
                {activeTab === 'claude' && (
                  <>Add to <code>claude_desktop_config.json</code> under your user AppData directory.</>
                )}
                {activeTab === 'antigravity' && (
                  <>Add to your Antigravity MCP configuration file (<code>mcp_config.json</code>).</>
                )}
              </span>
            </div>

            {/* Code Block Container */}
            <div
              style={{
                position: 'relative',
                backgroundColor: '#0f172a',
                borderRadius: '8px',
                padding: '0.85rem 1rem',
                border: '1px solid #1e293b'
              }}
            >
              <div
                style={{
                  position: 'absolute',
                  top: '0.6rem',
                  right: '0.75rem'
                }}
              >
                <button
                  type="button"
                  onClick={() => copyToClipboard(cursorClaudeSnippet, setCopiedConfig)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    backgroundColor: copiedConfig ? '#15803d' : '#1e293b',
                    color: '#ffffff',
                    border: '1px solid #334155',
                    borderRadius: '6px',
                    padding: '0.3rem 0.6rem',
                    fontSize: '0.72rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    transition: 'all 0.15s ease'
                  }}
                >
                  {copiedConfig ? <Check size={13} /> : <Copy size={13} />}
                  <span>{copiedConfig ? 'Copied' : 'Copy JSON'}</span>
                </button>
              </div>

              <pre
                style={{
                  margin: 0,
                  fontSize: '0.78rem',
                  fontFamily: 'monospace',
                  color: '#e2e8f0',
                  lineHeight: '1.45',
                  overflowX: 'auto',
                  paddingRight: '5.5rem'
                }}
              >
                {cursorClaudeSnippet}
              </pre>
            </div>
          </div>

          {/* Capabilities note */}
          <div
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: '0.6rem',
              backgroundColor: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: '8px',
              padding: '0.75rem 1rem'
            }}
          >
            <ShieldCheck size={16} color="#0284c7" style={{ marginTop: '0.1rem', flexShrink: 0 }} />
            <div style={{ fontSize: '0.75rem', color: '#475569', lineHeight: '1.4' }}>
              <b>Security & Permissions:</b> Tickets created by your assistant will automatically link to your profile (<b>{currentUser?.name || currentUser?.email}</b>) and company domain (<b>{currentUser?.companyName || 'Standard'}</b>).
            </div>
          </div>
        </div>

        {/* Footer */}
        <div
          style={{
            padding: '0.9rem 1.5rem',
            borderTop: '1px solid #e2e8f0',
            display: 'flex',
            justifyContent: 'flex-end',
            backgroundColor: '#f8fafc'
          }}
        >
          <button
            type="button"
            onClick={onClose}
            style={{
              padding: '0.45rem 1.1rem',
              fontSize: '0.8rem',
              fontWeight: 700,
              backgroundColor: '#0f172a',
              color: '#ffffff',
              border: 'none',
              borderRadius: '6px',
              cursor: 'pointer'
            }}
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
