import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';

const { mockFrom } = vi.hoisted(() => ({
  mockFrom: vi.fn()
}));

vi.mock('../../services/supabaseClient', () => ({
  supabase: {
    from: mockFrom
  }
}));

import { useAnnouncements } from '../useAnnouncements';

function createChain(resolvedValue) {
  const chain = {
    select: vi.fn(() => chain),
    order: vi.fn(() => chain),
    insert: vi.fn(() => chain),
    update: vi.fn(() => chain),
    delete: vi.fn(() => chain),
    eq: vi.fn(() => chain),
    then: (resolve, reject) => Promise.resolve(resolvedValue).then(resolve, reject)
  };
  return chain;
}

describe('useAnnouncements', () => {
  beforeEach(() => {
    mockFrom.mockReset();
    localStorage.clear();
  });

  it('lee anuncios de Supabase y guarda cache con TTL de 1 hora', async () => {
    const dbRows = [{ id: 1, texto: 'Promo lanzamiento', activo: true, link: '#' }];
    mockFrom.mockReturnValueOnce(createChain({ data: dbRows, error: null }));

    const { result } = renderHook(() => useAnnouncements());
    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(mockFrom).toHaveBeenCalledWith('anuncios');
    expect(result.current.announcements).toEqual(dbRows);
    expect(result.current.usingFallback).toBe(false);

    const cached = JSON.parse(localStorage.getItem('katherine_anuncios_cache'));
    expect(cached.data).toEqual(dbRows);
    expect(typeof cached.timestamp).toBe('number');
  });

  it('usa cache vigente (< 1h) sin consultar Supabase', async () => {
    localStorage.setItem(
      'katherine_anuncios_cache',
      JSON.stringify({
        timestamp: Date.now(),
        data: [{ id: 9, texto: 'Anuncio cacheado', activo: true, link: '#' }]
      })
    );

    const { result } = renderHook(() => useAnnouncements());
    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.announcements).toHaveLength(1);
    expect(result.current.announcements[0].texto).toBe('Anuncio cacheado');
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it('hace fallback a localStorage cuando la tabla anuncios no existe', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    mockFrom.mockReturnValueOnce(
      createChain({
        data: null,
        error: { code: 'PGRST116', message: 'relation "anuncios" does not exist' }
      })
    );

    const { result } = renderHook(() => useAnnouncements());
    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.usingFallback).toBe(true);
    expect(result.current.announcements.length).toBeGreaterThan(0);
    expect(JSON.parse(localStorage.getItem('katherine_anuncios'))).toEqual(
      result.current.announcements
    );

    // Operaciones CRUD en modo fallback local
    await act(async () => {
      await result.current.addAnnouncement('Nuevo local', '/catalogo');
    });
    const added = result.current.announcements.find((a) => a.texto === 'Nuevo local');
    expect(added).toBeDefined();

    await act(async () => {
      await result.current.updateAnnouncement(added.id, { texto: 'Editado local' });
    });
    expect(result.current.announcements.find((a) => a.id === added.id).texto).toBe('Editado local');

    await act(async () => {
      await result.current.deleteAnnouncement(added.id);
    });
    expect(result.current.announcements.find((a) => a.id === added.id)).toBeUndefined();
    warnSpy.mockRestore();
  });

  it('ejecuta addAnnouncement, updateAnnouncement y deleteAnnouncement contra Supabase', async () => {
    const row1 = { id: 1, texto: 'Inicial', activo: true, link: '#' };
    const row2 = { id: 2, texto: 'Segundo', activo: true, link: '/promo' };

    const initChain = createChain({ data: [row1], error: null });
    const insertChain = createChain({ error: null });
    const afterInsertChain = createChain({ data: [row1, row2], error: null });
    const updateChain = createChain({ error: null });
    const afterUpdateChain = createChain({
      data: [{ ...row1, texto: 'Actualizado' }, row2],
      error: null
    });
    const deleteChain = createChain({ error: null });
    const afterDeleteChain = createChain({ data: [row2], error: null });

    mockFrom
      .mockReturnValueOnce(initChain)
      .mockReturnValueOnce(insertChain)
      .mockReturnValueOnce(afterInsertChain)
      .mockReturnValueOnce(updateChain)
      .mockReturnValueOnce(afterUpdateChain)
      .mockReturnValueOnce(deleteChain)
      .mockReturnValueOnce(afterDeleteChain);

    const { result } = renderHook(() => useAnnouncements());
    await waitFor(() => expect(result.current.loading).toBe(false));

    await act(async () => {
      await result.current.addAnnouncement('Segundo', '/promo');
    });
    expect(insertChain.insert).toHaveBeenCalledWith([
      { texto: 'Segundo', link: '/promo', activo: true }
    ]);

    await act(async () => {
      await result.current.updateAnnouncement(1, { texto: 'Actualizado' });
    });
    expect(updateChain.update).toHaveBeenCalledWith({ texto: 'Actualizado' });
    expect(updateChain.eq).toHaveBeenCalledWith('id', 1);

    await act(async () => {
      await result.current.deleteAnnouncement(1);
    });
    expect(deleteChain.delete).toHaveBeenCalled();
    expect(deleteChain.eq).toHaveBeenCalledWith('id', 1);
    expect(result.current.announcements).toEqual([row2]);
  });
});
