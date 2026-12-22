import { describe, it, expect, vi, afterEach } from 'vitest';
import { compressToWebP } from '../imageProcessor';

describe('imageProcessor - compressToWebP', () => {
  const originalFileReader = global.FileReader;
  const originalImage = global.Image;

  afterEach(() => {
    global.FileReader = originalFileReader;
    global.Image = originalImage;
    vi.restoreAllMocks();
  });

  it('rechaza tipos MIME no permitidos como image/svg+xml y text/plain', async () => {
    const svgFile = new File(['<svg></svg>'], 'vector.svg', { type: 'image/svg+xml' });
    const txtFile = new File(['hola'], 'nota.txt', { type: 'text/plain' });

    await expect(compressToWebP(svgFile)).rejects.toThrow('Tipo de archivo no permitido');
    await expect(compressToWebP(txtFile)).rejects.toThrow('Tipo de archivo no permitido');
  });

  it('rechaza archivos cuyo tamano excede los 15MB', async () => {
    const oversizedFile = new File(['x'], 'enorme.jpg', { type: 'image/jpeg' });
    Object.defineProperty(oversizedFile, 'size', { value: 16 * 1024 * 1024 });

    await expect(compressToWebP(oversizedFile)).rejects.toThrow('El archivo es demasiado grande');
  });

  it('comprime y escala correctamente a WebP usando FileReader, Image y Canvas', async () => {
    const mockBlob = new Blob(['webp-binary'], { type: 'image/webp' });
    const drawImageMock = vi.fn();
    const toBlobMock = vi.fn((cb) => cb(mockBlob));

    const fakeCanvas = {
      width: 0,
      height: 0,
      getContext: vi.fn(() => ({ drawImage: drawImageMock })),
      toBlob: toBlobMock
    };

    const originalCreateElement = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((tag) => {
      if (tag === 'canvas') return fakeCanvas;
      return originalCreateElement(tag);
    });

    class MockFileReader {
      readAsDataURL() {
        queueMicrotask(() => {
          this.onload?.({ target: { result: 'data:image/jpeg;base64,abc' } });
        });
      }
    }

    class MockImage {
      constructor() {
        this.width = 2000;
        this.height = 1000;
      }
      set src(_val) {
        queueMicrotask(() => {
          this.onload?.();
        });
      }
    }

    global.FileReader = MockFileReader;
    global.Image = MockImage;

    const validFile = new File(['img-bytes'], 'producto.jpg', { type: 'image/jpeg' });
    const result = await compressToWebP(validFile, { maxWidth: 1000, maxHeight: 1000, quality: 0.75 });

    expect(result).toBe(mockBlob);
    expect(fakeCanvas.width).toBe(1000);
    expect(fakeCanvas.height).toBe(500);
    expect(drawImageMock).toHaveBeenCalledTimes(1);
    expect(toBlobMock).toHaveBeenCalledWith(expect.any(Function), 'image/webp', 0.75);
  });

  it('rechaza si toBlob retorna null o si la imagen esta corrupta', async () => {
    const fakeCanvas = {
      width: 0,
      height: 0,
      getContext: vi.fn(() => ({ drawImage: vi.fn() })),
      toBlob: vi.fn((cb) => cb(null))
    };

    const originalCreateElement = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((tag) => {
      if (tag === 'canvas') return fakeCanvas;
      return originalCreateElement(tag);
    });

    class MockFileReader {
      readAsDataURL() {
        queueMicrotask(() => {
          this.onload?.({ target: { result: 'data:image/png;base64,abc' } });
        });
      }
    }

    class MockImageOk {
      constructor() {
        this.width = 500;
        this.height = 800;
      }
      set src(_val) {
        queueMicrotask(() => {
          this.onload?.();
        });
      }
    }

    global.FileReader = MockFileReader;
    global.Image = MockImageOk;

    const pngFile = new File(['img'], 'foto.png', { type: 'image/png' });
    await expect(compressToWebP(pngFile)).rejects.toThrow('Error al convertir la imagen a WebP.');

    class MockImageBroken {
      set src(_val) {
        queueMicrotask(() => {
          this.onerror?.();
        });
      }
    }

    global.Image = MockImageBroken;
    await expect(compressToWebP(pngFile)).rejects.toThrow('El archivo de imagen está corrupto');
  });
});
