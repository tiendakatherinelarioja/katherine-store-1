import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '../services/supabaseClient';

const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutos
const PAGINATED_CACHE_MAX_ENTRIES = 60;
const CLIENT_CACHE_KEY = 'katherine_client_products_cache';
const ADMIN_CACHE_KEY = 'katherine_admin_products_cache';
const PRODUCT_SELECT_COLUMNS =
  'id, nombre, precio, imagen_url, categoria, subcategoria, descripcion, stock, activo, relevante, created_at';

// Cache en memoria para paginacion server-side (clave de filtro+pagina -> { timestamp, products, totalCount, totalPages })
const paginatedCache = new Map();

export function clearPaginatedProductsCache() {
  paginatedCache.clear();
}

function normalizeProduct(item) {
  return {
    id: item.id,
    name: item.nombre || item.name || '',
    price: parseFloat(item.precio || item.price || 0),
    image: item.imagen_url || item.image_url || item.image || '',
    category: item.categoria || item.category || '',
    subcategory: item.subcategoria || '',
    description: item.descripcion || item.description || '',
    rating: parseFloat(item.rating || 5.0),
    reviewsCount: parseInt(item.reviews_count || item.reviewsCount || 0, 10),
    stock: parseInt(item.stock || 0, 10),
    activo: item.activo !== undefined ? item.activo : true,
    relevante: item.relevante !== undefined ? item.relevante : false,
    created_at: item.created_at || null
  };
}

function readCachedProducts(cacheKey) {
  try {
    const cached = localStorage.getItem(cacheKey);
    if (!cached) {
      return { data: [], isFresh: false };
    }
    const parsed = JSON.parse(cached);

    // Formato nuevo: { timestamp, data }
    if (
      parsed &&
      typeof parsed === 'object' &&
      !Array.isArray(parsed) &&
      Array.isArray(parsed.data)
    ) {
      const hasValidTimestamp = typeof parsed.timestamp === 'number' && Number.isFinite(parsed.timestamp);
      const isFresh = hasValidTimestamp && Date.now() - parsed.timestamp < CACHE_TTL_MS;
      return { data: parsed.data, isFresh };
    }

    // Compatibilidad con formato antiguo (array directo)
    if (Array.isArray(parsed)) {
      return { data: parsed, isFresh: false };
    }
  } catch (e) {
    console.warn('Error al leer caché inicial de productos:', e);
  }
  return { data: [], isFresh: false };
}

function writeCachedProducts(cacheKey, data) {
  try {
    localStorage.setItem(
      cacheKey,
      JSON.stringify({
        timestamp: Date.now(),
        data
      })
    );
  } catch (storageErr) {
    console.warn('No se pudo guardar la caché completa de productos en localStorage:', storageErr);
  }
}

/**
 * Sanitiza valores antes de interpolarlos en filtros .or(...) de PostgREST,
 * eliminando comas, parentesis, comodines, comillas y barras invertidas.
 */
function sanitizePostgrestValue(value) {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[,()%*\\"'`;]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 100);
}

function getFreshPaginatedEntry(key) {
  const entry = paginatedCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.timestamp >= CACHE_TTL_MS) {
    paginatedCache.delete(key);
    return null;
  }
  return entry;
}

function setPaginatedCacheEntry(key, value) {
  if (paginatedCache.has(key)) {
    paginatedCache.delete(key);
  } else if (paginatedCache.size >= PAGINATED_CACHE_MAX_ENTRIES) {
    const oldestKey = paginatedCache.keys().next().value;
    if (oldestKey !== undefined) {
      paginatedCache.delete(oldestKey);
    }
  }
  paginatedCache.set(key, value);
}

