import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { ArrowRight, Check, Copy, Download, Paperclip, Trash2, User, ZoomIn } from 'lucide-react';
import { STATUS_CONFIG, TicketAttachment, TicketComment } from '../../types/ticket';
import { renderStatusIcon } from '../common/statusIcons';
import { getFileTypeInfo } from '../common/fileTypeBadge';
import { downloadFileCleanly } from '../../utils/fileUtils';
import { formatMarkdownArrows } from '../../utils/markdownUtils';

interface CommentItemCardProps {
  comment: TicketComment;
  currentUserId: string;
  currentUserEmail?: string;
  isDev: boolean;
  variant?: 'compact' | 'expanded';
  copiedCommentId: string | null;
  copiedImageKey: string | null;
  onCopyCommentMd: (commentId: string, mdContent: string) => void;
  onDeleteComment: (commentId: string) => void;
  onOpenLightbox: (attachments: TicketAttachment[], clickedIndex: number) => void;
  onCopyImage: (e: React.MouseEvent, key: string, imageUrl: string) => void;
}

export const CommentItemCard: React.FC<CommentItemCardProps> = ({
  comment: cmt,
  currentUserId,
  currentUserEmail,
  isDev,
  variant = 'compact',
  copiedCommentId,
  copiedImageKey,
  onCopyCommentMd,
  onDeleteComment,
  onOpenLightbox,
  onCopyImage
}) => {
  const isExpanded = variant === 'expanded';
  const isMe = cmt.authorId === currentUserId;
  const hasStatusChange = Boolean(cmt.statusChange);
  const isDevComment =
    cmt.authorRole === 'dev' &&
    ((cmt.authorEmail || '').toLowerCase().trim() === 'brain@npr.cl' ||
      (!cmt.authorEmail &&
        !cmt.authorName?.toLowerCase().includes('julio') &&
        !cmt.authorName?.toLowerCase().includes('iván') &&
        !cmt.authorName?.toLowerCase().includes('ivan')));

  const canDelete =
    isMe ||
    Boolean(currentUserEmail && cmt.authorEmail && currentUserEmail.toLowerCase() === cmt.authorEmail.toLowerCase()) ||
    isDev;

  const thumbSize = isExpanded ? '90px' : '70px';
  const keyPrefix = isExpanded ? 'exp_' : '';

  return (
    <div
      style={
        isExpanded
          ? {
              padding: '1rem 1.25rem',
              borderRadius: '10px',
              backgroundColor: '#ffffff',
              border: `1px solid ${isDevComment ? '#ddd6fe' : '#e2e8f0'}`,
              borderLeft: `4px solid ${isDevComment ? '#7c3aed' : '#0284c7'}`,
              boxShadow: '0 1px 3px rgba(0, 0, 0, 0.04)',
              width: '100%',
              boxSizing: 'border-box'
            }
          : {
              padding: '0.75rem 1rem',
              borderRadius: '8px',
              backgroundColor: isDevComment ? '#f5f3ff' : '#f8fafc',
              border: `1px solid ${isDevComment ? '#ddd6fe' : '#e2e8f0'}`,
              alignSelf: isMe ? 'flex-end' : 'flex-start',
              maxWidth: '92%',
              width: 'fit-content',
              minWidth: '260px'
            }
      }
    >
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: isExpanded ? '0.5rem' : '0.35rem', gap: isExpanded ? '8px' : '1rem', flexWrap: 'wrap' }}>
        <span style={{ fontWeight: 700, fontSize: isExpanded ? '0.85rem' : '0.8rem', color: isDevComment ? '#6d28d9' : '#0369a1', display: 'flex', alignItems: 'center', gap: isExpanded ? '6px' : '4px' }}>
          <User size={isExpanded ? 14 : 12} /> {cmt.authorName} {isMe ? '(Tú)' : ''}
          <span
            style={{
              fontSize: isExpanded ? '0.68rem' : '0.65rem',
              fontWeight: 800,
              backgroundColor: isDevComment ? '#ede9fe' : '#e0f2fe',
              color: isDevComment ? '#5b21b6' : '#0369a1',
              padding: isExpanded ? '2px 6px' : '1px 5px',
              borderRadius: isExpanded ? '4px' : '3px',
              textTransform: 'uppercase'
            }}
          >
            {isDevComment ? 'DEV' : 'USUARIO'}
          </span>
        </span>

        <div style={{ display: 'flex', alignItems: 'center', gap: isExpanded ? '10px' : '8px' }}>
          <span style={{ fontSize: isExpanded ? '0.72rem' : '0.7rem', color: '#94a3b8' }}>
            {new Date(cmt.createdAt).toLocaleDateString()} {new Date(cmt.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>

          <button
            type="button"
            onClick={() => onCopyCommentMd(cmt.id, cmt.content)}
            title="Copiar contenido Markdown del comentario"
            style={{
              background: isExpanded ? '#f1f5f9' : 'none',
              border: isExpanded ? '1px solid #e2e8f0' : 'none',
              color: copiedCommentId === cmt.id ? '#16a34a' : isExpanded ? '#64748b' : '#94a3b8',
              cursor: 'pointer',
              padding: isExpanded ? '3px 7px' : '2px 4px',
              borderRadius: '4px',
              display: 'inline-flex',
              alignItems: 'center',
              gap: isExpanded ? '4px' : '3px',
              fontSize: isExpanded ? '0.7rem' : '0.68rem',
              fontWeight: 600,
              transition: 'all 0.15s ease'
            }}
          >
            {copiedCommentId === cmt.id ? (
              <>
                <Check size={isExpanded ? 12 : 11} color="#16a34a" />
                <span>Copiado</span>
              </>
            ) : (
              <>
                <Copy size={isExpanded ? 12 : 11} />
                <span>{isExpanded ? 'Copiar MD' : 'MD'}</span>
              </>
            )}
          </button>

          {canDelete && (
            <button
              type="button"
              onClick={() => onDeleteComment(cmt.id)}
              title="Eliminar este comentario"
              style={{
                background: 'none',
                border: 'none',
                color: '#cbd5e1',
                cursor: 'pointer',
                padding: isExpanded ? '3px' : '2px 4px',
                borderRadius: '4px',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'all 0.15s ease'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.color = '#ef4444';
                if (!isExpanded) e.currentTarget.style.backgroundColor = '#fee2e2';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.color = '#cbd5e1';
                if (!isExpanded) e.currentTarget.style.backgroundColor = 'transparent';
              }}
            >
              <Trash2 size={isExpanded ? 13 : 11} />
            </button>
          )}
        </div>
      </div>

      {/* Status Change Badge */}
      {hasStatusChange && cmt.statusChange && (
        <div
          style={{
            margin: isExpanded ? '0.4rem 0 0.6rem 0' : '0.35rem 0 0.5rem 0',
            padding: isExpanded ? '0.4rem 0.75rem' : '0.35rem 0.6rem',
            backgroundColor: isExpanded ? '#f8fafc' : '#ffffff',
            border: '1px solid #ddd6fe',
            borderRadius: '6px',
            fontSize: isExpanded ? '0.78rem' : '0.75rem',
            display: 'flex',
            alignItems: 'center',
            gap: isExpanded ? '8px' : '6px',
            color: '#475569'
          }}
        >
          <span style={{ textDecoration: 'line-through', color: '#94a3b8' }}>
            {STATUS_CONFIG[cmt.statusChange.from]?.label || cmt.statusChange.from}
          </span>
          <ArrowRight size={isExpanded ? 13 : 12} color="#7c3aed" />
          <span
            style={{
              fontWeight: 700,
              color: STATUS_CONFIG[cmt.statusChange.to]?.color || '#7c3aed',
              backgroundColor: STATUS_CONFIG[cmt.statusChange.to]?.bg || '#f5f3ff',
              padding: isExpanded ? '2px 8px' : '1px 6px',
              borderRadius: '4px',
              border: `1px solid ${STATUS_CONFIG[cmt.statusChange.to]?.border || '#ddd6fe'}`,
              display: 'inline-flex',
              alignItems: 'center',
              gap: isExpanded ? '4px' : '3px'
            }}
          >
            {renderStatusIcon(cmt.statusChange.to, isExpanded ? 12 : 11)}
            {STATUS_CONFIG[cmt.statusChange.to]?.label || cmt.statusChange.to}
          </span>
        </div>
      )}

      {/* Markdown Body */}
      <div
        className="markdown-body"
        style={{
          fontSize: isExpanded ? '0.92rem' : '0.85rem',
          lineHeight: isExpanded ? '1.6' : '1.45',
          wordBreak: 'break-word',
          color: isExpanded ? '#1e293b' : undefined
        }}
      >
        <ReactMarkdown remarkPlugins={[remarkGfm]}>
          {formatMarkdownArrows(cmt.content)}
        </ReactMarkdown>
      </div>

      {/* Attachments */}
      {cmt.attachments && cmt.attachments.length > 0 && (
        <div
          style={{
            marginTop: isExpanded ? '0.8rem' : '0.6rem',
            borderTop: isExpanded ? '1px solid #f1f5f9' : '1px solid rgba(0,0,0,0.06)',
            paddingTop: isExpanded ? '0.65rem' : '0.5rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.35rem'
          }}
        >
          <div style={{ fontSize: isExpanded ? '0.74rem' : '0.7rem', fontWeight: 700, color: '#64748b', display: 'flex', alignItems: 'center', gap: '4px' }}>
            <Paperclip size={isExpanded ? 12 : 11} /> Adjuntos ({cmt.attachments.length}):
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: isExpanded ? '0.5rem' : '0.4rem' }}>
            {cmt.attachments.map((att, attIdx) => {
              const isImage = att.type.startsWith('image/');
              if (isImage) {
                const itemKey = `${keyPrefix}${cmt.id || 'cmt'}_${att.id || attIdx}`;
                const isCopied = copiedImageKey === itemKey;
                return (
                  <div
                    key={att.id || attIdx}
                    onClick={() => onOpenLightbox(cmt.attachments!, attIdx)}
                    style={{
                      width: thumbSize,
                      height: thumbSize,
                      borderRadius: isExpanded ? '8px' : '6px',
                      overflow: 'hidden',
                      border: '1px solid #cbd5e1',
                      position: 'relative',
                      cursor: 'pointer',
                      backgroundColor: '#0f172a'
                    }}
                    title="Click para ampliar"
                  >
                    <img src={att.url} alt={att.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    <div
                      style={{
                        position: 'absolute',
                        inset: 0,
                        backgroundColor: 'rgba(0,0,0,0.3)',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        padding: isExpanded ? '5px' : '4px',
                        opacity: 0,
                        transition: 'opacity 0.15s'
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.opacity = '1')}
                      onMouseLeave={(e) => (e.currentTarget.style.opacity = '0')}
                    >
                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '4px' }}>
                        <button
                          type="button"
                          onClick={(e) => onCopyImage(e, itemKey, att.url)}
                          title="Copiar imagen al portapapeles"
                          style={{
                            backgroundColor: isCopied ? 'rgba(34, 197, 94, 0.9)' : 'rgba(255, 255, 255, 0.25)',
                            color: 'white',
                            border: 'none',
                            padding: isExpanded ? '4px' : '3px',
                            borderRadius: '4px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                            transition: 'background-color 0.15s'
                          }}
                        >
                          {isCopied ? <Check size={isExpanded ? 13 : 12} /> : <Copy size={isExpanded ? 13 : 12} />}
                        </button>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', paddingBottom: '2px' }}>
                        <ZoomIn size={isExpanded ? 16 : 14} color="#ffffff" />
                      </div>
                    </div>
                  </div>
                );
              }

              const fileInfo = getFileTypeInfo(att.name, att.type);
              const FileIconComponent = fileInfo.icon;

              return (
                <button
                  key={att.id || attIdx}
                  type="button"
                  onClick={() => downloadFileCleanly(att.url, att.name)}
                  title={`Descargar ${att.name}`}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: isExpanded ? '8px' : '6px',
                    padding: isExpanded ? '0.4rem 0.8rem' : '0.3rem 0.6rem',
                    backgroundColor: fileInfo.bgLight,
                    border: `1px solid ${fileInfo.color}35`,
                    borderRadius: '6px',
                    fontSize: isExpanded ? '0.8rem' : '0.75rem',
                    color: '#1e293b',
                    cursor: 'pointer',
                    maxWidth: isExpanded ? undefined : '220px',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <FileIconComponent size={isExpanded ? 16 : 14} color={fileInfo.color} strokeWidth={2} style={{ flexShrink: 0 }} />
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: 600, fontSize: isExpanded ? '0.8rem' : '0.72rem' }}>
                    {att.name}
                  </span>
                  <Download size={isExpanded ? 13 : 11} color={fileInfo.color} style={{ flexShrink: 0, marginLeft: 'auto' }} />
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
