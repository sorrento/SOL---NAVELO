import React from 'react';
import { CheckCircle2, ChevronRight, Circle, Loader2 } from 'lucide-react';
import { PhaseGroup } from './questionnaireGrouping';

interface QuestionnaireSidebarProps {
  phases: PhaseGroup[];
  selectedCategory: string;
  globalSyncStatus: 'saved' | 'saving';
  onSelectCategory: (cat: string) => void;
}

export const QuestionnaireSidebar: React.FC<QuestionnaireSidebarProps> = ({
  phases,
  selectedCategory,
  globalSyncStatus,
  onSelectCategory
}) => {
  return (
    <aside
      style={{
        width: '320px',
        flexShrink: 0,
        backgroundColor: '#ffffff',
        borderRadius: '16px',
        border: '1px solid #dde9ff',
        boxShadow: '0 1px 8px rgba(13,28,47,0.03)',
        padding: '16px',
        position: 'sticky',
        top: '88px',
        display: 'flex',
        flexDirection: 'column',
        gap: '16px',
        maxHeight: 'calc(100vh - 110px)',
        overflowY: 'auto'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: '8px', borderBottom: '1px solid #eff4ff' }}>
        <span style={{ fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.06em', fontWeight: 800, color: '#444651' }}>
          Estructura de Auditoría
        </span>
        <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#1e3a8a', backgroundColor: '#e6eeff', padding: '2px 8px', borderRadius: '999px' }}>
          {phases.length} {phases.length === 1 ? 'Módulo' : 'Módulos'}
        </span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {phases.map((phase) => {
          const isCurrentPhase = phase.categories.some((c) => c.categoryName === selectedCategory);

          return (
            <div
              key={phase.phaseName}
              style={{
                display: 'flex',
                flexDirection: 'column',
                borderRadius: '10px',
                backgroundColor: isCurrentPhase ? '#f8faff' : 'transparent',
                border: isCurrentPhase ? '1px solid #dde9ff' : '1px solid transparent',
                overflow: 'hidden',
                transition: 'all 0.2s ease'
              }}
            >
              <div
                onClick={() => {
                  if (!isCurrentPhase && phase.categories.length > 0) {
                    onSelectCategory(phase.categories[0].categoryName);
                  }
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '8px 10px',
                  cursor: isCurrentPhase ? 'default' : 'pointer',
                  borderRadius: '8px'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
                  <ChevronRight
                    size={14}
                    color={isCurrentPhase ? '#1e3a8a' : '#757682'}
                    style={{ transform: isCurrentPhase ? 'rotate(90deg)' : 'none', transition: 'transform 0.2s ease', flexShrink: 0 }}
                  />
                  <span
                    title={phase.phaseName}
                    style={{
                      fontSize: '0.73rem',
                      fontWeight: 800,
                      textTransform: 'uppercase',
                      letterSpacing: '0.04em',
                      color: isCurrentPhase ? '#00236f' : '#444651',
                      overflow: 'hidden',
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical',
                      wordBreak: 'break-word',
                      lineHeight: 1.3
                    }}
                  >
                    {phase.phaseName}
                  </span>
                </div>

                <span
                  style={{
                    fontSize: '0.68rem',
                    fontWeight: 700,
                    padding: '1px 6px',
                    borderRadius: '999px',
                    backgroundColor: phase.answered === phase.total && phase.total > 0 ? '#a6f2d1' : '#e6eeff',
                    color: phase.answered === phase.total && phase.total > 0 ? '#1b6b51' : '#444651',
                    flexShrink: 0
                  }}
                >
                  {phase.answered}/{phase.total}
                </span>
              </div>

              {isCurrentPhase && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', padding: '0 6px 8px 6px' }}>
                  {phase.categories.map((catItem) => {
                    const isSelected = selectedCategory === catItem.categoryName;
                    return (
                      <button
                        key={catItem.categoryName}
                        type="button"
                        onClick={() => onSelectCategory(catItem.categoryName)}
                        style={{
                          width: '100%',
                          textAlign: 'left',
                          padding: '8px 10px',
                          borderRadius: '8px',
                          border: isSelected ? '1px solid #1e3a8a' : '1px solid transparent',
                          borderLeft: isSelected ? '3px solid #1e3a8a' : '1px solid transparent',
                          backgroundColor: isSelected ? '#dde9ff' : catItem.isComplete ? '#f4fbf7' : 'transparent',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '8px',
                          transition: 'all 0.15s ease'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, flex: 1 }}>
                          {catItem.isComplete ? (
                            <CheckCircle2 size={16} color="#1b6b51" style={{ flexShrink: 0 }} />
                          ) : (
                            <Circle size={15} color={isSelected ? '#1e3a8a' : '#c5c5d3'} style={{ flexShrink: 0 }} />
                          )}
                          <span
                            title={catItem.categoryName}
                            style={{
                              fontSize: '0.82rem',
                              fontWeight: isSelected ? 800 : 600,
                              color: isSelected ? '#00236f' : catItem.isComplete ? '#1b6b51' : '#444651',
                              overflow: 'hidden',
                              display: '-webkit-box',
                              WebkitLineClamp: 2,
                              WebkitBoxOrient: 'vertical',
                              wordBreak: 'break-word',
                              lineHeight: 1.3
                            }}
                          >
                            {catItem.categoryName}
                          </span>
                        </div>

                        <span
                          style={{
                            fontSize: '0.68rem',
                            fontWeight: 700,
                            padding: '1px 6px',
                            borderRadius: '999px',
                            backgroundColor: catItem.isComplete ? '#a6f2d1' : '#eff4ff',
                            color: catItem.isComplete ? '#1b6b51' : '#444651',
                            flexShrink: 0
                          }}
                        >
                          {catItem.answered}/{catItem.total}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div style={{ marginTop: 'auto', paddingTop: '8px', borderTop: '1px solid #eff4ff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        {globalSyncStatus === 'saving' ? (
          <span style={{ fontSize: '0.72rem', color: '#b45309', display: 'flex', alignItems: 'center', gap: '4px' }}>
            <Loader2 size={11} className="animate-spin" /> Guardando cambios...
          </span>
        ) : (
          <span style={{ fontSize: '0.72rem', color: '#1b6b51', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}>
            ✓ Respuestas sincronizadas
          </span>
        )}
      </div>
    </aside>
  );
};