export function useProducts(isAdmin = false, enabled = true) {
  const cacheKey = isAdmin ? ADMIN_CACHE_KEY : CLIENT_CACHE_KEY;

  const [products, setProducts] = useState(() => readCachedProducts(cacheKey).data);
  const [loading, setLoading] = useState(() => {
    const cached = readCachedProducts(cacheKey);
    return !(cached.data.length > 0);
  });
  const [error, setError] = useState(null);

  const fetchProducts = useCallback(
    async (category = null) => {
      try {
        setProducts((current) => {
          if (!current || current.length === 0) {
            setLoading(true);
          }
          return current;
        });
        setError(null);

        const source = isAdmin ? 'productos' : 'vista_catalogo_activo';
        let query = supabase.from(source).select(PRODUCT_SELECT_COLUMNS);

        if (category && category !== 'Todos') {
          query = query.eq('categoria', category.toLowerCase());
        }

        const { data, error: fetchErr } = await query;

        if (fetchErr) throw fetchErr;

        const normalized = (data || []).map(normalizeProduct);

        setProducts(normalized);

        if (!category || category === 'Todos') {
          writeCachedProducts(cacheKey, normalized);
        }
      } catch (err) {
        console.error('Error al obtener productos:', err);
        setProducts((current) => {
          if (!current || current.length === 0) {
            setError(err.message || 'Error al conectar con el catálogo en Supabase.');
          }
          return current;
        });
      } finally {
        setLoading(false);
      }
    },
    [isAdmin, cacheKey]
  );

  // Carga inicial respetando TTL de 5 minutos para ahorrar egress
  useEffect(() => {
    if (!enabled) return;

    const cached = readCachedProducts(cacheKey);
    if (cached.isFresh && cached.data.length > 0) {
      return;
    }

    fetchProducts();
  }, [fetchProducts, enabled, cacheKey]);

  const invalidateCaches = useCallback(() => {
    try {
      localStorage.removeItem(CLIENT_CACHE_KEY);
      localStorage.removeItem(ADMIN_CACHE_KEY);
    } catch {
      // Ignorar errores de almacenamiento privado
    }
    clearPaginatedProductsCache();
  }, []);

  const updateProductStock = async (productId, newStock) => {
    try {
      const rawStock = parseInt(newStock, 10);
      if (!Number.isFinite(rawStock)) {
        return;
      }
      const parsedStock = Math.max(0, rawStock);

      const { error: updateErr } = await supabase
        .from('productos')
        .update({ stock: parsedStock })
        .eq('id', productId);

      if (updateErr) throw updateErr;

      setProducts((prev) => {
        const updated = prev.map((p) => (p.id === productId ? { ...p, stock: parsedStock } : p));
        writeCachedProducts(cacheKey, updated);
        return updated;
      });

      const otherKey = isAdmin ? CLIENT_CACHE_KEY : ADMIN_CACHE_KEY;
      try {
        localStorage.removeItem(otherKey);
      } catch {
        // Ignorar errores de almacenamiento
      }
      clearPaginatedProductsCache();
    } catch (err) {
      console.error('Error al actualizar stock:', err);
      alert('Error en base de datos al actualizar stock: ' + err.message);
    }
  };

  const updateProductPrice = async (productId, newPrice) => {
    try {
      const rawPrice = parseFloat(newPrice);
      if (!Number.isFinite(rawPrice)) {
        return;
      }
      const parsedPrice = Math.max(0, rawPrice);

      const { error: updateErr } = await supabase
        .from('productos')
        .update({ precio: parsedPrice })
        .eq('id', productId);

      if (updateErr) throw updateErr;

      setProducts((prev) => {
        const updated = prev.map((p) => (p.id === productId ? { ...p, price: parsedPrice } : p));
        writeCachedProducts(cacheKey, updated);
        return updated;
      });

      const otherKey = isAdmin ? CLIENT_CACHE_KEY : ADMIN_CACHE_KEY;
      try {
        localStorage.removeItem(otherKey);
      } catch {
        // Ignorar errores de almacenamiento
      }
      clearPaginatedProductsCache();
    } catch (err) {
      console.error('Error al actualizar precio:', err);
      alert('Error en base de datos al actualizar precio: ' + err.message);
    }
  };

  const addProduct = async (productData) => {
    try {
      const parsedPrice = parseFloat(productData.price);
      const parsedStock = parseInt(productData.stock, 10);
      if (!Number.isFinite(parsedPrice) || !Number.isFinite(parsedStock)) {
        alert('El precio y el stock deben ser números válidos.');
        return;
      }

      const insertData = {
        nombre: productData.name,
        precio: Math.max(0, parsedPrice),
        stock: Math.max(0, parsedStock),
        categoria: productData.category.toLowerCase(),
        subcategoria: productData.subcategory ? productData.subcategory.toLowerCase() : null,
        descripcion: productData.description,
        imagen_url: productData.image,
        activo: productData.activo !== undefined ? productData.activo : true,
        relevante: productData.relevante !== undefined ? productData.relevante : false
      };

      const { error: insertErr } = await supabase.from('productos').insert([insertData]);

      if (insertErr) {
        if (insertErr.code === '42703' || insertErr.message.includes('column "activo"')) {
          console.warn(
            'La columna "activo" no existe. Reintentando sin esta columna. Por favor ejecute la migración SQL.'
          );
          const retryData = { ...insertData };
          delete retryData.activo;
          const { error: retryErr } = await supabase.from('productos').insert([retryData]);
          if (retryErr) throw retryErr;
          alert(
            'Producto guardado con éxito. Nota: Para habilitar el estado Activo/Inactivo, debe ejecutar la migración SQL en Supabase.'
          );
        } else {
          throw insertErr;
        }
      }

      invalidateCaches();
      fetchProducts();
    } catch (err) {
      console.error('Error al insertar producto:', err);
      alert('Error en base de datos al guardar producto: ' + err.message);
    }
  };

  const editProduct = async (productId, productData) => {
    try {
      const parsedPrice = parseFloat(productData.price);
      const parsedStock = parseInt(productData.stock, 10);
      if (!Number.isFinite(parsedPrice) || !Number.isFinite(parsedStock)) {
        alert('El precio y el stock deben ser números válidos.');
        return;
      }

      const updateData = {
        nombre: productData.name,
        precio: Math.max(0, parsedPrice),
        stock: Math.max(0, parsedStock),
        categoria: productData.category.toLowerCase(),
        subcategoria: productData.subcategory ? productData.subcategory.toLowerCase() : null,
        descripcion: productData.description,
        imagen_url: productData.image,
        activo: productData.activo !== undefined ? productData.activo : true,
        relevante: productData.relevante !== undefined ? productData.relevante : false
      };

      const { error: updateErr } = await supabase
        .from('productos')
        .update(updateData)
        .eq('id', productId);

      if (updateErr) {
        if (updateErr.code === '42703' || updateErr.message.includes('column "activo"')) {
          console.warn(
            'La columna "activo" no existe. Reintentando sin esta columna. Por favor ejecute la migración SQL.'
          );
          const retryData = { ...updateData };
          delete retryData.activo;
          const { error: retryErr } = await supabase
            .from('productos')
            .update(retryData)
            .eq('id', productId);
          if (retryErr) throw retryErr;
          alert(
            'Producto editado con éxito. Nota: Para habilitar el estado Activo/Inactivo, debe ejecutar la migración SQL en Supabase.'
          );
        } else {
          throw updateErr;
        }
      }

      invalidateCaches();
      fetchProducts();
    } catch (err) {
      console.error('Error al editar producto:', err);
      alert('Error en base de datos al editar producto: ' + err.message);
    }
  };

  const deleteProduct = async (productId) => {
    try {
      const { error: deleteErr } = await supabase.from('productos').delete().eq('id', productId);

      if (deleteErr) throw deleteErr;

      setProducts((prev) => {
        const updated = prev.filter((p) => p.id !== productId);
        writeCachedProducts(cacheKey, updated);
        return updated;
      });

      const otherKey = isAdmin ? CLIENT_CACHE_KEY : ADMIN_CACHE_KEY;
      try {
        localStorage.removeItem(otherKey);
      } catch {
        // Ignorar errores de almacenamiento
      }
      clearPaginatedProductsCache();
    } catch (err) {
      console.error('Error al eliminar producto:', err);
      alert('Error en base de datos al eliminar producto: ' + err.message);
    }
  };

  return {
    products,
    loading,
    error,
    fetchProducts,
    updateProductStock,
    updateProductPrice,
    addProduct,
    editProduct,
    deleteProduct
  };
}

