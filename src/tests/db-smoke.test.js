import { describe, it, expect } from 'vitest';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
const hasSupabaseEnv = Boolean(supabaseUrl && supabaseAnonKey);

const dbClient = hasSupabaseEnv
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false
      }
    })
  : null;

/**
 * Suite de humo (smoke test) ESTRICTAMENTE DE SOLO LECTURA (SELECT) contra Supabase real.
 * No inserta, actualiza ni elimina ningun registro de la base de datos.
 */
describe.skipIf(!hasSupabaseEnv)('Supabase DB Smoke Tests (Solo Lectura)', () => {
  it('1. vista_catalogo_activo responde con .range(0, 9), count exact y columnas esperadas', async () => {
    const { data, count, error } = await dbClient
      .from('vista_catalogo_activo')
      .select('id, nombre, precio, imagen_url, categoria, stock', { count: 'exact' })
      .range(0, 9);

    expect(error).toBeNull();
    expect(Array.isArray(data)).toBe(true);
    expect(data.length).toBeLessThanOrEqual(10);
    expect(typeof count).toBe('number');

    if (data.length > 0) {
      const sample = data[0];
      expect(sample).toHaveProperty('id');
      expect(sample).toHaveProperty('nombre');
      expect(sample).toHaveProperty('precio');
      expect(sample).toHaveProperty('imagen_url');
      expect(sample).toHaveProperty('categoria');
      expect(sample).toHaveProperty('stock');
    }
  });

  it('2. categorias responde correctamente en lectura publica', async () => {
    const { data, error } = await dbClient
      .from('categorias')
      .select('*')
      .order('nombre', { ascending: true });

    expect(error).toBeNull();
    expect(Array.isArray(data)).toBe(true);
    if (data.length > 0) {
      expect(data[0]).toHaveProperty('nombre');
    }
  });

  it('3. subcategorias responde correctamente con columna categoria_padre', async () => {
    const { data, error } = await dbClient
      .from('subcategorias')
      .select('id, nombre, categoria_padre')
      .order('nombre', { ascending: true });

    expect(error).toBeNull();
    expect(Array.isArray(data)).toBe(true);
    if (data.length > 0) {
      expect(data[0]).toHaveProperty('categoria_padre');
    }
  });

  it('4. configuracion_descuento_web responde en lectura publica', async () => {
    const { data, error } = await dbClient
      .from('configuracion_descuento_web')
      .select('*')
      .eq('id', 1)
      .maybeSingle();

    expect(error).toBeNull();
    expect(data === null || typeof data === 'object').toBe(true);
  });

  it('5. anuncios responde en lectura publica', async () => {
    const { data, error } = await dbClient
      .from('anuncios')
      .select('*')
      .order('id', { ascending: true });

    expect(error).toBeNull();
    expect(Array.isArray(data)).toBe(true);
  });

  it('6. cupones con codigo inexistente retorna null sin error de servidor', async () => {
    const { data, error } = await dbClient
      .from('cupones')
      .select('*')
      .eq('codigo', '__TEST_NO_EXISTE__')
      .eq('activo', true)
      .maybeSingle();

    expect(error).toBeNull();
    expect(data).toBeNull();
  });
});
