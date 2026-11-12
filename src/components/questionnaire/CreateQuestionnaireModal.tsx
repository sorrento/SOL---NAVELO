import React, { useState } from 'react';
import { Questionnaire, QuestionnaireQuestion } from '../../types/questionnaire';
import { questionnaireService } from '../../services/questionnaireService';
import { X, Upload, Plus, Trash2, FileCode, Check, AlertCircle, Copy, Sparkles } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

interface CreateQuestionnaireModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (q: Questionnaire) => void;
}

export const CreateQuestionnaireModal: React.FC<CreateQuestionnaireModalProps> = ({
  isOpen,
  onClose,
  onCreated
}) => {
  const { currentUser } = useAuth();
  const { toast } = useToast();

  const [mode, setMode] = useState<'json' | 'form'>('json');
  const [title, setTitle] = useState('');
  const [company, setCompany] = useState('');
  const [description, setDescription] = useState('');
  const [jsonText, setJsonText] = useState('');
  const [loading, setLoading] = useState(false);
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  const handleCopyPrompt = () => {
    const prompt = questionnaireService.getAiGeneratorPrompt();
    navigator.clipboard.writeText(prompt);
    setCopiedPrompt(true);
    toast.ai('Prompt para IA copiado al portapapeles. Pégalo en ChatGPT/Claude junto a tu MD de dudas.', 'Prompt Copiado');
    setTimeout(() => setCopiedPrompt(false), 2500);
  };

  if (!isOpen) return null;

  const handleJsonSubmit = async () => {
    setJsonError(null);
    if (!jsonText.trim()) {
      setJsonError('Por favor pega el JSON con las preguntas.');
      return;
    }

    try {
      const parsed = questionnaireService.parseImportJson(jsonText);
      const finalTitle = title.trim() || parsed.title || 'Cuestionario de Requisitos';
      const finalCompany = company.trim() || parsed.company || 'Cliente';
      const finalDesc = description.trim() || parsed.description || '';

      if (!parsed.questions || parsed.questions.length === 0) {
        setJsonError('El JSON no contiene ninguna pregunta válida.');
        return;
      }

      setLoading(true);
      const created = await questionnaireService.createQuestionnaire({
        title: finalTitle,
        company: finalCompany,
        description: finalDesc,
        questions: parsed.questions as QuestionnaireQuestion[],
        user: currentUser
          ? {
              uid: currentUser.id,
              email: currentUser.email || '',
              name: currentUser.name || undefined
            }
          : undefined
      });

      toast.success('Cuestionario creado correctamente');
      onCreated(created);
      onClose();
    } catch (err: any) {
      console.error(err);
      setJsonError(err.message || 'Error al procesar el JSON. Revisa la sintaxis.');
    } finally {
      setLoading(false);
    }
  };

  const handleLoadSampleJson = () => {
    const sample = [
      {
        id: 1,
        category: "Estrategia",
        question: "¿Cuál es el objetivo principal de la aplicación?",
        options: [
          {
            title: "Aumentar ventas y captación directa",
            description: "El foco es la conversión rápida, catálogo de productos y checkout optimizado.",
            recommended: true
          },
          {
            title: "Automatizar procesos y reducir costes",
            description: "Herramienta interna para ahorrar tiempo a empleados o colaboradores."
          },
          {
            title: "Fidelizar y conectar a una comunidad",
            description: "Generar interacción social constante, contenido y pertenencia de marca."
          }
        ]
      },
      {
        id: 2,
        category: "Usuarios",
        question: "¿Quién será el usuario final que interactuará con la app?",
        options: [
          {
            title: "Consumidor particular (B2C)",
            description: "Uso diario, máxima simplicidad y rapidez sin necesidad de formación.",
            recommended: true
          },
          {
            title: "Clientes corporativos y empresas (B2B)",
            description: "Flujos de aprobación, múltiples sedes y jerarquías organizativas."
          }
        ]
      }
    ];

    setJsonText(JSON.stringify(sample, null, 2));
    if (!title) setTitle('Definición de Requisitos');
    if (!company) setCompany('Cliente');
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.6)',
        backdropFilter: 'blur(4px)',
        zIndex: 9999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1.5rem'
      }}
    >
      <div
        style={{
          backgroundColor: '#ffffff',
          borderRadius: '16px',
          width: '100%',
          maxWidth: '750px',
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
          overflow: 'hidden'
        }}
      >
        {/* Modal Header */}
        <div
          style={{
            padding: '1.25rem 1.5rem',
            borderBottom: '1px solid #e2e8f0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <FileCode size={20} color="#2563eb" />
            <h2 style={{ fontSize: '1.2rem', fontWeight: 800, margin: 0, color: '#0f172a' }}>
              Crear Nuevo Cuestionario de Dudas
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b', padding: '4px' }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Modal Body */}
        <div style={{ padding: '1.5rem', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
          {/* Banner con botón para copiar Prompt para la IA */}
          <div
            style={{
              backgroundColor: '#eff6ff',
              border: '1px solid #bfdbfe',
              borderRadius: '12px',
              padding: '12px 16px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              flexWrap: 'wrap'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '8px',
                  backgroundColor: '#dbeafe',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}
              >
                <Sparkles size={18} color="#2563eb" />
              </div>
              <div>
                <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#1e3a8a' }}>
                  ¿Tienes un archivo Markdown (.md) con dudas?
                </div>
                <div style={{ fontSize: '0.78rem', color: '#3b82f6' }}>
                  Copia el prompt maestro para que tu IA (Claude, ChatGPT, etc.) genere las opciones múltiples y recomiende la mejor.
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleCopyPrompt}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 12px',
                borderRadius: '8px',
                border: '1px solid #93c5fd',
                backgroundColor: '#ffffff',
                color: '#1d4ed8',
                fontSize: '0.8rem',
                fontWeight: 700,
                cursor: 'pointer',
                transition: 'all 0.15s'
              }}
            >
              {copiedPrompt ? <Check size={14} color="#059669" /> : <Copy size={14} />}
              {copiedPrompt ? '¡Prompt Copiado!' : 'Copiar Prompt para IA'}
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                Empresa / Cliente *
              </label>
              <input
                type="text"
                placeholder="Ej: AgroCorp, Clínica Central..."
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                style={{
                  width: '100%',
                  padding: '8px 12px',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  fontSize: '0.88rem',
                  boxSizing: 'border-box'
                }}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                Título del Cuestionario *
              </label>
              <input
                type="text"
                placeholder="Ej: Definición MVP, Arquitectura y Flujos..."
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                style={{
                  width: '100%',
                  padding: '8px 12px',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  fontSize: '0.88rem',
                  boxSizing: 'border-box'
                }}
              />
            </div>
          </div>

          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '4px' }}>
              <label style={{ fontSize: '0.8rem', fontWeight: 700, color: '#334155' }}>
                JSON con Preguntas y Opciones (Generado por la IA o archivo .json)
              </label>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    color: '#2563eb',
                    fontSize: '0.78rem',
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  <Upload size={13} />
                  Cargar archivo .json
                  <input
                    type="file"
                    accept=".json,application/json"
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = (event) => {
                        const content = event.target?.result as string;
                        if (content) {
                          setJsonText(content);
                          try {
                            const parsed = JSON.parse(content);
                            if (parsed.title && !title) setTitle(parsed.title);
                            if (parsed.company && !company) setCompany(parsed.company);
                            if (parsed.description && !description) setDescription(parsed.description);
                          } catch (_) {}
                        }
                      };
                      reader.readAsText(file);
                      e.target.value = '';
                    }}
                  />
                </label>
                <button
                  type="button"
                  onClick={handleLoadSampleJson}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#64748b',
                    fontSize: '0.78rem',
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  Cargar ejemplo
                </button>
              </div>
            </div>
            <textarea
              rows={12}
              placeholder='[ { "category": "Estrategia", "question": "...", "options": [ { "title": "...", "recommended": true } ] } ]'
              value={jsonText}
              onChange={(e) => setJsonText(e.target.value)}
              style={{
                width: '100%',
                padding: '10px 12px',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                fontSize: '0.82rem',
                fontFamily: 'monospace',
                backgroundColor: '#f8fafc',
                boxSizing: 'border-box',
                lineHeight: 1.4
              }}
            />
            {jsonError && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#ef4444', fontSize: '0.8rem', marginTop: '6px' }}>
                <AlertCircle size={14} />
                <span>{jsonError}</span>
              </div>
            )}
            <p style={{ fontSize: '0.76rem', color: '#64748b', marginTop: '6px', margin: 0 }}>
              Puedes copiar directamente el formato JSON que produce tu prompt de IA (soporta array directo o objeto con propiedad <code>questions</code>).
            </p>
          </div>
        </div>

        {/* Modal Footer */}
        <div
          style={{
            padding: '1rem 1.5rem',
            borderTop: '1px solid #e2e8f0',
            backgroundColor: '#f8fafc',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-end',
            gap: '10px'
          }}
        >
          <button
            type="button"
            onClick={onClose}
            style={{
              padding: '8px 16px',
              borderRadius: '8px',
              border: '1px solid #cbd5e1',
              backgroundColor: '#ffffff',
              color: '#334155',
              fontSize: '0.85rem',
              fontWeight: 600,
              cursor: 'pointer'
            }}
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleJsonSubmit}
            disabled={loading}
            style={{
              padding: '8px 20px',
              borderRadius: '8px',
              border: 'none',
              backgroundColor: '#2563eb',
              color: '#ffffff',
              fontSize: '0.85rem',
              fontWeight: 600,
              cursor: 'pointer',
              opacity: loading ? 0.7 : 1
            }}
          >
            {loading ? 'Creando...' : 'Crear y Publicar Enlace'}
          </button>
        </div>
      </div>
    </div>
  );
};
