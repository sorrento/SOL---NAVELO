import React, { useState, useEffect } from 'react';
import { Questionnaire } from '../../types/questionnaire';
import { questionnaireService } from '../../services/questionnaireService';
import { CreateQuestionnaireModal } from './CreateQuestionnaireModal';
import { QuestionnaireDetailModal } from './QuestionnaireDetailModal';
import {
  HelpCircle,
  Plus,
  Copy,
  ExternalLink,
  Check,
  Search,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Trash2,
  Bot,
  Sparkles
} from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import { useConfirm } from '../../context/ConfirmContext';

export const QuestionnaireMainView: React.FC = () => {
  const { toast } = useToast();
  const { confirm } = useConfirm();

  const [questionnaires, setQuestionnaires] = useState<Questionnaire[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCompany, setSelectedCompany] = useState<string>('all');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [selectedQuestionnaire, setSelectedQuestionnaire] = useState<Questionnaire | null>(null);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  const handleCopyPrompt = () => {
    const prompt = questionnaireService.getAiGeneratorPrompt();
    navigator.clipboard.writeText(prompt);
    setCopiedPrompt(true);
    toast.ai('Prompt para IA copiado al portapapeles. Pégalo en ChatGPT/Claude con tu MD de dudas.', 'Prompt Copiado');
    setTimeout(() => setCopiedPrompt(false), 2500);
  };

  useEffect(() => {
    setLoading(true);
    const unsub = questionnaireService.subscribeQuestionnaires((list) => {
      setQuestionnaires(list);
      setLoading(false);

      if (selectedQuestionnaire) {
        const found = list.find((q) => q.id === selectedQuestionnaire.id);
        if (found) setSelectedQuestionnaire(found);
      }
    });

    return () => unsub();
  }, [selectedQuestionnaire?.id]);

  const companies = Array.from(new Set(questionnaires.map((q) => q.company))).filter(Boolean);

  const filteredQuestionnaires = questionnaires.filter((q) => {
    const matchesSearch =
      q.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      q.company.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCompany = selectedCompany === 'all' || q.company === selectedCompany;
    return matchesSearch && matchesCompany;
  });

  const handleCopyLink = (q: Questionnaire, e: React.MouseEvent) => {
    e.stopPropagation();
    const link = `${window.location.origin}${window.location.pathname}?dudas=${q.token}`;
    navigator.clipboard.writeText(link);
    setCopiedToken(q.token);
    toast.success('Enlace para el cliente copiado al portapapeles');
    setTimeout(() => setCopiedToken(null), 2000);
  };

  const handleDelete = async (q: Questionnaire, e: React.MouseEvent) => {
    e.stopPropagation();
    const ok = await confirm({
      title: 'Eliminar Cuestionario',
      message: `¿Estás seguro de eliminar el cuestionario "${q.title}" para ${q.company}? Esta acción no se puede deshacer.`,
      confirmText: 'Eliminar',
      type: 'danger'
    });

    if (ok) {
      try {
        await questionnaireService.deleteQuestionnaire(q.id);
        toast.info('Cuestionario eliminado');
      } catch (err) {
        console.error(err);
        toast.error('Error al eliminar cuestionario');
      }
    }
  };

  return (
    <div style={{ padding: '1.5rem', maxWidth: '1200px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Cabecera Principal */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '10px', margin: 0 }}>
            <HelpCircle size={26} color="var(--primary)" />
            Cuestionarios de Dudas & Briefings
          </h1>
          <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', margin: '4px 0 0 0' }}>
            Envía enlaces únicos a tus clientes para resolver dudas de especificación y alimentar a la IA con respuestas claras.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <button
            type="button"
            onClick={handleCopyPrompt}
            title="Copiar prompt maestro para ChatGPT / Claude"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              backgroundColor: 'var(--surface)',
              color: 'var(--text-main)',
              border: '1px solid var(--border-color)',
              padding: '9px 14px',
              borderRadius: '10px',
              fontWeight: 600,
              fontSize: '0.85rem',
              cursor: 'pointer',
              transition: 'all 0.15s'
            }}
          >
            {copiedPrompt ? <Check size={16} color="#059669" /> : <Sparkles size={16} color="var(--primary)" />}
            {copiedPrompt ? '¡Prompt Copiado!' : 'Copiar Prompt para IA'}
          </button>

          <button
            type="button"
            onClick={() => setIsCreateModalOpen(true)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              backgroundColor: 'var(--primary)',
              color: '#ffffff',
              border: 'none',
              padding: '10px 18px',
              borderRadius: '10px',
              fontWeight: 700,
              fontSize: '0.9rem',
              cursor: 'pointer',
              boxShadow: '0 2px 6px rgba(37,99,235,0.25)'
            }}
          >
            <Plus size={18} />
            Nuevo Cuestionario
          </button>
        </div>
      </div>

      {/* Barra de Filtros y Búsqueda */}
      <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
        <div style={{ position: 'relative', flex: 1, minWidth: '240px' }}>
          <Search size={16} color="var(--text-muted)" style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }} />
          <input
            type="text"
            placeholder="Buscar por título o empresa..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              width: '100%',
              padding: '9px 12px 9px 36px',
              borderRadius: '10px',
              border: '1px solid var(--border-color)',
              backgroundColor: 'var(--surface)',
              color: 'var(--text-main)',
              fontSize: '0.88rem',
              boxSizing: 'border-box'
            }}
          />
        </div>

        {companies.length > 0 && (
          <select
            value={selectedCompany}
            onChange={(e) => setSelectedCompany(e.target.value)}
            style={{
              padding: '9px 14px',
              borderRadius: '10px',
              border: '1px solid var(--border-color)',
              backgroundColor: 'var(--surface)',
              color: 'var(--text-main)',
              fontSize: '0.88rem',
              cursor: 'pointer'
            }}
          >
            <option value="all">Todas las empresas ({companies.length})</option>
            {companies.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        )}
      </div>

      {/* Grid de Cuestionarios */}
      {loading ? (
        <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
          Cargando cuestionarios...
        </div>
      ) : filteredQuestionnaires.length === 0 ? (
        <div
          style={{
            padding: '3.5rem 2rem',
            textAlign: 'center',
            backgroundColor: 'var(--surface)',
            border: '1px dashed var(--border-color)',
            borderRadius: '16px'
          }}
        >
          <HelpCircle size={44} color="var(--text-muted)" style={{ margin: '0 auto 1rem', opacity: 0.6 }} />
          <h3 style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '6px' }}>
            No hay cuestionarios todavía
          </h3>
          <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', maxWidth: '440px', margin: '0 auto 1.5rem' }}>
            Crea uno pegando el JSON que te genera la IA o usando una plantilla para enviárselo directamente a tu cliente.
          </p>
          <button
            type="button"
            onClick={() => setIsCreateModalOpen(true)}
            style={{
              padding: '8px 18px',
              borderRadius: '8px',
              backgroundColor: 'var(--primary)',
              color: '#ffffff',
              border: 'none',
              fontWeight: 600,
              fontSize: '0.85rem',
              cursor: 'pointer'
            }}
          >
            Crear el primero
          </button>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: '16px' }}>
          {filteredQuestionnaires.map((q) => {
            const total = q.questions.length;
            const answered = q.questions.filter((item) => {
              const ans = q.answers?.[String(item.id)];
              if (!ans) return false;
              return ans.selectedOptionIndex !== undefined && ans.selectedOptionIndex !== null || !!ans.customText;
            }).length;
            const percent = Math.round((answered / (total || 1)) * 100);

            return (
              <div
                key={q.id}
                onClick={() => setSelectedQuestionnaire(q)}
                style={{
                  backgroundColor: 'var(--surface)',
                  border: '1px solid var(--border-color)',
                  borderRadius: '14px',
                  padding: '1.25rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px',
                  cursor: 'pointer',
                  transition: 'transform 0.15s, box-shadow 0.15s',
                  boxShadow: '0 2px 4px rgba(0,0,0,0.02)'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.transform = 'translateY(-2px)';
                  e.currentTarget.style.boxShadow = '0 6px 16px rgba(0,0,0,0.06)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.transform = 'none';
                  e.currentTarget.style.boxShadow = '0 2px 4px rgba(0,0,0,0.02)';
                }}
              >
                {/* Cabecera Tarjeta */}
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '8px' }}>
                  <div>
                    <span style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--primary)', backgroundColor: 'rgba(37,99,235,0.08)', padding: '2px 8px', borderRadius: '6px' }}>
                      {q.company}
                    </span>
                    <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-main)', marginTop: '6px', margin: '6px 0 0' }}>
                      {q.title}
                    </h3>
                  </div>

                  {q.status === 'completed' ? (
                    <span style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.72rem', fontWeight: 700, color: '#059669', backgroundColor: '#ecfdf5', padding: '3px 8px', borderRadius: '999px', flexShrink: 0 }}>
                      <CheckCircle2 size={13} /> Completado
                    </span>
                  ) : (
                    <span style={{ fontSize: '0.72rem', fontWeight: 600, color: '#64748b', backgroundColor: '#f1f5f9', padding: '3px 8px', borderRadius: '999px', flexShrink: 0 }}>
                      En proceso
                    </span>
                  )}
                </div>

                {/* Barra de progreso */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    <span>Respuestas</span>
                    <span style={{ fontWeight: 700, color: 'var(--text-main)' }}>{answered} / {total} ({percent}%)</span>
                  </div>
                  <div style={{ height: '6px', backgroundColor: 'var(--border-color)', borderRadius: '999px', overflow: 'hidden' }}>
                    <div
                      style={{
                        height: '100%',
                        width: `${percent}%`,
                        backgroundColor: percent === 100 ? '#10b981' : 'var(--primary)',
                        transition: 'width 0.3s'
                      }}
                    />
                  </div>
                </div>

                {/* Footer Tarjeta */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: '1px solid var(--border-color)', paddingTop: '10px', marginTop: 'auto' }}>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    {new Date(q.updatedAt).toLocaleDateString()}
                  </span>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <button
                      type="button"
                      title="Copiar enlace del cliente"
                      onClick={(e) => handleCopyLink(q, e)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                        padding: '4px 8px',
                        borderRadius: '6px',
                        border: '1px solid var(--border-color)',
                        backgroundColor: 'var(--surface)',
                        color: 'var(--text-main)',
                        fontSize: '0.75rem',
                        fontWeight: 600,
                        cursor: 'pointer'
                      }}
                    >
                      {copiedToken === q.token ? <Check size={12} color="#059669" /> : <Copy size={12} />}
                      {copiedToken === q.token ? 'Copiado' : 'Enlace'}
                    </button>

                    <button
                      type="button"
                      title="Eliminar cuestionario"
                      onClick={(e) => handleDelete(q, e)}
                      style={{
                        padding: '4px 6px',
                        borderRadius: '6px',
                        border: '1px solid transparent',
                        backgroundColor: 'transparent',
                        color: '#94a3b8',
                        cursor: 'pointer'
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.color = '#ef4444';
                        e.currentTarget.style.backgroundColor = 'rgba(239, 68, 68, 0.08)';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.color = '#94a3b8';
                        e.currentTarget.style.backgroundColor = 'transparent';
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modales */}
      <CreateQuestionnaireModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onCreated={(newQ) => setSelectedQuestionnaire(newQ)}
      />

      <QuestionnaireDetailModal
        questionnaire={selectedQuestionnaire}
        onClose={() => setSelectedQuestionnaire(null)}
      />
    </div>
  );
};