/**
 * Hook de paginacion server-side real contra vista_catalogo_activo.
 * Usa .range(from, to), { count: 'exact' } y cache en memoria con TTL de 5 minutos.
 */
export function usePaginatedProducts({
  page = 1,
  pageSize = 10,
  category = 'Todos',
  searchTerm = '',
  sortBy = 'relevance',
  enabled = true
} = {}) {
  const safePage = Number.isFinite(Number(page)) ? Math.max(1, Math.floor(Number(page))) : 1;
  const safePageSize = Number.isFinite(Number(pageSize))
    ? Math.max(1, Math.floor(Number(pageSize)))
    : 10;
  const normalizedCategory = typeof category === 'string' && category.trim() ? category.trim() : 'Todos';
  const safeSearch = sanitizePostgrestValue(searchTerm);
  const normalizedSort = typeof sortBy === 'string' ? sortBy : 'relevance';

  const cacheKey = JSON.stringify({
    page: safePage,
    pageSize: safePageSize,
    category: normalizedCategory.toLowerCase(),
    searchTerm: safeSearch.toLowerCase(),
    sortBy: normalizedSort
  });

  const [products, setProducts] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(Boolean(enabled));
  const [error, setError] = useState(null);
  const [hasFetched, setHasFetched] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);
  const bypassCacheRef = useRef(false);

  const refetch = useCallback(() => {
    bypassCacheRef.current = true;
    paginatedCache.delete(cacheKey);
    setReloadToken((n) => n + 1);
  }, [cacheKey]);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    let cancelled = false;

    const loadPage = async () => {
      const shouldBypassCache = bypassCacheRef.current;
      bypassCacheRef.current = false;

      if (!shouldBypassCache) {
        const cached = getFreshPaginatedEntry(cacheKey);
        if (cached) {
          if (!cancelled) {
            setProducts(cached.products);
            setTotalCount(cached.totalCount);
            setTotalPages(cached.totalPages);
            setError(null);
            setLoading(false);
            setHasFetched(true);
          }
          return;
        }
      }

      try {
        setLoading(true);
        setError(null);

        const from = (safePage - 1) * safePageSize;
        const to = from + safePageSize - 1;

        let query = supabase
          .from('vista_catalogo_activo')
          .select(PRODUCT_SELECT_COLUMNS, { count: 'exact' })
          .eq('activo', true)
          .gt('stock', 0);

        if (normalizedCategory.toLowerCase() !== 'todos') {
          const safeCat = sanitizePostgrestValue(normalizedCategory);
          if (safeCat) {
            query = query.or(`categoria.ilike."${safeCat}",subcategoria.ilike."${safeCat}"`);
          }
        }

        if (safeSearch) {
          const pattern = `%${safeSearch}%`;
          query = query.or(
            `nombre.ilike."${pattern}",descripcion.ilike."${pattern}",categoria.ilike."${pattern}",subcategoria.ilike."${pattern}"`
          );
        }

        if (normalizedSort === 'price-asc') {
          query = query
            .order('precio', { ascending: true, nullsFirst: false })
            .order('id', { ascending: true });
        } else if (normalizedSort === 'price-desc') {
          query = query
            .order('precio', { ascending: false, nullsFirst: false })
            .order('id', { ascending: false });
        } else if (normalizedSort === 'newest') {
          query = query
            .order('created_at', { ascending: false, nullsFirst: false })
            .order('id', { ascending: false });
        } else {
          query = query
            .order('relevante', { ascending: false, nullsFirst: false })
            .order('created_at', { ascending: false, nullsFirst: false })
            .order('id', { ascending: false });
        }

        query = query.range(from, to);

        const { data, count, error: fetchErr } = await query;

        if (fetchErr) throw fetchErr;
        if (cancelled) return;

        const normalized = (data || []).map(normalizeProduct);
        const resolvedCount = typeof count === 'number' ? count : normalized.length;
        const resolvedTotalPages = resolvedCount > 0 ? Math.ceil(resolvedCount / safePageSize) : 0;

        setPaginatedCacheEntry(cacheKey, {
          timestamp: Date.now(),
          products: normalized,
          totalCount: resolvedCount,
          totalPages: resolvedTotalPages
        });

        setProducts(normalized);
        setTotalCount(resolvedCount);
        setTotalPages(resolvedTotalPages);
        setHasFetched(true);
      } catch (err) {
        if (cancelled) return;
        console.error('Error al obtener página del catálogo:', err);
        setError(err.message || 'Error al cargar el catálogo desde Supabase.');
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    loadPage();

    return () => {
      cancelled = true;
    };
  }, [
    enabled,
    cacheKey,
    safePage,
    safePageSize,
    normalizedCategory,
    safeSearch,
    normalizedSort,
    reloadToken
  ]);

  return {
    products,
    totalCount,
    totalPages,
    loading: enabled ? loading : false,
    error,
    hasFetched,
    refetch
  };
}
