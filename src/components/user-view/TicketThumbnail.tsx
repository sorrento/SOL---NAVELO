import React, { useState } from 'react';
import { Paperclip, Play, Video } from 'lucide-react';
import { Ticket } from '../../types/ticket';

export const TicketThumbnail: React.FC<{ ticket: Ticket }> = ({ ticket }) => {
  const [imgError, setImgError] = useState(false);

  const rawImg = ticket.imageUrl || ticket.attachments?.find((a) => a.type.startsWith('image/'))?.url;
  const hasValidImg = Boolean(rawImg && !imgError);

  if (hasValidImg && rawImg) {
    return (
      <div style={{
        width: '56px',
        height: '56px',
        borderRadius: '8px',
        overflow: 'hidden',
        flexShrink: 0,
        border: '1px solid var(--border)',
        backgroundColor: '#0f172a',
        position: 'relative',
        boxShadow: '0 2px 4px rgba(0,0,0,0.06)'
      }}>
        <img
          src={rawImg}
          alt={ticket.title}
          onError={() => setImgError(true)}
          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
        />
        {ticket.videoUrl && (
          <div style={{
            position: 'absolute',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.25)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}>
            <div style={{
              width: '18px',
              height: '18px',
              borderRadius: '50%',
              backgroundColor: 'rgba(255, 255, 255, 0.9)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#0284c7'
            }}>
              <Play size={9} style={{ marginLeft: '1px' }} />
            </div>
          </div>
        )}
      </div>
    );
  }

  if (ticket.videoUrl) {
    return (
      <div style={{
        width: '56px',
        height: '56px',
        borderRadius: '8px',
        overflow: 'hidden',
        flexShrink: 0,
        border: '1px solid #bae6fd',
        background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        color: 'white',
        gap: '2px',
        boxShadow: '0 2px 4px rgba(2, 132, 199, 0.15)'
      }}>
        <Video size={18} />
        <span style={{ fontSize: '0.6rem', fontWeight: 700, opacity: 0.95 }}>
          {ticket.clipDuration ? `${ticket.clipDuration.toFixed(0)}s` : 'CLIP'}
        </span>
      </div>
    );
  }

  if (ticket.attachments && ticket.attachments.length > 0) {
    return (
      <div style={{
        width: '56px',
        height: '56px',
        borderRadius: '8px',
        overflow: 'hidden',
        flexShrink: 0,
        border: '1px solid #e2e8f0',
        backgroundColor: '#f8fafc',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        color: '#64748b',
        gap: '2px'
      }}>
        <Paperclip size={16} color="#6366f1" />
        <span style={{ fontSize: '0.6rem', fontWeight: 600 }}>
          {ticket.attachments.length} doc{ticket.attachments.length > 1 ? 's' : ''}
        </span>
      </div>
    );
  }

  return null;
};
