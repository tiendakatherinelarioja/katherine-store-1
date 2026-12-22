-- ============================================================================
-- Migracion de Endurecimiento de Seguridad y Rendimiento - Katherine E-Commerce
-- Ejecutar manualmente en el SQL Editor de Supabase.
-- Script idempotente: puede re-ejecutarse de forma segura.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. Corregir RLS en public.configuracion_descuento_web
--    Elimina la politica insegura que permitia modificar descuentos a cualquier
--    usuario autenticado y restringe INSERT/UPDATE/DELETE exclusivamente a is_admin().
-- ----------------------------------------------------------------------------
ALTER TABLE public.configuracion_descuento_web ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Administradores pueden actualizar descuento web"
  ON public.configuracion_descuento_web;
DROP POLICY IF EXISTS "Solo admins pueden insertar descuento web"
  ON public.configuracion_descuento_web;
DROP POLICY IF EXISTS "Solo admins pueden actualizar descuento web"
  ON public.configuracion_descuento_web;
DROP POLICY IF EXISTS "Solo admins pueden eliminar descuento web"
  ON public.configuracion_descuento_web;

CREATE POLICY "Solo admins pueden insertar descuento web"
  ON public.configuracion_descuento_web
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

CREATE POLICY "Solo admins pueden actualizar descuento web"
  ON public.configuracion_descuento_web
  FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "Solo admins pueden eliminar descuento web"
  ON public.configuracion_descuento_web
  FOR DELETE
  TO authenticated
  USING (public.is_admin());

-- ----------------------------------------------------------------------------
-- 2. Agregar politica SELECT para administradores en public.productos
--    Permite que el panel admin visualice productos sin stock o inactivos.
-- ----------------------------------------------------------------------------
ALTER TABLE public.productos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Administradores pueden ver todos los productos"
  ON public.productos;

CREATE POLICY "Administradores pueden ver todos los productos"
  ON public.productos
  FOR SELECT
  TO authenticated
  USING (public.is_admin());

-- ----------------------------------------------------------------------------
-- 3. Restringir INSERT directo en public.pedidos y public.detalles_pedido
--    Elimina politicas permisivas (with_check = true) para que los pedidos de
--    clientes pasen exclusivamente por el RPC seguro crear_pedido_invitado().
-- ----------------------------------------------------------------------------
ALTER TABLE public.pedidos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.detalles_pedido ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  pol RECORD;
BEGIN
  FOR pol IN
    SELECT schemaname, tablename, policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename IN ('pedidos', 'detalles_pedido')
      AND cmd = 'INSERT'
  LOOP
    EXECUTE format(
      'DROP POLICY IF EXISTS %I ON %I.%I',
      pol.policyname,
      pol.schemaname,
      pol.tablename
    );
  END LOOP;
END
$$;

CREATE POLICY "Solo admins pueden insertar pedidos directamente"
  ON public.pedidos
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

CREATE POLICY "Solo admins pueden insertar detalles de pedido directamente"
  ON public.detalles_pedido
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

-- ----------------------------------------------------------------------------
-- 4. Recrear vista public.vista_catalogo_activo con security_invoker = true
--    Filtra exclusivamente productos activos y con stock disponible.
-- ----------------------------------------------------------------------------
DROP VIEW IF EXISTS public.vista_catalogo_activo;

CREATE VIEW public.vista_catalogo_activo
WITH (security_invoker = true) AS
SELECT
  id,
  nombre,
  precio,
  imagen_url,
  categoria,
  subcategoria,
  descripcion,
  stock,
  COALESCE(activo, true) AS activo,
  COALESCE(relevante, false) AS relevante,
  created_at
FROM public.productos
WHERE COALESCE(activo, true) = true
  AND stock > 0;

GRANT SELECT ON public.vista_catalogo_activo TO anon, authenticated;

