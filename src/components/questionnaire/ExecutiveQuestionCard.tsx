import React, { useEffect, useRef, useState } from 'react';
import { Check, Loader2, Mic, MicOff, Paperclip, Pencil, RotateCcw, Star, UploadCloud } from 'lucide-react';
import { QuestionAnswer, QuestionnaireAttachment, QuestionnaireQuestion } from '../../types/questionnaire';
import { questionnaireService } from '../../services/questionnaireService';
import { useVoiceDictation } from '../../hooks/useVoiceDictation';
import { MarkdownText } from './MarkdownText';
import { QuestionAttachmentList } from './QuestionAttachmentList';

interface ExecutiveQuestionCardProps {
  questionNumber: number;
  totalQuestions: number;
  question: QuestionnaireQuestion;
  answer: QuestionAnswer;
  questionnaireId: string;
  questionnaireToken: string;
  isAnswered: boolean;
  isActive: boolean;
  onFocusCard: () => void;
  onSyncStateChange?: (status: 'saved' | 'saving') => void;
}

export const ExecutiveQuestionCard: React.FC<ExecutiveQuestionCardProps> = ({
  questionNumber,
  totalQuestions,
  question,
  answer,
  questionnaireId,
  questionnaireToken,
  isAnswered,
  isActive,
  onFocusCard,
  onSyncStateChange
}) => {
  const [clarification, setClarification] = useState(answer.clarification || '');
  const [customText, setCustomText] = useState(answer.customText || '');
  const [attachments, setAttachments] = useState<QuestionnaireAttachment[]>(answer.attachments || []);
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isDictatingTarget, setIsDictatingTarget] = useState<'clarification' | 'custom' | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [isMultiSelect, setIsMultiSelect] = useState<boolean>(() => (answer.selectedOptionIndices?.length ?? 0) > 1);
  const [draftSelectedIndices, setDraftSelectedIndices] = useState<number[]>(() =>
    answer.selectedOptionIndices && answer.selectedOptionIndices.length > 0
      ? answer.selectedOptionIndices
      : typeof answer.selectedOptionIndex === 'number'
      ? [answer.selectedOptionIndex]
      : []
  );

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const dragCounterRef = useRef<number>(0);
  const dictatingTargetRef = useRef<'clarification' | 'custom' | null>(null);

  useEffect(() => {
    if (!isEditing) {
      setClarification(answer.clarification || '');
      setCustomText(answer.customText || '');
      setAttachments(answer.attachments || []);
      const syncedIndices =
        answer.selectedOptionIndices && answer.selectedOptionIndices.length > 0
          ? answer.selectedOptionIndices
          : typeof answer.selectedOptionIndex === 'number'
          ? [answer.selectedOptionIndex]
          : [];
      setDraftSelectedIndices(syncedIndices);
      if (syncedIndices.length > 1) setIsMultiSelect(true);
    }
  }, [answer.clarification, answer.customText, answer.attachments, answer.selectedOptionIndex, answer.selectedOptionIndices, isEditing]);

  const { isListening, isSupported, startDictation, stopDictation } = useVoiceDictation({
    lang: 'es-ES',
    onTranscriptUpdate: (text) => {
      const target = dictatingTargetRef.current;
      if (target === 'clarification') setClarification(text);
      else if (target === 'custom') setCustomText(text);
    }
  });

  useEffect(() => {
    if (!isListening) {
      dictatingTargetRef.current = null;
      setIsDictatingTarget(null);
    }
  }, [isListening]);

  const toggleVoice = (target: 'clarification' | 'custom') => {
    if (isListening) {
      stopDictation();
      dictatingTargetRef.current = null;
      setIsDictatingTarget(null);
    } else {
      dictatingTargetRef.current = target;
      setIsDictatingTarget(target);
      startDictation(target === 'clarification' ? clarification : customText);
    }
  };

  const persistAnswer = async (patch: Partial<QuestionAnswer>) => {
    setIsSaving(true);
    onSyncStateChange?.('saving');
    try {
      await questionnaireService.saveAnswer(questionnaireId, question.id, {
        selectedOptionIndex: answer.selectedOptionIndex,
        selectedOptionIndices: answer.selectedOptionIndices,
        customText,
        clarification,
        attachments,
        ...patch
      });
    } finally {
      setIsSaving(false);
      onSyncStateChange?.('saved');
    }
  };

  const handleSaveEdit = async () => {
    if (isListening) {
      stopDictation();
      dictatingTargetRef.current = null;
      setIsDictatingTarget(null);
    }
    try {
      await persistAnswer({});
      setIsEditing(false);
    } catch (err) {
      console.error('Error guardando respuesta:', err);
    }
  };

  const handleSelectOption = async (optionIndex: number | 'custom') => {
    setIsEditing(true);
    try {
      await persistAnswer({
        selectedOptionIndex: optionIndex,
        selectedOptionIndices: typeof optionIndex === 'number' ? [optionIndex] : []
      });
    } catch (err) {
      console.error('Error seleccionando opción:', err);
    }
  };

  const toggleDraftIndex = (idx: number) => {
    setDraftSelectedIndices((prev) => (prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx].sort((a, b) => a - b)));
  };

  const handleConfirmMultiSelect = async () => {
    if (draftSelectedIndices.length === 0) return;
    setIsEditing(true);
    try {
      await persistAnswer({
        selectedOptionIndex: draftSelectedIndices[0],
        selectedOptionIndices: draftSelectedIndices
      });
    } catch (err) {
      console.error('Error guardando selección múltiple:', err);
    }
  };

  const handleResetSelection = async () => {
    try {
      await persistAnswer({ selectedOptionIndex: null, selectedOptionIndices: [] });
    } catch (err) {
      console.error('Error reseteando opción:', err);
    }
  };

  const handleFileUpload = async (file: File | Blob, originalName?: string) => {
    setIsUploading(true);
    try {
      const att = await questionnaireService.uploadAttachment(questionnaireToken, question.id, file, originalName);
      const newAtts = [...attachments, att];
      setAttachments(newAtts);
      await persistAnswer({ attachments: newAtts });
    } catch (err) {
      console.error('Error subiendo archivo:', err);
      alert('Error al subir el archivo');
    } finally {
      setIsUploading(false);
    }
  };

  const handleRemoveAttachment = async (attId: string) => {
    const newAtts = attachments.filter((a) => a.id !== attId);
    setAttachments(newAtts);
    try {
      await persistAnswer({ attachments: newAtts });
    } catch (err) {
      console.error('Error eliminando adjunto:', err);
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.indexOf('image') !== -1) {
        const file = items[i].getAsFile();
        if (file) {
          e.preventDefault();
          handleFileUpload(file, `captura_${Date.now()}.png`);
          break;
        }
      }
    }
  };

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current += 1;
    if (e.dataTransfer.items && e.dataTransfer.items.length > 0) setIsDragging(true);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current -= 1;
    if (dragCounterRef.current <= 0) {
      dragCounterRef.current = 0;
      setIsDragging(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current = 0;
    setIsDragging(false);
    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      for (let i = 0; i < files.length; i++) {
        handleFileUpload(files[i], files[i].name);
      }
    }
  };

  const hasSelectedOption = answer.selectedOptionIndex !== undefined && answer.selectedOptionIndex !== null;
  const isCustomSelected = answer.selectedOptionIndex === 'custom';
  const selectedIndices: number[] =
    answer.selectedOptionIndices && answer.selectedOptionIndices.length > 0
      ? answer.selectedOptionIndices
      : typeof answer.selectedOptionIndex === 'number'
      ? [answer.selectedOptionIndex]
      : [];
  const selectedOptionsList = selectedIndices.map((idx) => question.options[idx]).filter(Boolean);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    const isInputFocused = ['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName);
    if (isInputFocused) return;

    const num = parseInt(e.key, 10);
    if (!isNaN(num) && num >= 1 && num <= question.options.length) {
      e.preventDefault();
      if (!hasSelectedOption && isMultiSelect) toggleDraftIndex(num - 1);
      else handleSelectOption(num - 1);
    } else if ((e.key === 'c' || e.key === 'C') && question.allowCustom !== false) {
      e.preventDefault();
      handleSelectOption('custom');
    }
  };

  return (
    <div
      id={`q-card-${question.id}`}
      ref={cardRef}
      onPaste={handlePaste}
      onFocus={onFocusCard}
      onKeyDown={handleKeyDown}
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      tabIndex={0}
      style={{
        backgroundColor: '#ffffff',
        borderRadius: '16px',
        border: '1px solid',
        borderColor: isActive ? '#1e3a8a' : isAnswered ? '#ccdbf4' : '#dde9ff',
        padding: '24px',
        boxShadow: isActive
          ? '0 0 0 1px #1e3a8a, 0 8px 24px -4px rgba(30, 58, 138, 0.12)'
          : isAnswered
          ? '0 2px 10px rgba(13,28,47,0.04)'
          : '0 1px 4px rgba(13,28,47,0.02)',
        position: 'relative',
        outline: 'none',
        transition: 'all 0.2s ease'
      }}
    >
      {/* Cabecera */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '16px', marginBottom: '16px' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px', minWidth: 0 }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', padding: '4px 10px', minWidth: 32, borderRadius: '999px', backgroundColor: '#dce1ff', color: '#00164e', fontSize: '0.8rem', fontWeight: 800, letterSpacing: '-0.01em', flexShrink: 0, marginTop: '3px' }}>
            {questionNumber} / {totalQuestions}
          </span>
          <h3 style={{ fontSize: '1.12rem', fontWeight: 500, color: '#0d1c2f', margin: 0, lineHeight: 1.5, letterSpacing: '-0.01em' }}>
            <MarkdownText content={question.question} inline />
          </h3>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
          {isSaving && (
            <span style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.72rem', color: '#b45309', backgroundColor: '#fef3c7', padding: '3px 8px', borderRadius: '999px' }}>
              <Loader2 size={11} className="animate-spin" /> Guardando...
            </span>
          )}

          {!hasSelectedOption && (
            <button
              type="button"
              role="switch"
              aria-checked={isMultiSelect}
              onClick={() => {
                setIsMultiSelect((prev) => {
                  const next = !prev;
                  if (!next) setDraftSelectedIndices([]);
                  return next;
                });
              }}
              title="Activa para combinar más de una opción"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                padding: '4px 10px 4px 8px',
                borderRadius: '999px',
                border: '1px solid',
                borderColor: isMultiSelect ? '#93c5fd' : '#e2e8f0',
                backgroundColor: isMultiSelect ? '#eff4ff' : '#f8fafc',
                color: isMultiSelect ? '#1e3a8a' : '#475569',
                fontSize: '0.76rem',
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              <span style={{ position: 'relative', width: 28, height: 16, borderRadius: '999px', backgroundColor: isMultiSelect ? '#1e3a8a' : '#cbd5e1', display: 'inline-block', flexShrink: 0 }}>
                <span style={{ position: 'absolute', top: 2, left: isMultiSelect ? 14 : 2, width: 12, height: 12, borderRadius: '50%', backgroundColor: '#ffffff', transition: 'left 0.15s', boxShadow: '0 1px 2px rgba(0,0,0,0.15)' }} />
              </span>
              <span>Seleccionar varias</span>
            </button>
          )}

          {hasSelectedOption && (
            <>
              <button
                type="button"
                onClick={handleResetSelection}
                title="Cambiar por otra opción"
                aria-label="Cambiar por otra opción"
                style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 30, height: 30, padding: 0, borderRadius: '8px', border: '1px solid #cbd5e1', backgroundColor: '#ffffff', color: '#475569', cursor: 'pointer' }}
              >
                <RotateCcw size={14} />
              </button>
              {!isEditing && (
                <button
                  type="button"
                  onClick={() => setIsEditing(true)}
                  title="Editar respuesta, notas o adjuntos"
                  aria-label="Editar respuesta, notas o adjuntos"
                  style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 30, height: 30, padding: 0, borderRadius: '8px', border: '1px solid #cbd5e1', backgroundColor: '#ffffff', color: '#475569', cursor: 'pointer' }}
                >
                  <Pencil size={14} />
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* ESTADO 1: Selección de opción */}
      {!hasSelectedOption ? (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '14px', marginTop: '12px' }}>
            {question.options.map((opt, optIdx) => {
              const isChecked = isMultiSelect && draftSelectedIndices.includes(optIdx);
              return (
                <div
                  key={optIdx}
                  onClick={() => (isMultiSelect ? toggleDraftIndex(optIdx) : handleSelectOption(optIdx))}
                  style={{
                    borderRadius: '12px',
                    border: isChecked ? '2px solid #1e3a8a' : '1px solid #dde9ff',
                    backgroundColor: isChecked ? '#f0f5ff' : '#ffffff',
                    padding: isChecked ? '17px' : '18px',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: '10px',
                    boxShadow: isChecked ? '0 4px 12px rgba(30,58,138,0.08)' : '0 1px 3px rgba(13,28,47,0.03)',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: opt.recommended ? 'space-between' : 'flex-end', gap: '8px', minHeight: 22 }}>
                      {opt.recommended && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '2px 8px', borderRadius: '999px', backgroundColor: '#a6f2d1', color: '#00513b', fontSize: '0.72rem', fontWeight: 700 }}>
                          <Star size={11} fill="#1b6b51" color="#1b6b51" /> Recomendado
                        </span>
                      )}
                      <div style={{ width: 20, height: 20, borderRadius: isMultiSelect ? '6px' : '50%', border: isChecked ? '2px solid #1e3a8a' : '2px solid #c5c5d3', backgroundColor: isChecked ? '#1e3a8a' : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                        {isChecked && <Check size={12} color="#ffffff" strokeWidth={3} />}
                      </div>
                    </div>

                    <h4 style={{ fontSize: '1.02rem', fontWeight: 600, color: '#0d1c2f', margin: 0, lineHeight: 1.45 }}>
                      <MarkdownText content={opt.title} inline />
                    </h4>
                    {opt.description && (
                      <div style={{ fontSize: '0.92rem', color: '#334155', margin: 0, lineHeight: 1.55 }}>
                        <MarkdownText content={opt.description} />
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {question.allowCustom !== false && (
              <div
                onClick={() => (isMultiSelect && draftSelectedIndices.length > 0 ? handleConfirmMultiSelect() : handleSelectOption('custom'))}
                style={{ borderRadius: '12px', border: '1px solid #dde9ff', backgroundColor: '#ffffff', padding: '20px', cursor: 'pointer', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '10px', boxShadow: '0 1px 3px rgba(13,28,47,0.03)' }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', minHeight: 22 }}>
                    <div style={{ width: 20, height: 20, borderRadius: '50%', border: '2px solid #c5c5d3', flexShrink: 0 }} />
                  </div>
                  <h4 style={{ fontSize: '1.02rem', fontWeight: 600, color: '#0d1c2f', margin: 0, lineHeight: 1.45 }}>Otra opción diferente</h4>
                  <p style={{ fontSize: '0.92rem', color: '#334155', margin: 0, lineHeight: 1.55 }}>Describe tu respuesta.</p>
                </div>
              </div>
            )}
          </div>

          {isMultiSelect && draftSelectedIndices.length > 0 && (
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '14px' }}>
              <button
                type="button"
                onClick={handleConfirmMultiSelect}
                disabled={isSaving}
                style={{ padding: '9px 18px', backgroundColor: '#1e3a8a', color: '#ffffff', border: 'none', borderRadius: '10px', fontWeight: 700, fontSize: '0.84rem', cursor: isSaving ? 'wait' : 'pointer', display: 'inline-flex', alignItems: 'center', gap: '8px', boxShadow: '0 2px 6px rgba(30,58,138,0.2)' }}
              >
                {isSaving ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} strokeWidth={3} />}
                <span>Continuar ({draftSelectedIndices.length} {draftSelectedIndices.length === 1 ? 'seleccionada' : 'seleccionadas'})</span>
              </button>
            </div>
          )}
        </>
      ) : !isEditing ? (
        /* ESTADO 2: Vista consolidada */
        <div style={{ marginTop: '4px', display: 'flex', flexDirection: 'column', gap: '8px', paddingLeft: '4px' }}>
          {isCustomSelected ? (
            <h4 style={{ fontSize: '1.04rem', fontWeight: 600, color: '#1e3a8a', margin: 0, lineHeight: 1.4 }}>
              <MarkdownText content={customText || 'Definición Personalizada'} inline />
            </h4>
          ) : (
            selectedOptionsList.map((opt, idx) => (
              <div key={idx} style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <h4 style={{ fontSize: '1.04rem', fontWeight: 600, color: '#1e3a8a', margin: 0, lineHeight: 1.4 }}>
                  <MarkdownText content={opt.title} inline />
                </h4>
                {opt.description && (
                  <div style={{ fontSize: '0.94rem', color: '#334155', margin: 0, lineHeight: 1.55 }}>
                    <MarkdownText content={opt.description} />
                  </div>
                )}
              </div>
            ))
          )}

          {clarification && clarification.trim() && (
            <div style={{ fontSize: '0.94rem', color: '#334155', margin: 0, lineHeight: 1.55, whiteSpace: 'pre-wrap' }}>
              <MarkdownText content={clarification.trim()} />
            </div>
          )}

          <QuestionAttachmentList attachments={attachments} />
        </div>
      ) : (
        /* ESTADO 3: Modo edición */
        <div style={{ marginTop: '12px', borderRadius: '12px', border: '1px solid #e2e8f0', backgroundColor: '#f8fafc', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
          {!isCustomSelected && selectedOptionsList.length > 0 && (
            <div style={{ padding: '16px 20px 12px 20px', backgroundColor: '#ffffff', borderBottom: '1px solid #eef2f6', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {selectedOptionsList.map((opt, idx) => (
                <div key={idx} style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <h4 style={{ fontSize: '1.04rem', fontWeight: 600, color: '#1e3a8a', margin: 0, lineHeight: 1.4 }}>
                    <MarkdownText content={opt.title} inline />
                  </h4>
                  {opt.description && (
                    <div style={{ fontSize: '0.94rem', color: '#475569', margin: 0, lineHeight: 1.55 }}>
                      <MarkdownText content={opt.description} />
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          <div style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '14px', backgroundColor: '#f8fafc' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div style={{ position: 'relative', flex: 1, minWidth: 0 }}>
                <textarea
                  rows={isCustomSelected ? 3 : 2}
                  placeholder={
                    isCustomSelected
                      ? 'Describe tu respuesta aquí... (o arrastra archivos y pega capturas con Ctrl+V)'
                      : 'Escribe aclaración técnica, matiz o condición aquí... (o arrastra archivos y pega capturas con Ctrl+V)'
                  }
                  value={isCustomSelected ? customText : clarification}
                  onChange={(e) => (isCustomSelected ? setCustomText(e.target.value) : setClarification(e.target.value))}
                  onKeyDown={(e) => {
                    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                      e.preventDefault();
                      e.stopPropagation();
                      handleSaveEdit();
                    }
                  }}
                  style={{
                    width: '100%',
                    padding: '12px 84px 12px 14px',
                    borderRadius: '10px',
                    border: '1px solid #c5c5d3',
                    fontSize: '0.88rem',
                    color: '#0d1c2f',
                    fontFamily: 'inherit',
                    boxSizing: 'border-box',
                    backgroundColor: '#ffffff',
                    minHeight: isCustomSelected ? '84px' : '64px',
                    lineHeight: 1.5,
                    resize: 'vertical',
                    outline: 'none'
                  }}
                />

                <div style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', display: 'flex', alignItems: 'center', gap: '4px', backgroundColor: '#f1f5f9', padding: '3px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                  {isSupported && (
                    <button
                      type="button"
                      onClick={() => toggleVoice(isCustomSelected ? 'custom' : 'clarification')}
                      title={isListening && isDictatingTarget === (isCustomSelected ? 'custom' : 'clarification') ? 'Detener dictado' : 'Dictar por voz'}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        width: '28px',
                        height: '28px',
                        background: isListening && isDictatingTarget === (isCustomSelected ? 'custom' : 'clarification') ? '#ba1a1a' : '#ffffff',
                        color: isListening && isDictatingTarget === (isCustomSelected ? 'custom' : 'clarification') ? '#ffffff' : '#1e3a8a',
                        border: '1px solid #cbd5e1',
                        borderRadius: '6px',
                        cursor: 'pointer'
                      }}
                    >
                      {isListening && isDictatingTarget === (isCustomSelected ? 'custom' : 'clarification') ? <MicOff size={14} /> : <Mic size={14} />}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploading}
                    title="Adjuntar documento o captura (.png, .pdf, .docx)"
                    style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '28px', height: '28px', background: '#ffffff', color: '#1e3a8a', border: '1px solid #cbd5e1', borderRadius: '6px', cursor: isUploading ? 'not-allowed' : 'pointer' }}
                  >
                    {isUploading ? <Loader2 size={14} className="animate-spin text-blue-900" /> : <Paperclip size={14} />}
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleFileUpload(f, f.name);
                      e.target.value = '';
                    }}
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={handleSaveEdit}
                disabled={isSaving}
                title="Guardar y terminar edición (Ctrl + Enter)"
                style={{ padding: '10px 16px', backgroundColor: '#1e3a8a', color: '#ffffff', border: 'none', borderRadius: '10px', fontWeight: 700, fontSize: '0.82rem', cursor: isSaving ? 'wait' : 'pointer', opacity: isSaving ? 0.8 : 1, display: 'inline-flex', alignItems: 'center', gap: '6px', flexShrink: 0, boxShadow: '0 2px 6px rgba(30,58,138,0.2)' }}
              >
                {isSaving ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} strokeWidth={3} />}
                <span>{isSaving ? 'Guardando...' : 'Listo'}</span>
              </button>
            </div>

            {isDragging && (
              <div style={{ padding: '12px', borderRadius: '8px', border: '2px dashed #1e3a8a', backgroundColor: '#dde9ff', textAlign: 'center', fontSize: '0.82rem', color: '#00236f', fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
                <UploadCloud size={18} />
                <span>Suelta aquí los archivos para adjuntarlos a esta respuesta</span>
              </div>
            )}

            <QuestionAttachmentList attachments={attachments} onRemove={handleRemoveAttachment} />
          </div>
        </div>
      )}
    </div>
  );
};
