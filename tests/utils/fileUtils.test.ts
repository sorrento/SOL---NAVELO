import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { copyImageToClipboard, downloadFileCleanly } from '../../src/utils/fileUtils';

describe('downloadFileCleanly', () => {
  let clickMock: ReturnType<typeof vi.fn>;
  let createdAnchor: { href: string; download: string; click: ReturnType<typeof vi.fn> };
  let appendChildMock: ReturnType<typeof vi.fn>;
  let removeChildMock: ReturnType<typeof vi.fn>;
  let createObjectURLMock: ReturnType<typeof vi.fn>;
  let revokeObjectURLMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    clickMock = vi.fn();
    createdAnchor = { href: '', download: '', click: clickMock };
    appendChildMock = vi.fn();
    removeChildMock = vi.fn();
    createObjectURLMock = vi.fn(() => 'blob:mock-url');
    revokeObjectURLMock = vi.fn();

    vi.stubGlobal('document', {
      createElement: vi.fn(() => createdAnchor),
      body: {
        appendChild: appendChildMock,
        removeChild: removeChildMock
      }
    });
    vi.stubGlobal('window', {
      URL: {
        createObjectURL: createObjectURLMock,
        revokeObjectURL: revokeObjectURLMock
      }
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('descarga via blob URL y revoca el objeto cuando fetch responde ok', async () => {
    const blob = new Blob(['contenido'], { type: 'text/plain' });
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: true, blob: async () => blob }))
    );

    await downloadFileCleanly('https://cdn.test/archivo.txt', 'reporte.txt');

    expect(createObjectURLMock).toHaveBeenCalledWith(blob);
    expect(createdAnchor.href).toBe('blob:mock-url');
    expect(createdAnchor.download).toBe('reporte.txt');
    expect(clickMock).toHaveBeenCalledOnce();
    expect(revokeObjectURLMock).toHaveBeenCalledWith('blob:mock-url');
  });

  it('usa fallback de enlace directo cuando fetch falla o responde no-ok', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: false, status: 403 }))
    );

    await downloadFileCleanly('https://cdn.test/archivo.txt', '');

    expect(createObjectURLMock).not.toHaveBeenCalled();
    expect(createdAnchor.href).toBe('https://cdn.test/archivo.txt');
    expect(createdAnchor.download).toBe('download');
    expect(clickMock).toHaveBeenCalledOnce();
  });
});

describe('copyImageToClipboard', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('lanza error explícito si la descarga HTTP de la imagen falla', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: false, status: 404 }))
    );

    await expect(copyImageToClipboard('https://cdn.test/missing.png')).rejects.toThrow(
      'Error HTTP 404 al descargar imagen.'
    );
  });

  it('escribe el blob PNG directamente en el portapapeles sin reconversión', async () => {
    const pngBlob = new Blob(['png-bytes'], { type: 'image/png' });
    const writeMock = vi.fn(async () => {});
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, blob: async () => pngBlob })));
    vi.stubGlobal('navigator', { clipboard: { write: writeMock } });
    vi.stubGlobal(
      'ClipboardItem',
      class FakeClipboardItem {
        items: Record<string, Blob>;
        constructor(items: Record<string, Blob>) {
          this.items = items;
        }
      }
    );

    await copyImageToClipboard('https://cdn.test/ok.png');

    expect(writeMock).toHaveBeenCalledOnce();
    const arg = writeMock.mock.calls[0][0][0];
    expect(arg.items['image/png']).toBe(pngBlob);
  });
});
