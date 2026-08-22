import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../services/supabaseClient';

const DEFAULT_CONFIG = {
  id: 1,
  activo: false,
  tipo: 'porcentaje', // 'porcentaje' | 'fijo'
  valor: 10,
  titulo: 'Descuento Exclusivo Compra Web',
  descripcion: 'Descuento aplicado en el total del pedido por comprar en la web.',
  con_fechas: false,
  fecha_inicio: null,
  fecha_fin: null
};

export function useWebDiscount() {
  const [config, setConfig] = useState(DEFAULT_CONFIG);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchConfig = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const { data, error: fetchErr } = await supabase
        .from('configuracion_descuento_web')
        .select('*')
        .eq('id', 1)
        .maybeSingle();

      if (fetchErr) {
        throw fetchErr;
      }

      if (data) {
        setConfig(data);
        localStorage.setItem('katherine_web_discount_cache', JSON.stringify(data));
      } else {
        setConfig(DEFAULT_CONFIG);
      }
    } catch (err) {
      console.error('Error al obtener configuracion_descuento_web:', err);
      setError(err.message || 'Error al conectar con la configuración de descuentos.');
      
      const cached = localStorage.getItem('katherine_web_discount_cache');
      if (cached) {
        try {
          setConfig(JSON.parse(cached));
        } catch {
          setConfig(DEFAULT_CONFIG);
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchConfig();
  }, [fetchConfig]);

  // Evaluates if the discount is actively applicable right now
  const isDiscountActive = useCallback(() => {
    if (!config || !config.activo) return false;

    if (config.con_fechas) {
      const now = new Date();
      if (config.fecha_inicio) {
        const start = new Date(config.fecha_inicio);
        if (now < start) return false;
      }
      if (config.fecha_fin) {
        const end = new Date(config.fecha_fin);
        if (now > end) return false;
      }
    }

    return true;
  }, [config]);

  // Calculate discount amount given a subtotal
  const calculateDiscount = useCallback((subtotal) => {
    if (!subtotal || subtotal <= 0 || !isDiscountActive()) return 0;

    const val = parseFloat(config.valor) || 0;
    if (val <= 0) return 0;

    if (config.tipo === 'porcentaje') {
      const pct = Math.min(100, Math.max(0, val));
      return (subtotal * pct) / 100;
    } else {
      return Math.min(subtotal, val);
    }
  }, [config, isDiscountActive]);

  // Save new configuration to Supabase
  const updateConfig = async (newConfigData) => {
    try {
      setLoading(true);
      setError(null);

      const payload = {
        activo: Boolean(newConfigData.activo),
        tipo: newConfigData.tipo === 'fijo' ? 'fijo' : 'porcentaje',
        valor: parseFloat(newConfigData.valor) || 0,
        titulo: (newConfigData.titulo || '').trim() || 'Descuento Exclusivo Compra Web',
        descripcion: (newConfigData.descripcion || '').trim(),
        con_fechas: Boolean(newConfigData.con_fechas),
        fecha_inicio: newConfigData.con_fechas && newConfigData.fecha_inicio ? newConfigData.fecha_inicio : null,
        fecha_fin: newConfigData.con_fechas && newConfigData.fecha_fin ? newConfigData.fecha_fin : null,
        updated_at: new Date().toISOString()
      };

      const { data, error: upsertErr } = await supabase
        .from('configuracion_descuento_web')
        .upsert({ id: 1, ...payload })
        .select()
        .single();

      if (upsertErr) throw upsertErr;

      setConfig(data || { id: 1, ...payload });
      localStorage.setItem('katherine_web_discount_cache', JSON.stringify(data || { id: 1, ...payload }));
      return { success: true, data };
    } catch (err) {
      console.error('Error al actualizar descuento web en Supabase:', err);
      return { success: false, error: err.message || 'Error al guardar configuración.' };
    } finally {
      setLoading(false);
    }
  };

  return {
    config,
    loading,
    error,
    isDiscountActive: isDiscountActive(),
    calculateDiscount,
    updateConfig,
    refreshConfig: fetchConfig
  };
}
