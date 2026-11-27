import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractChecklistTasksHeuristically,
  generateChecklistTasks
} from '../src/services/checklistService.ts';

test('extractChecklistTasksHeuristically returns empty array for blank input', () => {
  assert.deepEqual(extractChecklistTasksHeuristically('   \n  '), []);
});

test('extractChecklistTasksHeuristically extracts valid bullet and numbered tasks', () => {
  const input = [
    '- Revisar logs de autenticación en producción',
    '1. Validar respuesta del endpoint de usuarios',
    'Corto',
    `* ${'a'.repeat(185)}`
  ].join('\n');

  const result = extractChecklistTasksHeuristically(input);

  assert.deepEqual(result, [
    'Revisar logs de autenticación en producción',
    'Validar respuesta del endpoint de usuarios'
  ]);
});

test('generateChecklistTasks returns ai tasks when backend succeeds', async () => {
  const mockFetch = async () => ({
    ok: true,
    json: async () => ({ tasks: ['  Crear servicio de checklist  ', 'Agregar pruebas unitarias'] })
  });

  const result = await generateChecklistTasks('Descripción suficientemente larga para prueba', mockFetch);

  assert.deepEqual(result, {
    tasks: ['Crear servicio de checklist', 'Agregar pruebas unitarias'],
    source: 'ai'
  });
});

test('generateChecklistTasks falls back to heuristic extraction when backend fails', async () => {
  const mockFetch = async () => {
    throw new Error('Network error');
  };

  const result = await generateChecklistTasks(
    '- Configurar variables de entorno en staging\n- Verificar despliegue',
    mockFetch
  );

  assert.deepEqual(result, {
    tasks: [
      'Configurar variables de entorno en staging',
      'Verificar despliegue'
    ],
    source: 'heuristic'
  });
});
