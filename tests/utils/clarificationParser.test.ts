import { describe, expect, it } from 'vitest';
import { extractClarificationFromMarkdown } from '../../src/utils/clarificationParser';

describe('extractClarificationFromMarkdown', () => {
  it('retorna vacío cuando el texto está en blanco', () => {
    expect(extractClarificationFromMarkdown('   \r\n  ')).toEqual({
      understandingMarkdown: '',
      questions: []
    });
  });

  it('separa entendimiento y preguntas numeradas bajo encabezado explícito de dudas', () => {
    const raw = [
      '## Entendimiento',
      'El módulo debe exportar reportes mensuales.',
      '---',
      '### Preguntas por confirmar',
      '1. ¿El reporte incluye tickets archivados?',
      '   - Opción A: sí',
      '   - Opción B: no',
      '2. ¿Qué zona horaria usamos?'
    ].join('\n');

    const result = extractClarificationFromMarkdown(raw);

    expect(result.understandingMarkdown).toBe(
      '## Entendimiento\nEl módulo debe exportar reportes mensuales.'
    );
    expect(result.questions).toEqual([
      '¿El reporte incluye tickets archivados?\n- Opción A: sí\n- Opción B: no',
      '¿Qué zona horaria usamos?'
    ]);
  });

  it('limpia logs de herramientas del agente y links file:/// locales', () => {
    const raw = [
      'Viewed src/App.tsx',
      'Searched handleSubmit',
      '## Resumen',
      'Revisamos [slaUtils.ts](file:///c:/repo/src/utils/slaUtils.ts).',
      '### Dudas',
      '- ¿Mantenemos el límite de 24h?'
    ].join('\n');

    const result = extractClarificationFromMarkdown(raw);

    expect(result.understandingMarkdown).toBe(
      '## Resumen\nRevisamos `slaUtils.ts`.'
    );
    expect(result.questions).toEqual(['¿Mantenemos el límite de 24h?']);
  });

  it('usa separador --- como fallback cuando no hay encabezado de dudas', () => {
    const raw = [
      'Propuesta de cambio en el formulario.',
      '---',
      '1. ¿Confirmas el nuevo texto del botón?'
    ].join('\n');

    const result = extractClarificationFromMarkdown(raw);

    expect(result.understandingMarkdown).toBe('Propuesta de cambio en el formulario.');
    expect(result.questions).toEqual(['¿Confirmas el nuevo texto del botón?']);
  });

  it('devuelve el markdown completo y sin preguntas cuando no detecta preguntas', () => {
    const raw = 'Todo claro, procedemos con la implementación.';

    expect(extractClarificationFromMarkdown(raw)).toEqual({
      understandingMarkdown: 'Todo claro, procedemos con la implementación.',
      questions: []
    });
  });
});
