-- ============================================================================
-- Hero Estacional Configurable - Katherine E-Commerce
-- Ejecutar manualmente en el SQL Editor de Supabase.
-- Script idempotente: puede re-ejecutarse de forma segura.
-- ============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.configuracion_hero_estacional (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  activo BOOLEAN NOT NULL DEFAULT false,
  tema TEXT NOT NULL DEFAULT 'navidad'
    CHECK (tema IN ('navidad', 'fiestas', 'verano', 'invierno', 'primavera')),
  con_fechas BOOLEAN NOT NULL DEFAULT false,
  fecha_inicio TIMESTAMPTZ,
  fecha_fin TIMESTAMPTZ,
  efectos_activos BOOLEAN NOT NULL DEFAULT true,
  etiqueta TEXT NOT NULL DEFAULT 'Especial Fiestas de Fin de Año',
  titulo TEXT NOT NULL DEFAULT 'Felices Fiestas',
  subtitulo TEXT NOT NULL DEFAULT 'Descubrí regalos, sets de maquillaje, manicura y accesorios pensados para celebrar esta temporada.',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.configuracion_hero_estacional (
  id,
  activo,
  tema,
  con_fechas,
  efectos_activos,
  etiqueta,
  titulo,
  subtitulo
)
VALUES (
  1,
  false,
  'navidad',
  false,
  true,
  'Especial Fiestas de Fin de Año',
  'Felices Fiestas',
  'Descubrí regalos, sets de maquillaje, manicura y accesorios pensados para celebrar esta temporada.'
)
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.configuracion_hero_estacional ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Lectura publica de hero estacional"
  ON public.configuracion_hero_estacional;
DROP POLICY IF EXISTS "Solo admins pueden insertar hero estacional"
  ON public.configuracion_hero_estacional;
DROP POLICY IF EXISTS "Solo admins pueden actualizar hero estacional"
  ON public.configuracion_hero_estacional;
DROP POLICY IF EXISTS "Solo admins pueden eliminar hero estacional"
  ON public.configuracion_hero_estacional;

CREATE POLICY "Lectura publica de hero estacional"
  ON public.configuracion_hero_estacional
  FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Solo admins pueden insertar hero estacional"
  ON public.configuracion_hero_estacional
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

CREATE POLICY "Solo admins pueden actualizar hero estacional"
  ON public.configuracion_hero_estacional
  FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "Solo admins pueden eliminar hero estacional"
  ON public.configuracion_hero_estacional
  FOR DELETE
  TO authenticated
  USING (public.is_admin());

GRANT SELECT ON public.configuracion_hero_estacional TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.configuracion_hero_estacional TO authenticated;

COMMIT;
