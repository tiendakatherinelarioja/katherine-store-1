import { useState, useMemo, useEffect, useRef } from 'react';
import ProductFilters from '../../components/product/ProductFilters';
import ProductGrid from '../../components/product/ProductGrid';
import Pagination from '../../components/ui/Pagination';
import { useCategories } from '../../hooks/useCategories';
import { usePaginatedProducts } from '../../hooks/useProducts';
import { useCart } from '../../context/CartContext';
import { paginateItems } from '../../utils/pagination';
import { motion } from 'framer-motion';
import { SlidersHorizontal, Search, X } from 'lucide-react';

const ITEMS_PER_PAGE = 10;
const SEARCH_DEBOUNCE_MS = 300;
const CATALOG_PAGE_STORAGE_KEY = 'katherine_catalog_page';
const CATALOG_CATEGORY_STORAGE_KEY = 'katherine_catalog_category';

function readInitialCatalogPage(currentCategory) {
  try {
    const savedCategory = sessionStorage.getItem(CATALOG_CATEGORY_STORAGE_KEY);
    if (savedCategory && savedCategory !== currentCategory) {
      return 1;
    }
    const saved = sessionStorage.getItem(CATALOG_PAGE_STORAGE_KEY);
    const parsed = parseInt(saved, 10);
    return Number.isFinite(parsed) && parsed >= 1 ? parsed : 1;
  } catch {
    return 1;
  }
}

