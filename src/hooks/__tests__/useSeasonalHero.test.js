import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import {
  useSeasonalHero,
  evaluateSeasonalHeroActive,
  DEFAULT_SEASONAL_HERO_CONFIG,
  SEASONAL_HERO_CACHE_KEY
} from '../useSeasonalHero';

const { fromMock } = vi.hoisted(() => ({
  fromMock: vi.fn()
}));

vi.mock('../../services/supabaseClient', () => ({
  supabase: {
    from: fromMock
  }
}));

function buildSelectMock(response) {
  return {
    select: vi.fn(() => ({
      eq: vi.fn(() => ({
        maybeSingle: vi.fn().mockResolvedValue(response)
      }))
    })),
    update: vi.fn(() => ({
      eq: vi.fn(() => ({
        select: vi.fn(() => ({
          maybeSingle: vi.fn().mockResolvedValue(response)
        }))
      }))
    })),
    upsert: vi.fn(() => ({
      select: vi.fn(() => ({
        single: vi.fn().mockResolvedValue(response)
      }))
    }))
  };
}

describe('evaluateSeasonalHeroActive', () => {
  it('retorna false cuando esta desactivado o el tema aun no esta disponible', () => {
    expect(evaluateSeasonalHeroActive({ ...DEFAULT_SEASONAL_HERO_CONFIG, activo: false })).toBe(false);
    expect(
      evaluateSeasonalHeroActive({ ...DEFAULT_SEASONAL_HERO_CONFIG, activo: true, tema: 'verano' })
    ).toBe(false);
  });

  it('retorna true en modo manual con tema disponible (navidad / fiestas)', () => {
    expect(
      evaluateSeasonalHeroActive({
        ...DEFAULT_SEASONAL_HERO_CONFIG,
        activo: true,
        tema: 'navidad',
        con_fechas: false
      })
    ).toBe(true);
    expect(
      evaluateSeasonalHeroActive({
        ...DEFAULT_SEASONAL_HERO_CONFIG,
        activo: true,
        tema: 'fiestas',
        con_fechas: false
      })
    ).toBe(true);
  });

  it('evalua correctamente ventanas de fecha futura, vigente y expirada', () => {
    const now = new Date('2026-12-22T18:00:00Z');

    expect(
      evaluateSeasonalHeroActive(
        {
          ...DEFAULT_SEASONAL_HERO_CONFIG,
          activo: true,
          tema: 'navidad',
          con_fechas: true,
          fecha_inicio: '2026-12-01T00:00:00Z',
          fecha_fin: '2026-12-31T23:59:59Z'
        },
        now
      )
    ).toBe(true);

    expect(
      evaluateSeasonalHeroActive(
        {
          ...DEFAULT_SEASONAL_HERO_CONFIG,
          activo: true,
          tema: 'navidad',
          con_fechas: true,
          fecha_inicio: '2026-12-25T00:00:00Z',
          fecha_fin: '2026-12-31T23:59:59Z'
        },
        now
      )
    ).toBe(false);

    expect(
      evaluateSeasonalHeroActive(
        {
          ...DEFAULT_SEASONAL_HERO_CONFIG,
          activo: true,
          tema: 'navidad',
          con_fechas: true,
          fecha_inicio: '2026-12-01T00:00:00Z',
          fecha_fin: '2026-12-20T00:00:00Z'
        },
        now
      )
    ).toBe(false);
  });
});

describe('useSeasonalHero', () => {
  beforeEach(() => {
    localStorage.clear();
    fromMock.mockReset();
  });

  it('carga la configuracion desde Supabase y la cachea en localStorage', async () => {
    const remoteConfig = {
      ...DEFAULT_SEASONAL_HERO_CONFIG,
      activo: true,
      tema: 'navidad',
      titulo: 'Navidad en Katherine'
    };

    fromMock.mockReturnValue(buildSelectMock({ data: remoteConfig, error: null }));

    const { result } = renderHook(() => useSeasonalHero());

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.isHeroActive).toBe(true);
    expect(result.current.config.titulo).toBe('Navidad en Katherine');
    expect(localStorage.getItem(SEASONAL_HERO_CACHE_KEY)).toContain('Navidad en Katherine');
  });

  it('degrada limpiamente si la tabla aun no existe en Supabase', async () => {
    fromMock.mockReturnValue(
      buildSelectMock({
        data: null,
        error: { code: '42P01', message: 'relation "configuracion_hero_estacional" does not exist' }
      })
    );

    const { result } = renderHook(() => useSeasonalHero());

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.tableMissing).toBe(true);
    expect(result.current.isHeroActive).toBe(false);
  });

  it('permite actualizar la configuracion con updateConfig', async () => {
    const initialMock = buildSelectMock({ data: DEFAULT_SEASONAL_HERO_CONFIG, error: null });
    const updatedRow = {
      ...DEFAULT_SEASONAL_HERO_CONFIG,
      activo: true,
      efectos_activos: false,
      titulo: 'Felices Fiestas'
    };
    const upsertMock = buildSelectMock({ data: updatedRow, error: null });

    fromMock.mockReturnValueOnce(initialMock).mockReturnValueOnce(upsertMock);

    const { result } = renderHook(() => useSeasonalHero({ bypassCache: true }));
    await waitFor(() => expect(result.current.loading).toBe(false));

    let res;
    await act(async () => {
      res = await result.current.updateConfig({
        activo: true,
        tema: 'navidad',
        efectos_activos: false,
        titulo: 'Felices Fiestas'
      });
    });

    expect(res.success).toBe(true);
    expect(result.current.config.activo).toBe(true);
    expect(result.current.config.efectos_activos).toBe(false);
  });
});
