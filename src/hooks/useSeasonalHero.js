import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../services/supabaseClient';
import { safeJsonParse, sanitizeText } from '../utils/security';

export const SEASONAL_HERO_CACHE_KEY = 'katherine_seasonal_hero_cache';
const CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutos para ahorrar egress en Supabase Free Tier

export const SEASONAL_THEMES = [
  {
    id: 'navidad',
    label: 'Navidad / Felices Fiestas',
    available: true,
    defaultEtiqueta: 'Especial Fiestas de Fin de Año',
    defaultTitulo: 'Felices Fiestas',
    defaultSubtitulo:
      'Descubrí regalos, sets de maquillaje, manicura y accesorios pensados para celebrar esta temporada.'
  },
  {
    id: 'fiestas',
    label: 'Fiestas de Fin de Año',
    available: true,
    defaultEtiqueta: 'Temporada Festiva',
    defaultTitulo: 'Celebrá con Estilo',
    defaultSubtitulo:
      'Elegí detalles únicos para regalar o renovar tu emprendimiento en estas fiestas.'
  },
  {
    id: 'verano',
    label: 'Verano (Próximamente)',
    available: false,
    defaultEtiqueta: 'Colección Verano',
    defaultTitulo: 'Temporada de Verano',
    defaultSubtitulo: 'Productos frescos e indispensables para los días de sol.'
  },
  {
    id: 'invierno',
    label: 'Invierno (Próximamente)',
    available: false,
    defaultEtiqueta: 'Colección Invierno',
    defaultTitulo: 'Temporada de Invierno',
    defaultSubtitulo: 'Cuidado personal y accesorios pensados para el frío.'
  },
  {
    id: 'primavera',
    label: 'Primavera (Próximamente)',
    available: false,
    defaultEtiqueta: 'Colección Primavera',
    defaultTitulo: 'Temporada de Primavera',
    defaultSubtitulo: 'Colores vibrantes y novedades para renovar tu rutina.'
  }
];

export const DEFAULT_SEASONAL_HERO_CONFIG = {
  id: 1,
  activo: false,
  tema: 'navidad',
  con_fechas: false,
  fecha_inicio: null,
  fecha_fin: null,
  efectos_activos: true,
  etiqueta: SEASONAL_THEMES[0].defaultEtiqueta,
  titulo: SEASONAL_THEMES[0].defaultTitulo,
  subtitulo: SEASONAL_THEMES[0].defaultSubtitulo
};

/**
 * Evalua de forma pura si el hero estacional debe mostrarse en este instante.
 * Solo activa temas con diseno disponible ('navidad' y 'fiestas').
 */
export function evaluateSeasonalHeroActive(config, now = new Date()) {
  if (!config || !config.activo) return false;

  const themeMeta = SEASONAL_THEMES.find((t) => t.id === config.tema);
  if (!themeMeta || !themeMeta.available) return false;

  if (config.con_fechas) {
    if (config.fecha_inicio) {
      const start = new Date(config.fecha_inicio);
      if (!Number.isNaN(start.getTime()) && now < start) return false;
    }
    if (config.fecha_fin) {
      const end = new Date(config.fecha_fin);
      if (!Number.isNaN(end.getTime()) && now > end) return false;
    }
  }

  return true;
}

function readCachedConfig() {
  try {
    const raw = localStorage.getItem(SEASONAL_HERO_CACHE_KEY);
    if (!raw) return { data: null, fresh: false };
    const parsed = safeJsonParse(raw, null);
    if (!parsed || typeof parsed !== 'object' || !parsed.data) {
      return { data: null, fresh: false };
    }
    const isFresh =
      typeof parsed.timestamp === 'number' && Date.now() - parsed.timestamp < CACHE_TTL_MS;
    return {
      data: { ...DEFAULT_SEASONAL_HERO_CONFIG, ...parsed.data },
      fresh: isFresh
    };
  } catch {
    return { data: null, fresh: false };
  }
}

function writeCachedConfig(data) {
  try {
    localStorage.setItem(
      SEASONAL_HERO_CACHE_KEY,
      JSON.stringify({ data, timestamp: Date.now() })
    );
  } catch {
    // Ignorar si localStorage no esta disponible
  }
}

