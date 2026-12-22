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

import { useCoupons } from '../useCoupons';

function createChain(resolvedValue) {
  const chain = {
    select: vi.fn(() => chain),
    order: vi.fn(() => chain),
    insert: vi.fn(() => chain),
    delete: vi.fn(() => chain),
    eq: vi.fn(() => chain),
    maybeSingle: vi.fn(() => Promise.resolve(resolvedValue)),
    then: (resolve, reject) => Promise.resolve(resolvedValue).then(resolve, reject)
  };
  return chain;
}

describe('useCoupons', () => {
  beforeEach(() => {
    mockFrom.mockReset();
  });

  it('fetchCoupons carga cupones al montar', async () => {
    const chain = createChain({
      data: [{ id: 1, codigo: 'KATHERINE10', tipo: 'porcentaje', valor: 10, activo: true }],
      error: null
    });
    mockFrom.mockReturnValue(chain);

    const { result } = renderHook(() => useCoupons());
    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(mockFrom).toHaveBeenCalledWith('cupones');
    expect(result.current.coupons).toHaveLength(1);
    expect(result.current.coupons[0].codigo).toBe('KATHERINE10');
  });

  it('addCoupon normaliza el codigo a mayusculas y rechaza codigos vacios', async () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const initialChain = createChain({ data: [], error: null });
    const insertChain = createChain({ data: null, error: null });
    const reloadChain = createChain({
      data: [{ id: 2, codigo: 'VERANO20', tipo: 'porcentaje', valor: 20, activo: true }],
      error: null
    });

    mockFrom
      .mockReturnValueOnce(initialChain)
      .mockReturnValueOnce(insertChain)
      .mockReturnValueOnce(reloadChain);

    const { result } = renderHook(() => useCoupons());
    await waitFor(() => expect(result.current.loading).toBe(false));

    const emptyRes = await act(async () =>
      result.current.addCoupon({ codigo: '   ', tipo: 'porcentaje', valor: 10 })
    );
    expect(emptyRes.success).toBe(false);
    expect(emptyRes.error).toContain('no puede estar vacío');

    const okRes = await act(async () =>
      result.current.addCoupon({ codigo: '  verano20 ', tipo: 'porcentaje', valor: '20' })
    );
    expect(okRes).toEqual({ success: true });
    expect(insertChain.insert).toHaveBeenCalledWith([
      { codigo: 'VERANO20', tipo: 'porcentaje', valor: 20, activo: true }
    ]);
    errSpy.mockRestore();
  });

  it('deleteCoupon elimina el cupon en Supabase y actualiza el estado local', async () => {
    const initialChain = createChain({
      data: [
        { id: 1, codigo: 'A10', tipo: 'porcentaje', valor: 10, activo: true },
        { id: 2, codigo: 'B20', tipo: 'fijo', valor: 500, activo: true }
      ],
      error: null
    });
    const deleteChain = createChain({ error: null });

    mockFrom.mockReturnValueOnce(initialChain).mockReturnValueOnce(deleteChain);

    const { result } = renderHook(() => useCoupons());
    await waitFor(() => expect(result.current.coupons).toHaveLength(2));

    const res = await act(async () => result.current.deleteCoupon(1));
    expect(res).toEqual({ success: true });
    expect(deleteChain.delete).toHaveBeenCalled();
    expect(deleteChain.eq).toHaveBeenCalledWith('id', 1);
    expect(result.current.coupons).toHaveLength(1);
    expect(result.current.coupons[0].id).toBe(2);
  });

  it('validateCoupon maneja cupon valido, inexistente, codigo vacio y error de BD', async () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const initChain = createChain({ data: [], error: null });
    const validChain = createChain({
      data: { id: 3, codigo: 'DESC15', tipo: 'porcentaje', valor: 15, activo: true },
      error: null
    });
    const notFoundChain = createChain({ data: null, error: null });
    const dbErrChain = createChain({ data: null, error: new Error('Timeout BD') });

    mockFrom
      .mockReturnValueOnce(initChain)
      .mockReturnValueOnce(validChain)
      .mockReturnValueOnce(notFoundChain)
      .mockReturnValueOnce(dbErrChain);

    const { result } = renderHook(() => useCoupons());
    await waitFor(() => expect(result.current.loading).toBe(false));

    const emptyRes = await result.current.validateCoupon('   ');
    expect(emptyRes).toEqual({ success: false, error: 'Código de cupón vacío.' });

    const validRes = await result.current.validateCoupon('desc15');
    expect(validRes.success).toBe(true);
    expect(validRes.coupon.codigo).toBe('DESC15');
    expect(validChain.eq).toHaveBeenCalledWith('codigo', 'DESC15');
    expect(validChain.eq).toHaveBeenCalledWith('activo', true);

    const missingRes = await result.current.validateCoupon('NOEXISTE');
    expect(missingRes.success).toBe(false);
    expect(missingRes.error).toContain('no es válido');

    const errorRes = await result.current.validateCoupon('FALLO');
    expect(errorRes.success).toBe(false);
    expect(errorRes.error).toContain('Error al verificar cupón');
    errSpy.mockRestore();
  });
});