-- ----------------------------------------------------------------------------
-- 5. Indices compuestos para paginacion y filtrado eficiente en catalogo
-- ----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_productos_catalogo_paginacion
  ON public.productos (activo, stock, created_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_productos_categoria_subcategoria
  ON public.productos (activo, categoria, subcategoria);

-- ----------------------------------------------------------------------------
-- 6. Asegurar columnas de direccion y totales/descuentos en public.pedidos
-- ----------------------------------------------------------------------------
ALTER TABLE public.pedidos
  ADD COLUMN IF NOT EXISTS cliente_apellido TEXT,
  ADD COLUMN IF NOT EXISTS direccion_fisica TEXT,
  ADD COLUMN IF NOT EXISTS cupon_codigo TEXT,
  ADD COLUMN IF NOT EXISTS descuento NUMERIC(12, 2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS subtotal NUMERIC(12, 2),
  ADD COLUMN IF NOT EXISTS total NUMERIC(12, 2);

-- ----------------------------------------------------------------------------
-- 7. Endurecer RPC public.crear_pedido_invitado(cliente_info jsonb, items_carrito jsonb)
--    - SECURITY DEFINER con search_path restringido (public, pg_temp).
--    - Valida carrito no vacio y cantidades enteras positivas.
--    - Bloquea filas con FOR UPDATE en orden determinista para evitar carreras y deadlocks.
--    - Obtiene precio REAL desde public.productos (ignora precio_unitario del cliente).
--    - Lee direccion desde direccion_fisica o direccion con fallback seguro.
--    - Recalcula en servidor el descuento web activo y cupon valido.
-- ----------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.crear_pedido_invitado(jsonb, jsonb);

CREATE FUNCTION public.crear_pedido_invitado(
  cliente_info jsonb,
  items_carrito jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_cliente_nombre TEXT;
  v_cliente_apellido TEXT;
  v_cliente_telefono TEXT;
  v_cliente_email TEXT;
  v_direccion TEXT;
  v_metodo_pago TEXT;
  v_metodo_envio TEXT;
  v_pedido_cast public.pedidos;
  v_detalle_cast public.detalles_pedido;
  v_nuevo_pedido_id uuid;

  v_item RECORD;
  v_precio_real NUMERIC(12, 2);
  v_stock_actual INTEGER;
  v_producto_activo BOOLEAN;

  v_subtotal NUMERIC(12, 2) := 0;
  v_descuento_web NUMERIC(12, 2) := 0;
  v_subtotal_post_web NUMERIC(12, 2) := 0;
  v_descuento_cupon NUMERIC(12, 2) := 0;
  v_descuento_total NUMERIC(12, 2) := 0;
  v_total_final NUMERIC(12, 2) := 0;

  v_web_desc RECORD;
  v_cupon_codigo TEXT;
  v_cupon RECORD;
  v_cupon_aplicado TEXT := NULL;
BEGIN
  -- Validacion de estructura de entrada
  IF cliente_info IS NULL OR jsonb_typeof(cliente_info) <> 'object' THEN
    RAISE EXCEPTION 'Los datos del cliente son obligatorios.';
  END IF;

  IF items_carrito IS NULL
     OR jsonb_typeof(items_carrito) <> 'array'
     OR jsonb_array_length(items_carrito) = 0 THEN
    RAISE EXCEPTION 'El carrito no puede estar vacio.';
  END IF;

  -- Validar y sanitizar datos basicos del cliente
  v_cliente_nombre := NULLIF(BTRIM(COALESCE(cliente_info->>'nombre', '')), '');
  v_cliente_apellido := NULLIF(BTRIM(COALESCE(cliente_info->>'apellido', '')), '');
  v_cliente_telefono := NULLIF(BTRIM(COALESCE(cliente_info->>'telefono', '')), '');
  v_cliente_email := NULLIF(LOWER(BTRIM(COALESCE(cliente_info->>'email', ''))), '');

  IF v_cliente_nombre IS NULL THEN
    RAISE EXCEPTION 'El nombre del cliente es obligatorio.';
  END IF;

  IF v_cliente_telefono IS NULL THEN
    RAISE EXCEPTION 'El telefono del cliente es obligatorio.';
  END IF;

  v_metodo_envio := COALESCE(NULLIF(LOWER(BTRIM(cliente_info->>'metodo_envio')), ''), 'retiro');
  v_metodo_pago := COALESCE(NULLIF(LOWER(BTRIM(cliente_info->>'metodo_pago')), ''), 'efectivo_retiro');
  IF v_metodo_pago = 'efectivo' THEN
    v_metodo_pago := 'efectivo_retiro';
  END IF;

  -- Correccion de bug de direccion NULL: acepta direccion_fisica o direccion
  v_direccion := COALESCE(
    NULLIF(BTRIM(cliente_info->>'direccion_fisica'), ''),
    NULLIF(BTRIM(cliente_info->>'direccion'), ''),
    'Retiro en local'
  );

  -- Validar cada item del carrito antes de insertar
  FOR v_item IN
    SELECT
      elem->>'producto_id' AS raw_producto_id,
      elem->>'cantidad' AS raw_cantidad
    FROM jsonb_array_elements(items_carrito) AS elem
  LOOP
    IF v_item.raw_producto_id IS NULL OR BTRIM(v_item.raw_producto_id) = '' THEN
      RAISE EXCEPTION 'Todos los articulos deben incluir un producto_id valido.';
    END IF;

    IF v_item.raw_cantidad IS NULL
       OR v_item.raw_cantidad !~ '^[0-9]+$'
       OR (v_item.raw_cantidad)::INTEGER <= 0 THEN
      RAISE EXCEPTION 'La cantidad de cada producto debe ser un entero positivo.';
    END IF;
  END LOOP;

  -- Cast seguro compatible con columnas TEXT o ENUM de la tabla pedidos
  v_pedido_cast := jsonb_populate_record(
    NULL::public.pedidos,
    jsonb_build_object(
      'metodo_pago', v_metodo_pago,
      'metodo_envio', v_metodo_envio,
      'estado', 'pendiente'
    )
  );

  -- Insertar encabezado inicial del pedido (se actualizan totales tras verificar stock y precios reales)
  INSERT INTO public.pedidos (
    cliente_nombre,
    cliente_apellido,
    cliente_telefono,
    cliente_email,
    direccion_fisica,
    metodo_pago,
    metodo_envio,
    estado
  )
  VALUES (
    v_cliente_nombre,
    v_cliente_apellido,
    v_cliente_telefono,
    v_cliente_email,
    v_direccion,
    v_pedido_cast.metodo_pago,
    v_pedido_cast.metodo_envio,
    v_pedido_cast.estado
  )
  RETURNING id INTO v_nuevo_pedido_id;

  -- Agrupar productos repetidos y bloquear filas en orden determinista con FOR UPDATE
  FOR v_item IN
    SELECT
      elem->>'producto_id' AS raw_producto_id,
      SUM((elem->>'cantidad')::INTEGER) AS cantidad_total
    FROM jsonb_array_elements(items_carrito) AS elem
    GROUP BY elem->>'producto_id'
    ORDER BY elem->>'producto_id'
  LOOP
    v_detalle_cast := jsonb_populate_record(
      NULL::public.detalles_pedido,
      jsonb_build_object('producto_id', v_item.raw_producto_id)
    );

    SELECT precio, stock, COALESCE(activo, true)
    INTO v_precio_real, v_stock_actual, v_producto_activo
    FROM public.productos
    WHERE id = v_detalle_cast.producto_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Producto no encontrado: %', v_item.raw_producto_id;
    END IF;

    IF NOT v_producto_activo THEN
      RAISE EXCEPTION 'El producto % no se encuentra disponible.', v_item.raw_producto_id;
    END IF;

    IF v_stock_actual < v_item.cantidad_total THEN
      RAISE EXCEPTION 'Stock insuficiente para el producto %.', v_item.raw_producto_id;
    END IF;

    IF v_precio_real IS NULL OR v_precio_real < 0 THEN
      RAISE EXCEPTION 'Precio invalido para el producto %.', v_item.raw_producto_id;
    END IF;

    INSERT INTO public.detalles_pedido (
      pedido_id,
      producto_id,
      cantidad,
      precio_unitario
    )
    VALUES (
      v_nuevo_pedido_id,
      v_detalle_cast.producto_id,
      v_item.cantidad_total,
      v_precio_real
    );

    UPDATE public.productos
    SET stock = stock - v_item.cantidad_total
    WHERE id = v_detalle_cast.producto_id;

    v_subtotal := v_subtotal + (v_precio_real * v_item.cantidad_total);
  END LOOP;

  -- Recalcular descuento web activo del lado servidor
  SELECT activo, tipo, valor, con_fechas, fecha_inicio, fecha_fin
  INTO v_web_desc
  FROM public.configuracion_descuento_web
  WHERE id = 1;

  IF FOUND AND COALESCE(v_web_desc.activo, false) THEN
    IF NOT COALESCE(v_web_desc.con_fechas, false)
       OR (
         (v_web_desc.fecha_inicio IS NULL OR now() >= v_web_desc.fecha_inicio)
         AND (v_web_desc.fecha_fin IS NULL OR now() <= v_web_desc.fecha_fin)
       ) THEN
      IF v_web_desc.tipo = 'porcentaje' THEN
        v_descuento_web := ROUND(
          v_subtotal * LEAST(100, GREATEST(0, COALESCE(v_web_desc.valor, 0))) / 100.0,
          2
        );
      ELSE
        v_descuento_web := LEAST(v_subtotal, GREATEST(0, COALESCE(v_web_desc.valor, 0)));
      END IF;
    END IF;
  END IF;

  v_subtotal_post_web := GREATEST(0, v_subtotal - v_descuento_web);

  -- Recalcular cupon valido del lado servidor (nunca confiar en montos del cliente)
  v_cupon_codigo := NULLIF(UPPER(BTRIM(COALESCE(cliente_info->>'cupon_codigo', ''))), '');

  IF v_cupon_codigo IS NOT NULL AND v_cupon_codigo <> 'DESCUENTO_WEB' THEN
    SELECT codigo, tipo, valor
    INTO v_cupon
    FROM public.cupones
    WHERE UPPER(codigo) = v_cupon_codigo
      AND COALESCE(activo, true) = true
    LIMIT 1;

    IF FOUND THEN
      IF v_cupon.tipo = 'porcentaje' THEN
        v_descuento_cupon := ROUND(
          v_subtotal_post_web * LEAST(100, GREATEST(0, COALESCE(v_cupon.valor, 0))) / 100.0,
          2
        );
      ELSE
        v_descuento_cupon := LEAST(v_subtotal_post_web, GREATEST(0, COALESCE(v_cupon.valor, 0)));
      END IF;
      v_cupon_aplicado := v_cupon.codigo;
    END IF;
  ELSIF v_descuento_web > 0 THEN
    v_cupon_aplicado := 'DESCUENTO_WEB';
  END IF;

  v_descuento_total := LEAST(v_subtotal, v_descuento_web + v_descuento_cupon);
  v_total_final := GREATEST(0, v_subtotal - v_descuento_total);

  -- Guardar montos calculados en servidor en el encabezado del pedido
  UPDATE public.pedidos
  SET
    cupon_codigo = v_cupon_aplicado,
    descuento = v_descuento_total,
    subtotal = v_subtotal,
    total = v_total_final
  WHERE id = v_nuevo_pedido_id;

  RETURN v_nuevo_pedido_id;
END;
$$;

REVOKE ALL ON FUNCTION public.crear_pedido_invitado(jsonb, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.crear_pedido_invitado(jsonb, jsonb) TO anon, authenticated;

COMMIT;
