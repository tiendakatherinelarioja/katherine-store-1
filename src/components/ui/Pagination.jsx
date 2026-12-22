import { useMemo } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { getPaginationRange, ELLIPSIS } from '../../utils/pagination';

export default function Pagination({
  currentPage = 1,
  totalPages = 0,
  onPageChange,
  totalItems,
  itemsPerPage,
  variant = 'catalog',
  itemLabel = 'resultados'
}) {
  const safeTotalPages = Number.isFinite(totalPages) ? Math.floor(totalPages) : 0;
  const safeCurrentPage = useMemo(() => {
    if (safeTotalPages <= 0) return 1;
    const parsed = Number.isFinite(currentPage) ? Math.floor(currentPage) : 1;
    return Math.min(Math.max(1, parsed), safeTotalPages);
  }, [currentPage, safeTotalPages]);

  const paginationRange = useMemo(
    () =>
      getPaginationRange({
        currentPage: safeCurrentPage,
        totalPages: safeTotalPages,
        siblingCount: 1
      }),
    [safeCurrentPage, safeTotalPages]
  );

  if (safeTotalPages <= 1) {
    return null;
  }

  const isAdmin = variant === 'admin';
  const hasRangeInfo =
    Number.isFinite(totalItems) &&
    totalItems > 0 &&
    Number.isFinite(itemsPerPage) &&
    itemsPerPage > 0;

  const rangeStart = hasRangeInfo ? (safeCurrentPage - 1) * itemsPerPage + 1 : 0;
  const rangeEnd = hasRangeInfo ? Math.min(safeCurrentPage * itemsPerPage, totalItems) : 0;

  const handleChange = (targetPage) => {
    if (typeof onPageChange !== 'function') return;
    if (targetPage < 1 || targetPage > safeTotalPages || targetPage === safeCurrentPage) return;
    onPageChange(targetPage);
  };

  const prevDisabled = safeCurrentPage <= 1;
  const nextDisabled = safeCurrentPage >= safeTotalPages;

  if (isAdmin) {
    return (
      <nav
        aria-label="Paginación"
        className="flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-gray-100 pt-4 mt-4 shrink-0"
      >
        <span className="text-[11px] text-gray-400 font-bold uppercase tracking-wider text-center sm:text-left">
          {hasRangeInfo
            ? `Página ${safeCurrentPage} de ${safeTotalPages} · ${rangeStart}-${rangeEnd} de ${totalItems} ${itemLabel}`
            : `Página ${safeCurrentPage} de ${safeTotalPages}`}
        </span>

        {/* Vista movil compacta */}
        <div className="flex sm:hidden items-center justify-between gap-2 w-full">
          <button
            type="button"
            onClick={() => handleChange(safeCurrentPage - 1)}
            disabled={prevDisabled}
            aria-label="Página anterior"
            className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold rounded-lg border transition-colors ${
              prevDisabled
                ? 'border-gray-100 text-gray-300 bg-gray-50 cursor-not-allowed'
                : 'border-gray-200 text-zinc-800 bg-white hover:bg-gray-50 cursor-pointer'
            }`}
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            Anterior
          </button>

          <span className="text-xs font-semibold text-gray-600 tabular-nums">
            Pág. {safeCurrentPage} de {safeTotalPages}
          </span>

          <button
            type="button"
            onClick={() => handleChange(safeCurrentPage + 1)}
            disabled={nextDisabled}
            aria-label="Página siguiente"
            className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold rounded-lg border transition-colors ${
              nextDisabled
                ? 'border-gray-100 text-gray-300 bg-gray-50 cursor-not-allowed'
                : 'border-gray-200 text-zinc-800 bg-white hover:bg-gray-50 cursor-pointer'
            }`}
          >
            Siguiente
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Vista desktop truncada con elipsis */}
        <div className="hidden sm:flex items-center gap-1">
          <button
            type="button"
            onClick={() => handleChange(safeCurrentPage - 1)}
            disabled={prevDisabled}
            aria-label="Página anterior"
            className={`p-1.5 border rounded-lg transition-colors bg-white ${
              prevDisabled
                ? 'border-gray-100 text-gray-300 cursor-not-allowed'
                : 'border-gray-200 text-gray-600 hover:bg-gray-50 hover:border-zinc-700 cursor-pointer'
            }`}
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          {paginationRange.map((item, idx) => {
            if (item === ELLIPSIS) {
              return (
                <span
                  key={`ellipsis-admin-${idx}`}
                  aria-hidden="true"
                  className="w-7 h-7 flex items-center justify-center text-xs font-bold text-gray-400 select-none"
                >
                  ...
                </span>
              );
            }

            const isActive = item === safeCurrentPage;
            return (
              <button
                key={item}
                type="button"
                onClick={() => handleChange(item)}
                aria-label={`Página ${item}`}
                aria-current={isActive ? 'page' : undefined}
                className={`min-w-[28px] h-7 px-2 rounded-lg text-xs font-bold border transition-all tabular-nums ${
                  isActive
                    ? 'bg-zinc-900 text-white border-zinc-900 cursor-default'
                    : 'bg-white border-gray-200 text-gray-500 hover:border-zinc-700 hover:text-zinc-900 cursor-pointer'
                }`}
              >
                {item}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => handleChange(safeCurrentPage + 1)}
            disabled={nextDisabled}
            aria-label="Página siguiente"
            className={`p-1.5 border rounded-lg transition-colors bg-white ${
              nextDisabled
                ? 'border-gray-100 text-gray-300 cursor-not-allowed'
                : 'border-gray-200 text-gray-600 hover:bg-gray-50 hover:border-zinc-700 cursor-pointer'
            }`}
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </nav>
    );
  }

  return (
    <nav
      aria-label="Paginación"
      className="mt-14 pt-8 border-t border-gray-100 flex flex-col items-center gap-4"
    >
      {/* Vista movil compacta */}
      <div className="flex sm:hidden items-center justify-between gap-2 w-full">
        <button
          type="button"
          onClick={() => handleChange(safeCurrentPage - 1)}
          disabled={prevDisabled}
          aria-label="Página anterior"
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold border transition-all ${
            prevDisabled
              ? 'border-gray-100 text-gray-300 bg-gray-50 cursor-not-allowed'
              : 'border-gray-200 text-charcoal bg-white hover:bg-charcoal hover:text-alabaster hover:border-charcoal cursor-pointer'
          }`}
        >
          <ChevronLeft className="w-4 h-4" />
          Anterior
        </button>

        <span className="text-xs font-semibold text-gray-500 tabular-nums">
          Página {safeCurrentPage} de {safeTotalPages}
        </span>

        <button
          type="button"
          onClick={() => handleChange(safeCurrentPage + 1)}
          disabled={nextDisabled}
          aria-label="Página siguiente"
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold border transition-all ${
            nextDisabled
              ? 'border-gray-100 text-gray-300 bg-gray-50 cursor-not-allowed'
              : 'border-gray-200 text-charcoal bg-white hover:bg-charcoal hover:text-alabaster hover:border-charcoal cursor-pointer'
          }`}
        >
          Siguiente
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* Vista desktop truncada con elipsis */}
      <div className="hidden sm:flex items-center justify-center gap-2">
        <button
          type="button"
          onClick={() => handleChange(safeCurrentPage - 1)}
          disabled={prevDisabled}
          aria-label="Página anterior"
          className={`h-9 px-3 rounded-full inline-flex items-center gap-1 text-xs font-bold border transition-all ${
            prevDisabled
              ? 'border-gray-100 text-gray-300 cursor-not-allowed'
              : 'border-gray-200 text-charcoal hover:bg-charcoal hover:text-alabaster hover:border-charcoal cursor-pointer'
          }`}
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Anterior</span>
        </button>

        <div className="flex items-center gap-1.5">
          {paginationRange.map((item, idx) => {
            if (item === ELLIPSIS) {
              return (
                <span
                  key={`ellipsis-catalog-${idx}`}
                  aria-hidden="true"
                  className="w-9 h-9 flex items-center justify-center text-xs font-bold text-gray-400 select-none"
                >
                  ...
                </span>
              );
            }

            const isActive = item === safeCurrentPage;
            return (
              <button
                key={item}
                type="button"
                onClick={() => handleChange(item)}
                aria-label={`Página ${item}`}
                aria-current={isActive ? 'page' : undefined}
                className={`min-w-[36px] h-9 px-2.5 rounded-full text-xs font-bold border transition-all tabular-nums ${
                  isActive
                    ? 'bg-charcoal text-alabaster border-charcoal cursor-default'
                    : 'bg-white border-gray-200 text-gray-500 hover:border-charcoal hover:text-charcoal cursor-pointer'
                }`}
              >
                {item}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => handleChange(safeCurrentPage + 1)}
          disabled={nextDisabled}
          aria-label="Página siguiente"
          className={`h-9 px-3 rounded-full inline-flex items-center gap-1 text-xs font-bold border transition-all ${
            nextDisabled
              ? 'border-gray-100 text-gray-300 cursor-not-allowed'
              : 'border-gray-200 text-charcoal hover:bg-charcoal hover:text-alabaster hover:border-charcoal cursor-pointer'
          }`}
        >
          <span>Siguiente</span>
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {hasRangeInfo && (
        <p className="text-[11px] font-semibold text-gray-400 tracking-wide">
          Mostrando {rangeStart}-{rangeEnd} de {totalItems} {itemLabel}
        </p>
      )}
    </nav>
  );
}
