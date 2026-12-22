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

import { useWebDiscount } from '../useWebDiscount';

function createChain(resolvedValue) {
  const chain = {
    select: vi.fn(() => chain),
    eq: vi.fn(() => chain),
    upsert: vi.fn(() => chain),
    maybeSingle: vi.fn(() => Promise.resolve(resolvedValue)),
    single: vi.fn(() => Promise.resolve(resolvedValue))
  };
  return chain;
}

describe('useWebDiscount', () => {
  beforeEach(() => {
    mockFrom.mockReset();
    localStorage.clear();
  });

  it('evalua isDiscountActive para activo permanente e inactivo', async () => {
    mockFrom.mockReturnValueOnce(
      createChain({
        data: { id: 1, activo: true, tipo: 'porcentaje', valor: 15, con_fechas: false },
        error: null
      })
    );

    const { result } = renderHook(() => useWebDiscount());
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.isDiscountActive).toBe(true);

    mockFrom.mockReturnValueOnce(
      createChain({
        data: { id: 1, activo: false, tipo: 'porcentaje', valor: 15, con_fechas: false },
        error: null
      })
    );

    const inactive = renderHook(() => useWebDiscount());
    await waitFor(() => expect(inactive.result.current.loading).toBe(false));
    expect(inactive.result.current.isDiscountActive).toBe(false);
  });

  it('evalua isDiscountActive correctamente para rangos de fecha futuro, vigente y expirado', async () => {
    const now = Date.now();
    const hour = 60 * 60 * 1000;

    // Futuro
    mockFrom.mockReturnValueOnce(
      createChain({
        data: {
          id: 1,
          activo: true,
          tipo: 'porcentaje',
          valor: 10,
          con_fechas: true,
          fecha_inicio: new Date(now + hour).toISOString(),
          fecha_fin: new Date(now + 2 * hour).toISOString()
        },
        error: null
      })
    );
    const future = renderHook(() => useWebDiscount());
    await waitFor(() => expect(future.result.current.loading).toBe(false));
    expect(future.result.current.isDiscountActive).toBe(false);

    // Vigente
    mockFrom.mockReturnValueOnce(
      createChain({
        data: {
          id: 1,
          activo: true,
          tipo: 'porcentaje',
          valor: 10,
          con_fechas: true,
          fecha_inicio: new Date(now - hour).toISOString(),
          fecha_fin: new Date(now + hour).toISOString()
        },
        error: null
      })
    );
    const current = renderHook(() => useWebDiscount());
    await waitFor(() => expect(current.result.current.loading).toBe(false));
    expect(current.result.current.isDiscountActive).toBe(true);

    // Expirado
    mockFrom.mockReturnValueOnce(
      createChain({
        data: {
          id: 1,
          activo: true,
          tipo: 'porcentaje',
          valor: 10,
          con_fechas: true,
          fecha_inicio: new Date(now - 2 * hour).toISOString(),
          fecha_fin: new Date(now - hour).toISOString()
        },
        error: null
      })
    );
    const expired = renderHook(() => useWebDiscount());
    await waitFor(() => expect(expired.result.current.loading).toBe(false));
    expect(expired.result.current.isDiscountActive).toBe(false);
  });

  it('calculateDiscount respeta tope 100% en porcentaje, tope subtotal en fijo y subtotal <= 0', async () => {
    // Porcentaje > 100
    mockFrom.mockReturnValueOnce(
      createChain({
        data: { id: 1, activo: true, tipo: 'porcentaje', valor: 150, con_fechas: false },
        error: null
      })
    );
    const pctHook = renderHook(() => useWebDiscount());
    await waitFor(() => expect(pctHook.result.current.loading).toBe(false));

    expect(pctHook.result.current.calculateDiscount(2000)).toBe(2000);
    expect(pctHook.result.current.calculateDiscount(0)).toBe(0);
    expect(pctHook.result.current.calculateDiscount(-500)).toBe(0);

    // Fijo mayor al subtotal
    mockFrom.mockReturnValueOnce(
      createChain({
        data: { id: 1, activo: true, tipo: 'fijo', valor: 5000, con_fechas: false },
        error: null
      })
    );
    const fixedHook = renderHook(() => useWebDiscount());
    await waitFor(() => expect(fixedHook.result.current.loading).toBe(false));

    expect(fixedHook.result.current.calculateDiscount(3000)).toBe(3000);
    expect(fixedHook.result.current.calculateDiscount(8000)).toBe(5000);
  });

  it('updateConfig ejecuta upsert en configuracion_descuento_web y actualiza cache', async () => {
    const fetchChain = createChain({ data: null, error: null });
    const savedRecord = {
      id: 1,
      activo: true,
      tipo: 'fijo',
      valor: 1200,
      titulo: 'Promo Web',
      descripcion: 'Ahorra en tu compra',
      con_fechas: false,
      fecha_inicio: null,
      fecha_fin: null
    };
    const upsertChain = createChain({ data: savedRecord, error: null });

    mockFrom.mockReturnValueOnce(fetchChain).mockReturnValueOnce(upsertChain);

    const { result } = renderHook(() => useWebDiscount());
    await waitFor(() => expect(result.current.loading).toBe(false));

    const res = await act(async () =>
      result.current.updateConfig({
        activo: true,
        tipo: 'fijo',
        valor: 1200,
        titulo: 'Promo Web',
        descripcion: 'Ahorra en tu compra',
        con_fechas: false
      })
    );

    expect(res.success).toBe(true);
    expect(upsertChain.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 1,
        activo: true,
        tipo: 'fijo',
        valor: 1200,
        titulo: 'Promo Web'
      })
    );
    expect(result.current.config).toEqual(savedRecord);
    expect(JSON.parse(localStorage.getItem('katherine_web_discount_cache'))).toEqual(savedRecord);
  });
});
