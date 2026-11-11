import React, { useState } from 'react';
import {
  CheckSquare,
  Square,
  Plus,
  Trash2,
  Check,
  X,
  ListTodo,
  Loader2,
  User,
  Tag
} from 'lucide-react';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { Ticket, TicketChecklistItem } from '../../../types/ticket';
import { ticketService } from '../../../services/ticketService';
import { useConfirm } from '../../../context/ConfirmContext';
import { useToast } from '../../../context/ToastContext';
import { useAuth } from '../../../context/AuthContext';

interface TicketChecklistSectionProps {
  ticket: Ticket;
}

export const TicketChecklistSection: React.FC<TicketChecklistSectionProps> = ({ ticket }) => {
  const { currentUser } = useAuth();
  const { confirm } = useConfirm();
  const { toast } = useToast();

  const [newChecklistText, setNewChecklistText] = useState('');
  const [isAddingChecklistItem, setIsAddingChecklistItem] = useState(false);
  const [isGeneratingChecklist, setIsGeneratingChecklist] = useState(false);

  const handleToggleChecklistItem = async (itemId: string) => {
    if (!ticket) return;
    const currentList = ticket.checklist || [];
    const updated = currentList.map(item => {
      if (item.id === itemId) {
        const nextCompleted = !item.completed;
        return {
          ...item,
          completed: nextCompleted,
          completedAt: nextCompleted ? new Date().toISOString() : undefined,
          completedBy: nextCompleted ? (currentUser?.name || 'Usuario') : undefined
        };
      }
      return item;
    });
    try {
      await ticketService.updateTicketChecklist(ticket.id, updated);
    } catch {
      toast.error('Error al actualizar checklist');
    }
  };

  const handleAddChecklistItem = async () => {
    if (!ticket) return;
    const cleanText = newChecklistText.trim();
    if (!cleanText) return;
    const currentList = ticket.checklist || [];
    const newItem: TicketChecklistItem = {
      id: `chk_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      text: cleanText,
      completed: false
    };
    const updated = [...currentList, newItem];
    try {
      await ticketService.updateTicketChecklist(ticket.id, updated);
      setNewChecklistText('');
      setIsAddingChecklistItem(false);
    } catch {
      toast.error('Error al agregar ítem al checklist');
    }
  };

  const handleDeleteChecklistItem = async (itemId: string) => {
    if (!ticket) return;
    const currentList = ticket.checklist || [];
    const updated = currentList.filter(item => item.id !== itemId);
    try {
      await ticketService.updateTicketChecklist(ticket.id, updated);
    } catch {
      toast.error('Error al eliminar ítem');
    }
  };

  const handleRemoveChecklistCompletely = async () => {
    if (!ticket) return;
    const confirmed = await confirm({
      title: 'Eliminar Checklist',
      message: '¿Estás seguro de que deseas eliminar todas las sub-tareas de este ticket?',
      confirmText: 'Eliminar checklist',
      cancelText: 'Cancelar',
      type: 'danger'
    });
    if (!confirmed) return;
    try {
      await ticketService.updateTicketChecklist(ticket.id, []);
      toast.success('Checklist eliminado');
    } catch {
      toast.error('Error al eliminar checklist');
    }
  };

  const handleGenerateChecklistFromDescription = async () => {
    if (!ticket) return;
    const textContent = (ticket.description || ticket.transcription || ticket.rawInputText || '').trim();
    if (!textContent) {
      toast.error('No hay descripción disponible para extraer tareas');
      return;
    }

    if (ticket.checklist && ticket.checklist.length > 0) {
      const confirmReplace = await confirm({
        title: 'Generar Checklist con IA',
        message: 'Este ticket ya contiene tareas en su checklist. ¿Deseas agregar las nuevas tareas al checklist existente o reemplazarlo?',
        confirmText: 'Agregar a la lista',
        cancelText: 'Cancelar',
        type: 'info'
      });
      if (!confirmReplace) return;
    }

    setIsGeneratingChecklist(true);
    try {
      let taskStrings: string[] = [];

      // 1. Intentar con Gemini
      const apiKey = import.meta.env.VITE_GEMINI_API_KEY || '';
      if (apiKey) {
        try {
          const genAI = new GoogleGenerativeAI(apiKey);
          const model = genAI.getGenerativeModel({ model: 'gemini-3.5-flash-lite' });

          const prompt = `Eres un Lead Software Developer y gestor técnico. A partir de la siguiente descripción de una petición de software, extrae un listado de tareas técnicas claras, concretas y procesables para un checklist de desarrollo.
Reglas:
- Cada tarea debe comenzar con un verbo en infinitivo o un objetivo claro (ej: "Implementar campo editable...", "Renombrar sección...", "Ampliar vista de haberes...").
- Mantén cada tarea concisa (máximo 12-15 palabras).
- No inventes requerimientos que no estén en el texto.
- Devuelve ÚNICAMENTE un array JSON válido de strings con las tareas (por ejemplo: ["Tarea 1", "Tarea 2"]).

DESCRIPCIÓN DE LA PETICIÓN:
${textContent}`;

          const res = await model.generateContent(prompt);
          const responseText = res.response.text() || '';
          const cleanedJson = responseText.replace(/```json/gi, '').replace(/```/gi, '').trim();
          const parsed = JSON.parse(cleanedJson);
          if (Array.isArray(parsed) && parsed.length > 0) {
            taskStrings = parsed.map((item: unknown) => String(item).trim()).filter(Boolean);
          }
        } catch (geminiErr) {
          console.warn('Fallo generación con Gemini, usando extracción heurística:', geminiErr);
        }
      }

      // 2. Fallback heurístico si no hay API key o si falló la IA
      if (taskStrings.length === 0) {
        const rawLines = textContent.split(/\r?\n|(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚ])/).map(l => l.trim()).filter(Boolean);
        for (const line of rawLines) {
          const clean = line.replace(/^[-*•\d.)\]\s]+/, '').trim();
          if (clean.length > 15 && clean.length < 180) {
            taskStrings.push(clean);
          }
        }
      }

      if (taskStrings.length === 0) {
        toast.error('No se pudieron extraer tareas de la descripción');
        return;
      }

      const existingItems = ticket.checklist || [];
      const newItems: TicketChecklistItem[] = taskStrings.map((taskText, idx) => ({
        id: `chk_${Date.now()}_${idx}_${Math.random().toString(36).substring(2, 6)}`,
        text: taskText,
        completed: false
      }));

      const mergedList = [...existingItems, ...newItems];
      await ticketService.updateTicketChecklist(ticket.id, mergedList);
      toast.success(`Se generaron ${newItems.length} tareas a partir de la descripción`);
    } catch (err) {
      console.error('Error generando checklist con IA:', err);
      toast.error('Error al generar la lista de tareas');
    } finally {
      setIsGeneratingChecklist(false);
    }
  };

  const hasChecklist = ticket.checklist && ticket.checklist.length > 0;
  const completedCount = hasChecklist ? ticket.checklist!.filter(i => i.completed).length : 0;
  const totalCount = hasChecklist ? ticket.checklist!.length : 0;
  const progressPercent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  return (
    <>
      {/* Checklist / Sub-tasks (Optional) */}
      {hasChecklist ? (
        <div style={{ backgroundColor: '#ffffff', padding: '0.85rem 1rem', borderRadius: '8px', border: '1px solid var(--border)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.6rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <CheckSquare size={14} color="#6366f1" />
              <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-main)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Checklist ({completedCount}/{totalCount})
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <button
                type="button"
                onClick={() => setIsAddingChecklistItem(true)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--primary)',
                  fontSize: '0.72rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '3px'
                }}
              >
                <Plus size={12} /> Agregar tarea
              </button>
              <button
                type="button"
                onClick={handleRemoveChecklistCompletely}
                title="Eliminar checklist completo"
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#94a3b8',
                  cursor: 'pointer',
                  padding: '2px',
                  display: 'flex',
                  alignItems: 'center'
                }}
              >
                <Trash2 size={12} />
              </button>
            </div>
          </div>

          {/* Progress Bar */}
          <div style={{ width: '100%', height: '6px', backgroundColor: '#f1f5f9', borderRadius: '999px', overflow: 'hidden', marginBottom: '0.75rem' }}>
            <div
              style={{
                height: '100%',
                width: `${progressPercent}%`,
                backgroundColor: completedCount === totalCount ? '#10b981' : '#6366f1',
                transition: 'width 0.25s ease'
              }}
            />
          </div>

          {/* List of Items */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
            {ticket.checklist!.map((item) => (
              <div
                key={item.id}
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  justifyContent: 'space-between',
                  gap: '8px',
                  padding: '0.35rem 0.5rem',
                  borderRadius: '6px',
                  backgroundColor: item.completed ? '#f8fafc' : 'transparent',
                  transition: 'background-color 0.15s ease'
                }}
              >
                <div
                  onClick={() => handleToggleChecklistItem(item.id)}
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '8px',
                    cursor: 'pointer',
                    flex: 1,
                    minWidth: 0
                  }}
                >
                  <div style={{ marginTop: '2px', color: item.completed ? '#10b981' : '#94a3b8', flexShrink: 0 }}>
                    {item.completed ? <CheckSquare size={15} /> : <Square size={15} />}
                  </div>
                  <span
                    style={{
                      fontSize: '0.82rem',
                      color: item.completed ? '#94a3b8' : 'var(--text-main)',
                      textDecoration: item.completed ? 'line-through' : 'none',
                      lineHeight: 1.4,
                      wordBreak: 'break-word'
                    }}
                  >
                    {item.text}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteChecklistItem(item.id)}
                  title="Eliminar tarea"
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#cbd5e1',
                    cursor: 'pointer',
                    padding: '2px',
                    display: 'flex',
                    alignItems: 'center',
                    flexShrink: 0
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.color = '#ef4444')}
                  onMouseLeave={(e) => (e.currentTarget.style.color = '#cbd5e1')}
                >
                  <Trash2 size={12} />
                </button>
              </div>
            ))}

            {/* Add item inline */}
            {isAddingChecklistItem ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '0.5rem' }}>
                <input
                  type="text"
                  autoFocus
                  placeholder="Nueva tarea técnica..."
                  value={newChecklistText}
                  onChange={(e) => setNewChecklistText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleAddChecklistItem();
                    if (e.key === 'Escape') {
                      setIsAddingChecklistItem(false);
                      setNewChecklistText('');
                    }
                  }}
                  style={{
                    flex: 1,
                    fontSize: '0.8rem',
                    padding: '0.35rem 0.6rem',
                    border: '1px solid var(--primary)',
                    borderRadius: '5px',
                    outline: 'none'
                  }}
                />
                <button
                  type="button"
                  onClick={handleAddChecklistItem}
                  style={{
                    padding: '0.35rem 0.65rem',
                    backgroundColor: 'var(--primary)',
                    color: 'white',
                    border: 'none',
                    borderRadius: '5px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center'
                  }}
                >
                  <Check size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsAddingChecklistItem(false);
                    setNewChecklistText('');
                  }}
                  style={{
                    padding: '0.35rem 0.5rem',
                    backgroundColor: 'transparent',
                    color: '#64748b',
                    border: 'none',
                    borderRadius: '5px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center'
                  }}
                >
                  <X size={14} />
                </button>
              </div>
            ) : null}
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          {isAddingChecklistItem ? (
            <div style={{ backgroundColor: '#ffffff', padding: '0.75rem', borderRadius: '8px', border: '1px dashed var(--border)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <input
                  type="text"
                  autoFocus
                  placeholder="Primera tarea técnica..."
                  value={newChecklistText}
                  onChange={(e) => setNewChecklistText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleAddChecklistItem();
                    if (e.key === 'Escape') {
                      setIsAddingChecklistItem(false);
                      setNewChecklistText('');
                    }
                  }}
                  style={{
                    flex: 1,
                    fontSize: '0.8rem',
                    padding: '0.35rem 0.6rem',
                    border: '1px solid var(--primary)',
                    borderRadius: '5px',
                    outline: 'none'
                  }}
                />
                <button
                  type="button"
                  onClick={handleAddChecklistItem}
                  style={{
                    padding: '0.35rem 0.65rem',
                    backgroundColor: 'var(--primary)',
                    color: 'white',
                    border: 'none',
                    borderRadius: '5px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center'
                  }}
                >
                  <Check size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsAddingChecklistItem(false);
                    setNewChecklistText('');
                  }}
                  style={{
                    padding: '0.35rem 0.5rem',
                    backgroundColor: 'transparent',
                    color: '#64748b',
                    border: 'none',
                    borderRadius: '5px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center'
                  }}
                >
                  <X size={14} />
                </button>
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => setIsAddingChecklistItem(true)}
                style={{
                  background: 'none',
                  border: '1px dashed #cbd5e1',
                  borderRadius: '6px',
                  color: '#64748b',
                  fontSize: '0.74rem',
                  fontWeight: 600,
                  padding: '4px 10px',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  transition: 'all 0.15s ease'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = 'var(--primary)';
                  e.currentTarget.style.color = 'var(--primary)';
                  e.currentTarget.style.backgroundColor = '#f8fafc';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = '#cbd5e1';
                  e.currentTarget.style.color = '#64748b';
                  e.currentTarget.style.backgroundColor = 'transparent';
                }}
              >
                <CheckSquare size={13} /> + Añadir Checklist de tareas
              </button>
              <button
                type="button"
                disabled={isGeneratingChecklist}
                onClick={handleGenerateChecklistFromDescription}
                style={{
                  background: 'none',
                  border: '1px dashed #c7d2fe',
                  borderRadius: '6px',
                  color: '#6366f1',
                  fontSize: '0.74rem',
                  fontWeight: 600,
                  padding: '4px 10px',
                  cursor: isGeneratingChecklist ? 'not-allowed' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  transition: 'all 0.15s ease'
                }}
                onMouseEnter={(e) => {
                  if (!isGeneratingChecklist) {
                    e.currentTarget.style.borderColor = '#6366f1';
                    e.currentTarget.style.backgroundColor = '#eef2ff';
                  }
                }}
                onMouseLeave={(e) => {
                  if (!isGeneratingChecklist) {
                    e.currentTarget.style.borderColor = '#c7d2fe';
                    e.currentTarget.style.backgroundColor = 'transparent';
                  }
                }}
              >
                {isGeneratingChecklist ? (
                  <>
                    <Loader2 size={13} className="spin" />
                    <span>Generando con IA...</span>
                  </>
                ) : (
                  <>
                    <ListTodo size={13} />
                    <span>Generar desde descripción con IA</span>
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Metadata & Author */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: ticket.deployVersion ? '1fr 1fr' : '1fr 1fr',
          gap: '0.75rem',
          backgroundColor: '#f8fafc',
          padding: '0.85rem',
          borderRadius: '8px',
          fontSize: '0.8rem',
          border: '1px solid var(--border)'
        }}
      >
        <div>
          <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.75rem' }}>Reported by:</span>
          <strong style={{ display: 'flex', alignItems: 'center', gap: '4px', marginTop: '2px' }}>
            <User size={12} color="#64748b" /> {ticket.authorName}
          </strong>
          <div style={{ fontSize: '0.75rem', color: '#64748b', marginLeft: '16px' }}>{ticket.authorEmail}</div>
        </div>
        <div>
          <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.75rem' }}>Priority / Category:</span>
          <strong style={{ display: 'flex', alignItems: 'center', gap: '4px', marginTop: '2px' }}>
            <Tag size={12} color="#64748b" /> {ticket.priority.toUpperCase()} • {ticket.category.toUpperCase()}
          </strong>
        </div>
        {ticket.deployVersion && (
          <div
            style={{
              gridColumn: 'span 2',
              paddingTop: '0.5rem',
              borderTop: '1px dashed #cbd5e1',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              flexWrap: 'wrap'
            }}
          >
            <span style={{ color: '#7c3aed', display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.74rem', fontWeight: 700 }}>
              <Tag size={12} color="#7c3aed" /> Versión Desplegada:
            </span>
            <span
              style={{
                fontSize: '0.75rem',
                fontFamily: 'monospace',
                fontWeight: 600,
                backgroundColor: '#f5f3ff',
                color: '#6d28d9',
                padding: '2px 8px',
                borderRadius: '5px',
                border: '1px solid #ddd6fe'
              }}
            >
              {ticket.deployVersion.split(/\r?\n/).map(l => l.trim()).filter(Boolean).join(' • ')}
            </span>
          </div>
        )}
      </div>
    </>
  );
};
