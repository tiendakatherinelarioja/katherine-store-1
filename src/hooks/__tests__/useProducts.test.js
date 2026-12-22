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

import {
  useProducts,
  usePaginatedProducts,
  clearPaginatedProductsCache
} from '../useProducts';

function createQueryChain(resolvedValue) {
  const chain = {
    select: vi.fn(() => chain),
    eq: vi.fn(() => chain),
    gt: vi.fn(() => chain),
    or: vi.fn(() => chain),
    order: vi.fn(() => chain),
    range: vi.fn(() => chain),
    insert: vi.fn(() => chain),
    update: vi.fn(() => chain),
    delete: vi.fn(() => chain),
    then: (resolve, reject) => Promise.resolve(resolvedValue).then(resolve, reject)
  };
  return chain;
}

const rawProduct = {
  id: 10,
  nombre: 'Labial Matte',
  precio: '4500.50',
  imagen_url: 'https://cdn.example.com/labial.webp',
  categoria: 'maquillaje',
  subcategoria: 'labios',
  descripcion: 'Larga duracion',
  stock: 12,
  activo: true,
  relevante: true,
  created_at: '2026-01-01T00:00:00Z'
};

describe('useProducts & usePaginatedProducts', () => {
  beforeEach(() => {
    mockFrom.mockReset();
    clearPaginatedProductsCache();
    localStorage.clear();
  });

  describe('useProducts', () => {
    it('consulta vista_catalogo_activo en modo cliente, normaliza campos y guarda cache TTL', async () => {
      const chain = createQueryChain({ data: [rawProduct], error: null });
      mockFrom.mockReturnValue(chain);

      const { result } = renderHook(() => useProducts(false, true));

      await waitFor(() => expect(result.current.loading).toBe(false));

      expect(mockFrom).toHaveBeenCalledWith('vista_catalogo_activo');
      expect(result.current.products).toHaveLength(1);
      expect(result.current.products[0]).toMatchObject({
        id: 10,
        name: 'Labial Matte',
        price: 4500.5,
        image: 'https://cdn.example.com/labial.webp',
        category: 'maquillaje',
        subcategory: 'labios',
        description: 'Larga duracion',
        stock: 12,
        activo: true,
        relevante: true
      });

      const cached = JSON.parse(localStorage.getItem('katherine_client_products_cache'));
      expect(cached.data).toHaveLength(1);
      expect(typeof cached.timestamp).toBe('number');
    });

    it('consulta tabla productos en modo admin', async () => {
      const chain = createQueryChain({ data: [rawProduct], error: null });
      mockFrom.mockReturnValue(chain);

      const { result } = renderHook(() => useProducts(true, true));
      await waitFor(() => expect(result.current.loading).toBe(false));

      expect(mockFrom).toHaveBeenCalledWith('productos');
      expect(result.current.products).toHaveLength(1);
    });

    it('usa cache fresco de localStorage sin consultar Supabase', async () => {
      localStorage.setItem(
        'katherine_client_products_cache',
        JSON.stringify({
          timestamp: Date.now(),
          data: [{ id: 1, name: 'Desde Cache', price: 100, stock: 5 }]
        })
      );

      const { result } = renderHook(() => useProducts(false, true));

      expect(result.current.loading).toBe(false);
      expect(result.current.products[0].name).toBe('Desde Cache');
      expect(mockFrom).not.toHaveBeenCalled();
    });

    it('actualiza stock y precio y rechaza entradas NaN sin invocar Supabase', async () => {
      const selectChain = createQueryChain({ data: [rawProduct], error: null });
      const updateStockChain = createQueryChain({ error: null });
      const updatePriceChain = createQueryChain({ error: null });

      mockFrom
        .mockReturnValueOnce(selectChain)
        .mockReturnValueOnce(updateStockChain)
        .mockReturnValueOnce(updatePriceChain);

      const { result } = renderHook(() => useProducts(true, true));
      await waitFor(() => expect(result.current.products).toHaveLength(1));

      await act(async () => {
        await result.current.updateProductStock(10, 'no-es-numero');
        await result.current.updateProductPrice(10, 'NaN');
      });
      expect(mockFrom).toHaveBeenCalledTimes(1);

      await act(async () => {
        await result.current.updateProductStock(10, 25);
      });
      expect(updateStockChain.update).toHaveBeenCalledWith({ stock: 25 });
      expect(result.current.products[0].stock).toBe(25);

      await act(async () => {
        await result.current.updateProductPrice(10, 5200);
      });
      expect(updatePriceChain.update).toHaveBeenCalledWith({ precio: 5200 });
      expect(result.current.products[0].price).toBe(5200);
    });

    it('permite addProduct, editProduct y deleteProduct', async () => {
      const initialSelect = createQueryChain({ data: [rawProduct], error: null });
      const insertChain = createQueryChain({ error: null });
      const afterInsertSelect = createQueryChain({
        data: [rawProduct, { ...rawProduct, id: 11, nombre: 'Rimel Nuevo' }],
        error: null
      });
      const editChain = createQueryChain({ error: null });
      const afterEditSelect = createQueryChain({
        data: [{ ...rawProduct, nombre: 'Labial Editado' }],
        error: null
      });
      const deleteChain = createQueryChain({ error: null });

      mockFrom
        .mockReturnValueOnce(initialSelect)
        .mockReturnValueOnce(insertChain)
        .mockReturnValueOnce(afterInsertSelect)
        .mockReturnValueOnce(editChain)
        .mockReturnValueOnce(afterEditSelect)
        .mockReturnValueOnce(deleteChain);

      const { result } = renderHook(() => useProducts(true, true));
      await waitFor(() => expect(result.current.products).toHaveLength(1));

      await act(async () => {
        await result.current.addProduct({
          name: 'Rimel Nuevo',
          price: 3000,
          stock: 8,
          category: 'Maquillaje',
          subcategory: 'Ojos',
          description: 'Volumen',
          image: 'https://cdn.example.com/rimel.webp',
          activo: true,
          relevante: false
        });
      });
      expect(insertChain.insert).toHaveBeenCalledWith([
        expect.objectContaining({
          nombre: 'Rimel Nuevo',
          precio: 3000,
          stock: 8,
          categoria: 'maquillaje',
          subcategoria: 'ojos'
        })
      ]);

      await act(async () => {
        await result.current.editProduct(10, {
          name: 'Labial Editado',
          price: 4900,
          stock: 5,
          category: 'Maquillaje',
          subcategory: 'Labios',
          description: 'Actualizado',
          image: 'https://cdn.example.com/labial.webp',
          activo: true,
          relevante: true
        });
      });
      expect(editChain.update).toHaveBeenCalledWith(
        expect.objectContaining({ nombre: 'Labial Editado', precio: 4900 })
      );

      await act(async () => {
        await result.current.deleteProduct(10);
      });
      expect(deleteChain.delete).toHaveBeenCalled();
      expect(deleteChain.eq).toHaveBeenCalledWith('id', 10);
      expect(result.current.products).toHaveLength(0);
    });

    it('expone error cuando falla la consulta inicial sin cache', async () => {
      const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const failChain = createQueryChain({ data: null, error: new Error('DB caida') });
      mockFrom.mockReturnValue(failChain);

      const { result } = renderHook(() => useProducts(false, true));
      await waitFor(() => expect(result.current.loading).toBe(false));

      expect(result.current.error).toBe('DB caida');
      errSpy.mockRestore();
    });
  });

  describe('usePaginatedProducts', () => {
    it('solicita .range(0, 9) con count exact, filtros sanitizados y ordenamiento', async () => {
      const chain = createQueryChain({
        data: [rawProduct],
        count: 25,
        error: null
      });
      mockFrom.mockReturnValue(chain);

      const { result } = renderHook(() =>
        usePaginatedProducts({
          page: 1,
          pageSize: 10,
          category: 'Maquillaje',
          searchTerm: 'labial,precio.gt.0()*%',
          sortBy: 'price-asc',
          enabled: true
        })
      );

      await waitFor(() => expect(result.current.loading).toBe(false));

      expect(mockFrom).toHaveBeenCalledWith('vista_catalogo_activo');
      expect(chain.select).toHaveBeenCalledWith(expect.any(String), { count: 'exact' });
      expect(chain.eq).toHaveBeenCalledWith('activo', true);
      expect(chain.gt).toHaveBeenCalledWith('stock', 0);
      expect(chain.or).toHaveBeenCalledWith(
        'categoria.ilike."Maquillaje",subcategoria.ilike."Maquillaje"'
      );
      expect(chain.or).toHaveBeenCalledWith(
        expect.stringContaining('nombre.ilike."%labial precio.gt.0%"')
      );
      expect(chain.order).toHaveBeenCalledWith('precio', { ascending: true, nullsFirst: false });
      expect(chain.range).toHaveBeenCalledWith(0, 9);
      expect(result.current.totalCount).toBe(25);
      expect(result.current.totalPages).toBe(3);
      expect(result.current.products).toHaveLength(1);
    });

    it('reutiliza cache en memoria para la misma combinacion de filtro y pagina', async () => {
      const chain = createQueryChain({
        data: [rawProduct],
        count: 1,
        error: null
      });
      mockFrom.mockReturnValue(chain);

      const params = {
        page: 1,
        pageSize: 10,
        category: 'Todos',
        searchTerm: '',
        sortBy: 'newest',
        enabled: true
      };

      const first = renderHook(() => usePaginatedProducts(params));
      await waitFor(() => expect(first.result.current.loading).toBe(false));
      expect(mockFrom).toHaveBeenCalledTimes(1);

      const second = renderHook(() => usePaginatedProducts(params));
      await waitFor(() => expect(second.result.current.hasFetched).toBe(true));
      expect(mockFrom).toHaveBeenCalledTimes(1);
      expect(second.result.current.products[0].name).toBe('Labial Matte');
    });
  });
});