export function useSeasonalHero({ bypassCache = false } = {}) {
  const initialCache = readCachedConfig();
  const [config, setConfig] = useState(
    () => initialCache.data || DEFAULT_SEASONAL_HERO_CONFIG
  );
  const [loading, setLoading] = useState(() => !initialCache.data);
  const [error, setError] = useState(null);
  const [tableMissing, setTableMissing] = useState(false);

  const loadRemoteConfig = useCallback(async () => {
    const { data, error: fetchErr } = await supabase
      .from('configuracion_hero_estacional')
      .select(
        'id, activo, tema, con_fechas, fecha_inicio, fecha_fin, efectos_activos, etiqueta, titulo, subtitulo, updated_at'
      )
      .eq('id', 1)
      .maybeSingle();

    if (fetchErr) {
      const msg = String(fetchErr.message || '');
      if (
        fetchErr.code === 'PGRST116' ||
        fetchErr.code === '42P01' ||
        msg.includes('relation') ||
        msg.includes('does not exist') ||
        msg.includes('Could not find the table')
      ) {
        return { missing: true, config: DEFAULT_SEASONAL_HERO_CONFIG };
      }
      throw fetchErr;
    }

    const merged = data
      ? { ...DEFAULT_SEASONAL_HERO_CONFIG, ...data }
      : DEFAULT_SEASONAL_HERO_CONFIG;
    writeCachedConfig(merged);
    return { missing: false, config: merged };
  }, []);

  const fetchConfig = useCallback(
    async ({ force = false } = {}) => {
      try {
        if (!force && !bypassCache) {
          const cached = readCachedConfig();
          if (cached.data && cached.fresh) {
            setConfig(cached.data);
            setLoading(false);
            return;
          }
        }

        setLoading(true);
        setError(null);
        const result = await loadRemoteConfig();
        setTableMissing(result.missing);
        setConfig(result.config);
      } catch (err) {
        console.error('Error al cargar configuracion_hero_estacional:', err);
        setError(err.message || 'Error al cargar la configuración del hero estacional.');
      } finally {
        setLoading(false);
      }
    },
    [bypassCache, loadRemoteConfig]
  );

  useEffect(() => {
    let active = true;

    if (!bypassCache) {
      const cached = readCachedConfig();
      if (cached.data && cached.fresh) {
        return () => {
          active = false;
        };
      }
    }

    loadRemoteConfig()
      .then((result) => {
        if (!active) return;
        setTableMissing(result.missing);
        setConfig(result.config);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        console.error('Error al cargar configuracion_hero_estacional:', err);
        setError(err.message || 'Error al cargar la configuración del hero estacional.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [bypassCache, loadRemoteConfig]);

  const updateConfig = async (nextData) => {
    try {
      setLoading(true);
      setError(null);

      const allowedThemes = SEASONAL_THEMES.map((t) => t.id);
      const validTheme = allowedThemes.includes(nextData.tema) ? nextData.tema : 'navidad';
      const themeMeta =
        SEASONAL_THEMES.find((t) => t.id === validTheme) || SEASONAL_THEMES[0];

      const payload = {
        id: 1,
        activo: Boolean(nextData.activo),
        tema: validTheme,
        con_fechas: Boolean(nextData.con_fechas),
        fecha_inicio:
          nextData.con_fechas && nextData.fecha_inicio ? nextData.fecha_inicio : null,
        fecha_fin: nextData.con_fechas && nextData.fecha_fin ? nextData.fecha_fin : null,
        efectos_activos:
          nextData.efectos_activos !== undefined ? Boolean(nextData.efectos_activos) : true,
        etiqueta:
          sanitizeText(nextData.etiqueta, 80) || themeMeta.defaultEtiqueta,
        titulo: sanitizeText(nextData.titulo, 80) || themeMeta.defaultTitulo,
        subtitulo:
          sanitizeText(nextData.subtitulo, 220) || themeMeta.defaultSubtitulo,
        updated_at: new Date().toISOString()
      };

      const updateFields = { ...payload };
      delete updateFields.id;

      let { data, error: saveErr } = await supabase
        .from('configuracion_hero_estacional')
        .update(updateFields)
        .eq('id', 1)
        .select()
        .maybeSingle();

      if (!saveErr && !data) {
        const upsertRes = await supabase
          .from('configuracion_hero_estacional')
          .upsert(payload)
          .select()
          .single();
        data = upsertRes.data;
        saveErr = upsertRes.error;
      }

      if (saveErr) throw saveErr;

      const saved = { ...DEFAULT_SEASONAL_HERO_CONFIG, ...(data || payload) };
      setConfig(saved);
      setTableMissing(false);
      writeCachedConfig(saved);
      return { success: true, data: saved };
    } catch (err) {
      console.error('Error al guardar hero estacional:', err);
      return {
        success: false,
        error: err.message || 'No se pudo guardar la configuración del hero estacional.'
      };
    } finally {
      setLoading(false);
    }
  };

  return {
    config,
    loading,
    error,
    tableMissing,
    isHeroActive: evaluateSeasonalHeroActive(config),
    updateConfig,
    refreshConfig: () => fetchConfig({ force: true })
  };
}
