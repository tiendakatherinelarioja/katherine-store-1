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

import { useCategories } from '../useCategories';

function createChain(resolvedValue) {
  const chain = {
    select: vi.fn(() => chain),
    order: vi.fn(() => chain),
    insert: vi.fn(() => chain),
    update: vi.fn(() => chain),
    delete: vi.fn(() => chain),
    eq: vi.fn(() => chain),
    single: vi.fn(() => Promise.resolve(resolvedValue)),
    then: (resolve, reject) => Promise.resolve(resolvedValue).then(resolve, reject)
  };
  return chain;
}

describe('useCategories', () => {
  beforeEach(() => {
    mockFrom.mockReset();
  });

  it('carga categorias y subcategorias capitalizadas desde Supabase', async () => {
    const catChain = createChain({
      data: [
        { id: 1, nombre: 'maquillaje' },
        { id: 2, nombre: 'termos' }
      ],
      error: null
    });
    const subChain = createChain({
      data: [{ id: 10, nombre: 'labios', categoria_padre: 'Maquillaje' }],
      error: null
    });

    mockFrom.mockReturnValueOnce(catChain).mockReturnValueOnce(subChain);

    const { result } = renderHook(() => useCategories());
    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.categories).toEqual(['Maquillaje', 'Termos']);
    expect(result.current.categoriesList).toEqual([
      { id: 1, nombre: 'Maquillaje' },
      { id: 2, nombre: 'Termos' }
    ]);
    expect(result.current.subcategoriesList).toEqual([
      { id: 10, nombre: 'Labios', categoria_padre: 'Maquillaje' }
    ]);
  });

  it('usa categorias por defecto cuando la tabla categorias no existe', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const missingChain = createChain({
      data: null,
      error: { code: 'PGRST116', message: 'relation "categorias" does not exist' }
    });
    mockFrom.mockReturnValue(missingChain);

    const { result } = renderHook(() => useCategories());
    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.categories).toEqual([
      'Maquillaje',
      'Manicura',
      'Ropa',
      'Accesorios',
      'Termos'
    ]);
    warnSpy.mockRestore();
  });

  it('ejecuta addCategory, updateCategory con cascada en productos y deleteCategory reasignando a otros', async () => {
    const catData = [{ id: 1, nombre: 'Maquillaje' }];
    const subData = [];

    const insertCatChain = createChain({ error: null });
    const updateCatChain = createChain({ error: null });
    const cascadeProdUpdateChain = createChain({ error: null });
    const deleteCatChain = createChain({ error: null });
    const reassignProdChain = createChain({ error: null });

    let mode = 'init';
    mockFrom.mockImplementation((table) => {
      if (table === 'categorias') {
        if (mode === 'add') {
          mode = 'refresh';
          return insertCatChain;
        }
        if (mode === 'update') {
          mode = 'update-cascade';
          return updateCatChain;
        }
        if (mode === 'delete') {
          mode = 'delete-reassign';
          return deleteCatChain;
        }
        return createChain({ data: catData, error: null });
      }
      if (table === 'subcategorias') {
        return createChain({ data: subData, error: null });
      }
      if (table === 'productos') {
        if (mode === 'update-cascade') {
          mode = 'refresh';
          return cascadeProdUpdateChain;
        }
        if (mode === 'delete-reassign') {
          mode = 'refresh';
          return reassignProdChain;
        }
      }
      return createChain({ data: [], error: null });
    });

    const { result } = renderHook(() => useCategories());
    await waitFor(() => expect(result.current.loading).toBe(false));

    mode = 'add';
    await act(async () => {
      await result.current.addCategory('  perfumes  ');
    });
    expect(insertCatChain.insert).toHaveBeenCalledWith([{ nombre: 'Perfumes' }]);

    mode = 'update';
    await act(async () => {
      await result.current.updateCategory('Maquillaje', 'cosmetica');
    });
    expect(updateCatChain.update).toHaveBeenCalledWith({ nombre: 'Cosmetica' });
    expect(updateCatChain.eq).toHaveBeenCalledWith('nombre', 'Maquillaje');
    expect(cascadeProdUpdateChain.update).toHaveBeenCalledWith({ categoria: 'cosmetica' });
    expect(cascadeProdUpdateChain.eq).toHaveBeenCalledWith('categoria', 'maquillaje');

    mode = 'delete';
    await act(async () => {
      await result.current.deleteCategory('Cosmetica');
    });
    expect(deleteCatChain.delete).toHaveBeenCalled();
    expect(deleteCatChain.eq).toHaveBeenCalledWith('nombre', 'Cosmetica');
    expect(reassignProdChain.update).toHaveBeenCalledWith({ categoria: 'otros' });
    expect(reassignProdChain.eq).toHaveBeenCalledWith('categoria', 'cosmetica');
  });

  it('ejecuta addSubcategory, updateSubcategory y deleteSubcategory desvinculando productos', async () => {
    const insertSubChain = createChain({ error: null });
    const updateSubChain = createChain({ error: null });
    const selectSubInfoChain = createChain({ data: { nombre: 'Labios' }, error: null });
    const deleteSubChain = createChain({ error: null });
    const clearProdSubChain = createChain({ error: null });

    let step = 'init';
    mockFrom.mockImplementation((table) => {
      if (table === 'categorias') {
        return createChain({ data: [{ id: 1, nombre: 'Maquillaje' }], error: null });
      }
      if (table === 'subcategorias') {
        if (step === 'addSub') {
          step = 'refresh';
          return insertSubChain;
        }
        if (step === 'updateSub') {
          step = 'refresh';
          return updateSubChain;
        }
        if (step === 'deleteSubInfo') {
          step = 'deleteSubRow';
          return selectSubInfoChain;
        }
        if (step === 'deleteSubRow') {
          step = 'clearProdSub';
          return deleteSubChain;
        }
        return createChain({
          data: [{ id: 5, nombre: 'Labios', categoria_padre: 'Maquillaje' }],
          error: null
        });
      }
      if (table === 'productos' && step === 'clearProdSub') {
        step = 'refresh';
        return clearProdSubChain;
      }
      return createChain({ data: [], error: null });
    });

    const { result } = renderHook(() => useCategories());
    await waitFor(() => expect(result.current.loading).toBe(false));

    step = 'addSub';
    await act(async () => {
      await result.current.addSubcategory('ojos', 'Maquillaje');
    });
    expect(insertSubChain.insert).toHaveBeenCalledWith([
      { nombre: 'Ojos', categoria_padre: 'Maquillaje' }
    ]);

    step = 'updateSub';
    await act(async () => {
      await result.current.updateSubcategory(5, 'labiales');
    });
    expect(updateSubChain.update).toHaveBeenCalledWith({ nombre: 'Labiales' });
    expect(updateSubChain.eq).toHaveBeenCalledWith('id', 5);

    step = 'deleteSubInfo';
    await act(async () => {
      await result.current.deleteSubcategory(5);
    });
    expect(deleteSubChain.delete).toHaveBeenCalled();
    expect(deleteSubChain.eq).toHaveBeenCalledWith('id', 5);
    expect(clearProdSubChain.update).toHaveBeenCalledWith({ subcategoria: null });
    expect(clearProdSubChain.eq).toHaveBeenCalledWith('subcategoria', 'labios');
  });
});
