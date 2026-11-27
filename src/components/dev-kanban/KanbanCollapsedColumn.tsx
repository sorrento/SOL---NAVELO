import React from 'react';
import { Droppable } from '@hello-pangea/dnd';
import { ChevronRight } from 'lucide-react';
import { TicketStatus } from '../../types/ticket';
import { renderStatusIcon } from '../common/statusIcons';

interface KanbanCollapsedColumnProps {
  statusKey: TicketStatus;
  ticketCount: number;
  isResolvedCol: boolean;
  onExpand: () => void;
}

export const KanbanCollapsedColumn: React.FC<KanbanCollapsedColumnProps> = ({
  statusKey,
  ticketCount,
  isResolvedCol,
  onExpand
}) => {
  const colTitle = isResolvedCol ? 'Resolved' : 'Ready to Deploy';
  const colAccentColor = isResolvedCol ? '#059669' : '#7c3aed';
  const colBorderColor = isResolvedCol ? '#a7f3d0' : '#c084fc';
  const colBgColor = isResolvedCol ? '#ecfdf5' : '#faf5ff';
  const colShadow = isResolvedCol
    ? (ticketCount > 0 ? '0 0 0 2px rgba(5, 150, 105, 0.2)' : 'none')
    : (ticketCount > 0 ? '0 0 0 2px rgba(124, 58, 237, 0.2)' : 'none');
  const dragOverBg = isResolvedCol ? 'rgba(5, 150, 105, 0.15)' : 'rgba(124, 58, 237, 0.15)';

  return (
    <div
      onClick={onExpand}
      title={`Columna '${colTitle}' colapsada. Haz clic para expandir o arrastra un ticket aquí.`}
      style={{
        backgroundColor: colBgColor,
        border: `1.5px dashed ${colBorderColor}`,
        borderRadius: '12px',
        padding: '0.75rem 0.35rem',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        cursor: 'pointer',
        minWidth: '50px',
        width: '50px',
        userSelect: 'none',
        transition: 'all 0.2s ease',
        boxShadow: colShadow
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem', width: '100%' }}>
        <div style={{ color: colAccentColor }} title="Expandir columna">
          <ChevronRight size={18} />
        </div>
        {renderStatusIcon(statusKey, 16)}
        <span style={{
          fontSize: '0.75rem',
          fontWeight: 800,
          backgroundColor: ticketCount > 0 ? colAccentColor : '#ffffff',
          color: ticketCount > 0 ? '#ffffff' : '#64748b',
          padding: '0.15rem 0.45rem',
          borderRadius: '10px',
          boxShadow: '0 1px 2px rgba(0,0,0,0.06)'
        }}>
          {ticketCount}
        </span>
      </div>

      <div style={{
        writingMode: 'vertical-rl',
        transform: 'rotate(180deg)',
        margin: '1.5rem auto 0 auto',
        fontSize: '0.75rem',
        fontWeight: 700,
        letterSpacing: '0.05em',
        color: colAccentColor,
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
              backgroundColor: snapshot.isDraggingOver ? dragOverBg : 'transparent',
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