export default function Catalog({ products, useServerPagination = true }) {
  const { categoryFilter, setCategoryFilter } = useCart();
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [sortBy, setSortBy] = useState('relevance');
  const [showFilters, setShowFilters] = useState(true);
  const { categoriesList, subcategoriesList } = useCategories();

  const [currentPage, setCurrentPage] = useState(() => readInitialCatalogPage(categoryFilter));
  const [prevCategoryFilter, setPrevCategoryFilter] = useState(categoryFilter);
  const catalogTopRef = useRef(null);

  // Reiniciar pagina si la categoria cambia desde el contexto externo
  if (prevCategoryFilter !== categoryFilter) {
    setPrevCategoryFilter(categoryFilter);
    setCurrentPage(1);
  }

  // Debounce de 300 ms en el buscador para reducir consultas a Supabase
  useEffect(() => {
    const trimmed = searchTerm.trim();
    const delay = trimmed === '' ? 0 : SEARCH_DEBOUNCE_MS;

    const timer = setTimeout(() => {
      setDebouncedSearch((prev) => {
        if (prev !== trimmed) {
          setCurrentPage(1);
        }
        return trimmed;
      });
    }, delay);

    return () => clearTimeout(timer);
  }, [searchTerm]);

  const handleCategoryChange = (nextCategory) => {
    setCategoryFilter(nextCategory);
    setCurrentPage(1);
  };

  const handleSortByChange = (nextSort) => {
    setSortBy(nextSort);
    setCurrentPage(1);
  };

  const handleClearFilters = () => {
    setCategoryFilter('Todos');
    setSearchTerm('');
    setCurrentPage(1);
  };

  // Persistir pagina y categoria actual en sessionStorage al navegar a ProductDetail y volver
  useEffect(() => {
    try {
      sessionStorage.setItem(CATALOG_PAGE_STORAGE_KEY, String(currentPage));
      sessionStorage.setItem(CATALOG_CATEGORY_STORAGE_KEY, categoryFilter || 'Todos');
    } catch {
      // Ignorar si sessionStorage no esta disponible
    }
  }, [currentPage, categoryFilter]);

  // Paginacion server-side real contra vista_catalogo_activo (ahorra egress y escala > 1000 productos)
  const {
    products: serverProducts,
    totalCount: serverTotalCount,
    totalPages: serverTotalPages,
    loading: serverLoading,
    error: serverError,
    hasFetched: serverHasFetched,
    refetch: refetchServerProducts
  } = usePaginatedProducts({
    page: currentPage,
    pageSize: ITEMS_PER_PAGE,
    category: categoryFilter,
    searchTerm: debouncedSearch,
    sortBy,
    enabled: useServerPagination
  });

  const hasFallbackProducts = Array.isArray(products) && products.length > 0;
  const shouldUseFallback =
    !useServerPagination ||
    (Boolean(serverError) && hasFallbackProducts) ||
    (!serverHasFetched && serverLoading && hasFallbackProducts);

  // Respaldo limpio para tests o degradacion si se pasan products por props
  const fallbackFilteredProducts = useMemo(() => {
    if (!shouldUseFallback || !Array.isArray(products)) return [];

    let result = products.filter((p) => p.activo !== false && (p.stock === undefined || p.stock > 0));

    if (categoryFilter !== 'Todos') {
      const lowerFilter = categoryFilter.toLowerCase();
      result = result.filter((p) => {
        const productCat = (p.category || '').toLowerCase();
        const productSub = (p.subcategory || '').toLowerCase();
        return productCat === lowerFilter || productSub === lowerFilter;
      });
    }

    if (debouncedSearch !== '') {
      const term = debouncedSearch.toLowerCase();
      result = result.filter(
        (p) =>
          (p.name || '').toLowerCase().includes(term) ||
          (p.description || '').toLowerCase().includes(term) ||
          (p.category || '').toLowerCase().includes(term) ||
          (p.subcategory || '').toLowerCase().includes(term)
      );
    }

    if (sortBy === 'price-asc') {
      result.sort((a, b) => a.price - b.price);
    } else if (sortBy === 'price-desc') {
      result.sort((a, b) => b.price - a.price);
    } else if (sortBy === 'rating') {
      result.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    } else if (sortBy === 'newest') {
      result.sort((a, b) => {
        if (a.created_at && b.created_at) {
          const diff = new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
          if (diff !== 0) return diff;
        } else if (b.created_at && !a.created_at) {
          return 1;
        } else if (a.created_at && !b.created_at) {
          return -1;
        }
        return String(b.id || '').localeCompare(String(a.id || ''), undefined, { numeric: true });
      });
    } else {
      result.sort((a, b) => {
        if (Boolean(b.relevante) !== Boolean(a.relevante)) {
          return b.relevante ? 1 : -1;
        }
        return String(b.id || '').localeCompare(String(a.id || ''), undefined, { numeric: true });
      });
    }

    return result;
  }, [shouldUseFallback, products, categoryFilter, debouncedSearch, sortBy]);

  const fallbackPagination = useMemo(
    () => paginateItems(fallbackFilteredProducts, currentPage, ITEMS_PER_PAGE),
    [fallbackFilteredProducts, currentPage]
  );

  const displayedProducts = shouldUseFallback ? fallbackPagination.items : serverProducts;
  const totalItems = shouldUseFallback ? fallbackPagination.totalItems : serverTotalCount;
  const totalPages = shouldUseFallback ? fallbackPagination.totalPages : serverTotalPages;
  const activePage = shouldUseFallback
    ? fallbackPagination.currentPage
    : totalPages > 0
      ? Math.min(currentPage, totalPages)
      : 1;

  // Clamping seguro durante render si totalPages disminuye y currentPage queda fuera de rango
  if (totalPages > 0 && currentPage > totalPages) {
    setCurrentPage(totalPages);
  }

  const startIndex = totalItems > 0 ? (activePage - 1) * ITEMS_PER_PAGE : 0;
  const endIndex = totalItems > 0 ? Math.min(startIndex + ITEMS_PER_PAGE, totalItems) : 0;

  const isInitialServerLoading = !shouldUseFallback && serverLoading && displayedProducts.length === 0;
  const isUpdatingPage = !shouldUseFallback && serverLoading && displayedProducts.length > 0;
  const showServerError = !shouldUseFallback && Boolean(serverError) && displayedProducts.length === 0;

  const handlePageChange = (nextPage) => {
    setCurrentPage(nextPage);
    if (catalogTopRef.current && typeof catalogTopRef.current.scrollIntoView === 'function') {
      catalogTopRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <div ref={catalogTopRef} className="min-h-screen bg-white">
      {/* Page Header */}
      <div className="border-b border-gray-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 pb-10">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <div className="flex items-center gap-3 mb-4">
              <div className="w-8 h-[1px] bg-taupe" />
              <span className="text-[10px] font-bold tracking-[0.4em] uppercase text-taupe">
                Catálogo
              </span>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <h1 className="text-3xl sm:text-4xl lg:text-5xl font-jakarta font-medium text-charcoal tracking-tighter leading-tight">
                  Nuestros Productos.
                </h1>
                <p className="mt-3 text-sm text-gray-400 font-sans max-w-md leading-relaxed">
                  Explorá nuestra selección de cosméticos, manicura y accesorios. Filtrá por categoría o buscá lo que necesitás.
                </p>
              </div>

              {/* Filter toggle + results count */}
              <div className="flex items-center gap-4 shrink-0">
                <span className="text-[11px] font-semibold text-gray-400">
                  {totalItems} {totalItems === 1 ? 'producto' : 'productos'}
                </span>
                <button
                  type="button"
                  onClick={() => setShowFilters((v) => !v)}
                  className={`flex items-center gap-2 px-4 py-2 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                    showFilters
                      ? 'bg-charcoal text-alabaster border-charcoal'
                      : 'bg-white text-charcoal border-gray-200 hover:border-charcoal'
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  Filtros
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      </div>

      {/* Body */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 pb-24">
        {/* Filters panel */}
        {showFilters && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className="mb-10"
          >
            <ProductFilters
              selectedCategory={categoryFilter}
              onCategoryChange={handleCategoryChange}
              searchTerm={searchTerm}
              onSearchChange={setSearchTerm}
              sortBy={sortBy}
              onSortByChange={handleSortByChange}
              categoriesList={categoriesList}
              subcategoriesList={subcategoriesList}
            />
          </motion.div>
        )}

        {/* Result meta row */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-8 border-b border-gray-100 pb-4">
          <span className="text-[11px] font-bold text-gray-400 uppercase tracking-widest">
            {isInitialServerLoading
              ? 'Cargando catálogo...'
              : totalItems === 0
                ? 'Sin resultados'
                : `Mostrando ${startIndex + 1}-${endIndex} de ${totalItems}`}
          </span>
          {(categoryFilter !== 'Todos' || searchTerm.trim() !== '') && (
            <button
              type="button"
              onClick={handleClearFilters}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-taupe hover:text-charcoal transition-colors cursor-pointer border-b border-taupe/40 hover:border-charcoal pb-px"
            >
              <span>Limpiar filtros</span>
              <X className="w-3 h-3" />
            </button>
          )}
        </div>

        {/* Content states */}
        {isInitialServerLoading ? (
          <div
            aria-label="Cargando productos"
            className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6"
          >
            {Array.from({ length: ITEMS_PER_PAGE }, (_, i) => (
              <div
                key={i}
                className="rounded-2xl border border-gray-100 overflow-hidden bg-white animate-pulse"
              >
                <div className="aspect-[4/5] bg-gray-100" />
                <div className="p-4 space-y-2.5">
                  <div className="h-3 bg-gray-100 rounded w-1/3" />
                  <div className="h-4 bg-gray-100 rounded w-3/4" />
                  <div className="h-4 bg-gray-100 rounded w-1/2" />
                </div>
              </div>
            ))}
          </div>
        ) : showServerError ? (
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <h3 className="text-xl font-jakarta font-medium text-charcoal mb-2">
              No pudimos cargar el catálogo
            </h3>
            <p className="text-sm text-gray-400 mb-6 max-w-sm">
              Ocurrió un problema al consultar los productos. Intentá nuevamente en unos segundos.
            </p>
            <button
              type="button"
              onClick={refetchServerProducts}
              className="px-6 py-3 bg-charcoal text-alabaster text-xs font-bold rounded-full hover:bg-black transition-colors cursor-pointer"
            >
              Reintentar
            </button>
          </div>
        ) : totalItems === 0 ? (
          <div className="flex flex-col items-center justify-center py-32 text-center">
            <Search className="w-12 h-12 text-gray-300 mb-5" />
            <h3 className="text-xl font-jakarta font-medium text-charcoal mb-2">Sin resultados</h3>
            <p className="text-sm text-gray-400 mb-8 max-w-sm">
              No encontramos productos que coincidan con tu búsqueda. Probá con otros filtros.
            </p>
            <button
              type="button"
              onClick={handleClearFilters}
              className="px-6 py-3 bg-charcoal text-alabaster text-xs font-bold rounded-full hover:bg-black transition-colors cursor-pointer"
            >
              Ver todos los productos
            </button>
          </div>
        ) : (
          <div className={isUpdatingPage ? 'opacity-60 pointer-events-none transition-opacity' : 'transition-opacity'}>
            <ProductGrid products={displayedProducts} />
          </div>
        )}

        {/* Paginacion truncada */}
        <Pagination
          currentPage={activePage}
          totalPages={totalPages}
          onPageChange={handlePageChange}
          totalItems={totalItems}
          itemsPerPage={ITEMS_PER_PAGE}
          variant="catalog"
          itemLabel="productos"
        />
      </div>
    </div>
  );
}
