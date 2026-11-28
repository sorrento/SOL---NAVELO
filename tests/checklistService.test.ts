import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/config/firebase', () => ({
  getApiUrl: (path: string) => `https://api.test.local${path}`,
  getApiAuthHeaders: vi.fn(async (extra: Record<string, string> = {}) => ({
    ...extra,
    Authorization: 'Bearer test-token'
  }))
}));

import {
  extractChecklistTasksHeuristically,
  generateChecklistTasks
} from '../src/services/checklistService';
import { getApiAuthHeaders } from '../src/config/firebase';

describe('extractChecklistTasksHeuristically', () => {
  it('retorna arreglo vacío cuando la entrada está en blanco', () => {
    expect(extractChecklistTasksHeuristically('   \n  \t ')).toEqual([]);
  });

  it('extrae tareas válidas con viñetas o numeración y filtra por longitud (>15 y <180)', () => {
    const exact15 = 'a'.repeat(15);
    const exact16 = 'b'.repeat(16);
    const exact179 = 'c'.repeat(179);
    const exact180 = 'd'.repeat(180);

    const input = [
      '- Revisar logs de autenticación en producción',
      '1. Validar respuesta del endpoint de usuarios',
      `- ${exact15}`,
      `- ${exact16}`,
      `* ${exact179}`,
      `* ${exact180}`
    ].join('\n');

    expect(extractChecklistTasksHeuristically(input)).toEqual([
      'Revisar logs de autenticación en producción',
      'Validar respuesta del endpoint de usuarios',
      exact16,
      exact179
    ]);
  });

  it('separa oraciones por puntuación final cuando empiezan con mayúscula', () => {
    const input = 'Verificar credenciales de staging. Actualizar variables en producción!';

    expect(extractChecklistTasksHeuristically(input)).toEqual([
      'Verificar credenciales de staging.',
      'Actualizar variables en producción!'
    ]);
  });
});

describe('generateChecklistTasks', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('retorna vacío con source heuristic sin llamar a fetch si la descripción está en blanco', async () => {
    const mockFetch = vi.fn();

    const result = await generateChecklistTasks('   \n  ', mockFetch as unknown as typeof fetch);

    expect(result).toEqual({ tasks: [], source: 'heuristic' });
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('retorna tareas de IA normalizadas cuando el backend responde ok con tareas válidas', async () => {
    const mockFetch = vi.fn(async () => ({
      ok: true,
      json: async () => ({
        tasks: ['  Crear servicio de checklist  ', '', 'Agregar pruebas unitarias']
      })
    }));

    const result = await generateChecklistTasks(
      'Descripción suficientemente larga para prueba',
      mockFetch as unknown as typeof fetch
    );

    expect(getApiAuthHeaders).toHaveBeenCalledWith({ 'Content-Type': 'application/json' });
    expect(mockFetch).toHaveBeenCalledWith(
      'https://api.test.local/api/v1/ai/checklist',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ description: 'Descripción suficientemente larga para prueba' })
      })
    );
    expect(result).toEqual({
      tasks: ['Crear servicio de checklist', 'Agregar pruebas unitarias'],
      source: 'ai'
    });
  });

  it('usa extracción heurística cuando el backend responde con status HTTP no-ok', async () => {
    const mockFetch = vi.fn(async () => ({
      ok: false,
      status: 500
    }));

    const result = await generateChecklistTasks(
      '- Revisar configuración de CORS en storage',
      mockFetch as unknown as typeof fetch
    );

    expect(result).toEqual({
      tasks: ['Revisar configuración de CORS en storage'],
      source: 'heuristic'
    });
  });

  it('usa extracción heurística cuando el backend devuelve tasks vacío', async () => {
    const mockFetch = vi.fn(async () => ({
      ok: true,
      json: async () => ({ tasks: ['   ', ''] })
    }));

    const result = await generateChecklistTasks(
      '- Confirmar despliegue en Cloud Run',
      mockFetch as unknown as typeof fetch
    );

    expect(result).toEqual({
      tasks: ['Confirmar despliegue en Cloud Run'],
      source: 'heuristic'
    });
  });

  it('usa extracción heurística cuando fetch lanza un error de red', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const mockFetch = vi.fn(async () => {
      throw new Error('Network error');
    });

    const result = await generateChecklistTasks(
      '- Configurar variables de entorno en staging\n- Verificar despliegue',
      mockFetch as unknown as typeof fetch
    );

    expect(result).toEqual({
      tasks: ['Configurar variables de entorno en staging', 'Verificar despliegue'],
      source: 'heuristic'
    });
    expect(warnSpy).toHaveBeenCalledOnce();
    warnSpy.mockRestore();
  });
});
