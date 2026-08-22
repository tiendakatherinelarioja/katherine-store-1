import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '../services/supabaseClient';

export function useProducts(isAdmin = false, enabled = true) {
  const cacheKey = isAdmin ? 'katherine_admin_products_cache' : 'katherine_client_products_cache';

  // Read initial data from local cache for instant 0-second load
  const [products, setProducts] = useState(() => {
    try {
      const cached = localStorage.getItem(cacheKey);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch (e) {
      console.warn('Error al leer caché inicial de productos:', e);
    }
    return [];
  });

  // If we have cached products, start with loading = false
  const [loading, setLoading] = useState(() => {
    try {
      const cached = localStorage.getItem(cacheKey);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return false;
        }
      }
    } catch (e) {}
    return true;
  });

  const [error, setError] = useState(null);
  const isFirstLoad = useRef(true);

  const fetchProducts = useCallback(async (category = null) => {
    try {
      // Only show full loading spinner if we don't already have cached products
      setProducts((current) => {
        if (!current || current.length === 0) {
          setLoading(true);
        }
        return current;
      });
      setError(null);

      // Select table or optimized active view
      const source = isAdmin ? 'productos' : 'vista_catalogo_activo';
      // Select only the essential columns needed by UI
      let query = supabase.from(source).select('id, nombre, precio, imagen_url, categoria, subcategoria, descripcion, stock, activo, relevante, created_at');

      // Filter by category column using lowcase database ENUM representation
      if (category && category !== 'Todos') {
        query = query.eq('categoria', category.toLowerCase());
      }

      const { data, error: fetchErr } = await query;

      if (fetchErr) throw fetchErr;

      // Normalize fields so the front-end components render seamlessly
      const normalized = (data || []).map((item) => ({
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
      }));

      setProducts(normalized);

      // Save to local cache for instant future loads (without category filter)
      if (!category || category === 'Todos') {
        try {
          localStorage.setItem(cacheKey, JSON.stringify(normalized));
        } catch (storageErr) {
          // If storage quota exceeded due to heavy base64 images, silently ignore
          console.warn('No se pudo guardar la caché completa de productos en localStorage:', storageErr);
        }
      }
    } catch (err) {
      console.error('Error al obtener productos:', err);
      // Only show visible UI error if we have no products cached at all
      setProducts((current) => {
        if (!current || current.length === 0) {
          setError(err.message || 'Error al conectar con el catálogo en Supabase.');
        }
        return current;
      });
    } finally {
      setLoading(false);
    }
  }, [isAdmin, cacheKey]);

  // Initial load
  useEffect(() => {
    if (enabled) {
      fetchProducts();
    }
  }, [fetchProducts, enabled]);

  // Invalidate both client and admin caches upon modifications
  const invalidateCaches = () => {
    localStorage.removeItem('katherine_client_products_cache');
    localStorage.removeItem('katherine_admin_products_cache');
  };

  // Admin stock modifications
  const updateProductStock = async (productId, newStock) => {
    try {
      const parsedStock = Math.max(0, parseInt(newStock, 10));
      const { error: updateErr } = await supabase
        .from('productos')
        .update({ stock: parsedStock })
        .eq('id', productId);

      if (updateErr) throw updateErr;
      
      // Update local state instantly and update cache
      setProducts((prev) => {
        const updated = prev.map((p) => (p.id === productId ? { ...p, stock: parsedStock } : p));
        try {
          localStorage.setItem(cacheKey, JSON.stringify(updated));
        } catch {}
        return updated;
      });
      // Invalidate only the OTHER cache (admin vs client) so the updated one is not lost
      const otherKey = isAdmin ? 'katherine_client_products_cache' : 'katherine_admin_products_cache';
      localStorage.removeItem(otherKey);
    } catch (err) {
      console.error('Error al actualizar stock:', err);
      alert('Error en base de datos al actualizar stock: ' + err.message);
    }
  };

  // Admin price modifications
  const updateProductPrice = async (productId, newPrice) => {
    try {
      const parsedPrice = Math.max(0, parseFloat(newPrice));
      const { error: updateErr } = await supabase
        .from('productos')
        .update({ precio: parsedPrice })
        .eq('id', productId);

      if (updateErr) throw updateErr;

      setProducts((prev) => {
        const updated = prev.map((p) => (p.id === productId ? { ...p, price: parsedPrice } : p));
        try {
          localStorage.setItem(cacheKey, JSON.stringify(updated));
        } catch {}
        return updated;
      });
      // Invalidate only the OTHER cache so the updated one is not lost
      const otherKey = isAdmin ? 'katherine_client_products_cache' : 'katherine_admin_products_cache';
      localStorage.removeItem(otherKey);
    } catch (err) {
      console.error('Error al actualizar precio:', err);
      alert('Error en base de datos al actualizar precio: ' + err.message);
    }
  };

  // Add new product
  const addProduct = async (productData) => {
    try {
      const insertData = {
        nombre: productData.name,
        precio: parseFloat(productData.price),
        stock: parseInt(productData.stock, 10),
        categoria: productData.category.toLowerCase(),
        subcategoria: productData.subcategory ? productData.subcategory.toLowerCase() : null,
        descripcion: productData.description,
        imagen_url: productData.image,
        activo: productData.activo !== undefined ? productData.activo : true,
        relevante: productData.relevante !== undefined ? productData.relevante : false
      };

      const { error: insertErr } = await supabase
        .from('productos')
        .insert([insertData]);

      if (insertErr) {
        if (insertErr.code === '42703' || insertErr.message.includes('column "activo"')) {
          console.warn('La columna "activo" no existe. Reintentando sin esta columna. Por favor ejecute la migración SQL.');
          const retryData = { ...insertData };
          delete retryData.activo;
          const { error: retryErr } = await supabase.from('productos').insert([retryData]);
          if (retryErr) throw retryErr;
          alert('Producto guardado con éxito. Nota: Para habilitar el estado Activo/Inactivo, debe ejecutar la migración SQL en Supabase.');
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

  // Edit existing product details
  const editProduct = async (productId, productData) => {
    try {
      const updateData = {
        nombre: productData.name,
        precio: parseFloat(productData.price),
        stock: parseInt(productData.stock, 10),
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
          console.warn('La columna "activo" no existe. Reintentando sin esta columna. Por favor ejecute la migración SQL.');
          const retryData = { ...updateData };
          delete retryData.activo;
          const { error: retryErr } = await supabase.from('productos').update(retryData).eq('id', productId);
          if (retryErr) throw retryErr;
          alert('Producto editado con éxito. Nota: Para habilitar el estado Activo/Inactivo, debe ejecutar la migración SQL en Supabase.');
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

  // Delete product
  const deleteProduct = async (productId) => {
    try {
      const { error: deleteErr } = await supabase
        .from('productos')
        .delete()
        .eq('id', productId);

      if (deleteErr) throw deleteErr;

      setProducts((prev) => {
        const updated = prev.filter((p) => p.id !== productId);
        try {
          localStorage.setItem(cacheKey, JSON.stringify(updated));
        } catch {}
        return updated;
      });
      invalidateCaches();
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
