import React from 'react';
import { Droppable } from '@hello-pangea/dnd';
import { ChevronRight } from 'lucide-react';
import { STATUS_CONFIG, TicketStatus } from '../../types/ticket';
import { renderStatusIcon } from '../common/statusIcons';

interface KanbanCollapsedColumnProps {
  statusKey: TicketStatus;
  ticketCount: number;
  onExpand: () => void;
}

export const KanbanCollapsedColumn: React.FC<KanbanCollapsedColumnProps> = ({
  statusKey,
  ticketCount,
  onExpand
}) => {
  const config = STATUS_CONFIG[statusKey];
  const colTitle = config.label;
  const colAccentColor = config.color;
  const colBorderColor = config.border;
  const colBgColor = config.bg;

  return (
    <div
      onClick={onExpand}
      title={`"${colTitle}" column collapsed. Click to expand or drop a request here.`}
      style={{
        backgroundColor: '#f8fafc',
        border: '1px dashed #cbd5e1',
        borderRadius: '12px',
        padding: '0.75rem 0.3rem',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        cursor: 'pointer',
        minWidth: '44px',
        width: '44px',
        flexShrink: 0,
        userSelect: 'none',
        transition: 'all 0.2s ease'
      }}
    >
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.45rem', width: '100%' }}>
            <div style={{ color: '#94a3b8' }} title="Expand column">
              <ChevronRight size={15} />
            </div>
              <div style={{ color: colAccentColor, opacity: 0.85 }}>
                {renderStatusIcon(config.iconName, 14)}
              </div>
              <span style={{
                fontSize: '0.7rem',
                fontWeight: 700,
                backgroundColor: ticketCount > 0 ? colAccentColor : '#ffffff',
                color: ticketCount > 0 ? '#ffffff' : '#64748b',
          border: ticketCount > 0 ? 'none' : '1px solid #e2e8f0',
                padding: '0.1rem 0.4rem',
                borderRadius: '9999px'
              }}>
                {ticketCount}
              </span>
            </div>

            <div style={{
              writingMode: 'vertical-rl',
              transform: 'rotate(180deg)',
              margin: '1.25rem auto 0 auto',
              fontSize: '0.7rem',
              fontWeight: 700,
              letterSpacing: '0.05em',
              color: '#64748b',
              textTransform: 'uppercase',
              whiteSpace: 'nowrap'
            }}>
              {colTitle}
            </div>

            <Droppable droppableId={statusKey}>
              {(provided, snapshot) => (
                <div
                  ref={provided.innerRef}
                  {...provided.droppableProps}
                  style={{
                    flex: 1,
                    width: '100%',
                    minHeight: '100px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginTop: '0.5rem',
                    borderRadius: '6px',
                    backgroundColor: snapshot.isDraggingOver ? 'rgba(2, 132, 199, 0.14)' : 'transparent',
                    transition: 'background-color 0.15s ease'
                  }}
                >
                  {provided.placeholder}
                </div>
              )}
            </Droppable>
          </div>
          );
};
