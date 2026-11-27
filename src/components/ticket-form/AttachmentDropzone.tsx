import React, { useRef, useEffect } from 'react';
import { Paperclip, Download } from 'lucide-react';
import { AttachedItem } from './types';
import { getFileTypeInfo } from '../common/fileTypeBadge';

interface AttachmentDropzoneProps {
  attachments: AttachedItem[];
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  onAddFiles: (files: FileList | File[]) => void;
  onRemoveAttachment: (id: string) => void;
  onOpenLightbox: (index: number) => void;
}

export const AttachmentDropzone: React.FC<AttachmentDropzoneProps> = ({
  attachments,
  fileInputRef,
  onAddFiles,
  onRemoveAttachment,
  onOpenLightbox
}) => {
  const [isDraggingOver, setIsDraggingOver] = React.useState(false);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
      <input
        type="file"
        ref={fileInputRef}
        multiple
        style={{ display: 'none' }}
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            onAddFiles(e.target.files);
          }
          e.target.value = '';
        }}
      />

      <div
        onDragOver={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setIsDraggingOver(true);
        }}
        onDragEnter={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setIsDraggingOver(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setIsDraggingOver(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setIsDraggingOver(false);
          if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
            onAddFiles(e.dataTransfer.files);
          }
        }}
        onClick={() => fileInputRef.current?.click()}
        style={{
          border: '2px dashed #94a3b8',
          borderRadius: '10px',
          padding: '0.9rem',
          textAlign: 'center',
          backgroundColor: isDraggingOver ? '#e0f2fe' : '#f8fafc',
          borderColor: isDraggingOver ? 'var(--primary)' : '#cbd5e1',
          cursor: 'pointer',
          transition: 'all 0.15s ease',
          userSelect: 'none'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem', color: 'var(--primary)', fontWeight: 700, fontSize: '0.85rem' }}>
          <Paperclip size={16} /> Drag & drop files / screenshots here or click
        </div>
        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
          Supports multiple images, clipboard paste with <kbd style={{ background: '#e2e8f0', padding: '0.1rem 0.35rem', borderRadius: '4px', fontSize: '0.7rem' }}>Ctrl+V</kbd>, PDFs or logs · Máx. 100 MB por archivo (si pesa más, usa un enlace a Google Drive)
        </div>
      </div>

      {/* Grid of attachments */}
      {attachments.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))', gap: '0.5rem', marginTop: '0.25rem' }}>
          {attachments.map((att) => {
            const isImage = att.type.startsWith('image/') || !!att.previewUrl;
            const imgAttachments = attachments
              .filter(a => a.type.startsWith('image/') || !!a.previewUrl)
              .map(a => ({ url: a.previewUrl, name: a.name, size: a.size }));
            const imgIndex = isImage ? imgAttachments.findIndex(a => a.url === att.previewUrl) : -1;

            if (isImage) {
              return (
                <div
                  key={att.id}
                  onClick={() => {
                    if (imgIndex !== -1) onOpenLightbox(imgIndex);
                  }}
                  style={{
                    position: 'relative',
                    width: '100%',
                    aspectRatio: '1 / 1',
                    borderRadius: '8px',
                    overflow: 'hidden',
                    cursor: 'pointer',
                    border: '1px solid var(--border)',
                    backgroundColor: '#0f172a'
                  }}
                >
                  <img
                    src={att.previewUrl}
                    alt={att.name}
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'cover',
                      display: 'block',
                      transition: 'transform 0.25s ease'
                    }}
                  />

                  {/* Remove button */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onRemoveAttachment(att.id);
                    }}
                    title="Remove file"
                    style={{
                      position: 'absolute',
                      top: '4px',
                      right: '4px',
                      backgroundColor: 'rgba(239, 68, 68, 0.9)',
                      color: 'white',
                      border: 'none',
                      borderRadius: '50%',
                      width: '20px',
                      height: '20px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      zIndex: 3,
                      fontSize: '11px',
                      lineHeight: 1
                    }}
                  >
                    ✕
                  </button>

                  {/* Hover Overlay */}
                  <div
                    style={{
                      position: 'absolute',
                      inset: 0,
                      backgroundColor: 'rgba(15, 23, 42, 0.7)',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      padding: '0.4rem',
                      opacity: 0,
                      transition: 'opacity 0.2s ease',
                      color: 'white',
                      zIndex: 2
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.opacity = '1';
                      const img = e.currentTarget.previousElementSibling?.previousElementSibling as HTMLElement;
                      if (img) img.style.transform = 'scale(1.05)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.opacity = '0';
                      const img = e.currentTarget.previousElementSibling?.previousElementSibling as HTMLElement;
                      if (img) img.style.transform = 'scale(1)';
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
                      <a
                        href={att.previewUrl}
                        download={att.name}
                        target="_blank"
                        rel="noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        title="Download image"
                        style={{
                          backgroundColor: 'rgba(255, 255, 255, 0.25)',
                          color: 'white',
                          padding: '3px',
                          borderRadius: '4px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          transition: 'background-color 0.15s'
                        }}
                        onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.45)')}
                        onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.25)')}
                      >
                        <Download size={12} />
                      </a>
                    </div>

                    <div style={{
                      fontSize: '0.65rem',
                      fontWeight: 600,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                      textShadow: '0 1px 2px rgba(0,0,0,0.8)'
                    }}>
                      {att.name}
                    </div>
                  </div>
                </div>
              );
            }

            const fileInfo = getFileTypeInfo(att.name, att.type);
            const FileIconComponent = fileInfo.icon;

            return (
              <div
                key={att.id}
                style={{
                  position: 'relative',
                  backgroundColor: '#ffffff',
                  border: '1px solid var(--border)',
                  borderRadius: '8px',
                  padding: '0.4rem',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  aspectRatio: '1 / 1',
                  boxShadow: '0 1px 3px rgba(0,0,0,0.04)'
                }}
              >
                {/* File extension badge */}
                <div
                  style={{
                    position: 'absolute',
                    top: '4px',
                    left: '4px',
                    fontSize: '0.52rem',
                    fontWeight: 800,
                    color: fileInfo.color,
                    backgroundColor: fileInfo.bgLight,
                    padding: '1px 4px',
                    borderRadius: '3px',
                    letterSpacing: '0.04em',
                    border: `1px solid ${fileInfo.color}30`
                  }}
                >
                  {fileInfo.label}
                </div>

                <div
                  style={{
                    backgroundColor: fileInfo.bgLight,
                    width: '36px',
                    height: '36px',
                    borderRadius: '8px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginBottom: '0.2rem'
                  }}
                >
                  <FileIconComponent size={20} color={fileInfo.color} strokeWidth={2} />
                </div>
                <span style={{ fontSize: '0.65rem', color: 'var(--text-main)', fontWeight: 600, width: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textAlign: 'center' }}>
                  {att.name}
                </span>
                <span style={{ fontSize: '0.58rem', color: '#94a3b8' }}>
                  {(att.size / 1024).toFixed(0)} KB
                </span>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onRemoveAttachment(att.id);
                  }}
                  title="Remove file"
                  style={{
                    position: 'absolute',
                    top: '3px',
                    right: '3px',
                    backgroundColor: 'rgba(239, 68, 68, 0.9)',
                    color: 'white',
                    border: 'none',
                    borderRadius: '50%',
                    width: '18px',
                    height: '18px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    fontSize: '10px'
                  }}
                >
                  ✕
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

