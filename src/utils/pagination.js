/**
 * Utilidades puras para paginacion numerada truncada y segmentacion segura de listas.
 */

export const ELLIPSIS = '...';

function createRange(start, end) {
  const length = end - start + 1;
  if (length <= 0) return [];
  return Array.from({ length }, (_, idx) => start + idx);
}

/**
 * Genera un arreglo compacto de paginas con elipsis.
 * Con siblingCount = 1, devuelve como maximo 7 elementos (ej: [1, '...', 4, 5, 6, '...', 52]).
 */
export function getPaginationRange({ currentPage, totalPages, siblingCount = 1 }) {
  const safeTotal = Number.isFinite(totalPages) ? Math.floor(totalPages) : 0;
  if (safeTotal <= 0) return [];

  const safeSiblings = Number.isFinite(siblingCount) ? Math.max(0, Math.floor(siblingCount)) : 1;
  const parsedCurrent = Number.isFinite(currentPage) ? Math.floor(currentPage) : 1;
  const safeCurrent = Math.min(Math.max(1, parsedCurrent), safeTotal);

  // firstPage + leftDots + leftSiblings + current + rightSiblings + rightDots + lastPage
  const totalPageSlots = safeSiblings * 2 + 5;

  if (safeTotal <= totalPageSlots) {
    return createRange(1, safeTotal);
  }

  const leftSiblingIndex = Math.max(safeCurrent - safeSiblings, 1);
  const rightSiblingIndex = Math.min(safeCurrent + safeSiblings, safeTotal);

  const shouldShowLeftDots = leftSiblingIndex > 3;
  const shouldShowRightDots = rightSiblingIndex < safeTotal - 2;

  if (!shouldShowLeftDots && shouldShowRightDots) {
    const leftItemCount = 3 + 2 * safeSiblings;
    const leftRange = createRange(1, leftItemCount);
    return [...leftRange, ELLIPSIS, safeTotal];
  }

  if (shouldShowLeftDots && !shouldShowRightDots) {
    const rightItemCount = 3 + 2 * safeSiblings;
    const rightRange = createRange(safeTotal - rightItemCount + 1, safeTotal);
    return [1, ELLIPSIS, ...rightRange];
  }

  const middleRange = createRange(leftSiblingIndex, rightSiblingIndex);
  return [1, ELLIPSIS, ...middleRange, ELLIPSIS, safeTotal];
}

/**
 * Pagina un arreglo haciendo clamping seguro de currentPage.
 */
export function paginateItems(items, currentPage = 1, pageSize = 10) {
  const safeItems = Array.isArray(items) ? items : [];
  const totalItems = safeItems.length;
  const safePageSize = Number.isFinite(pageSize) && pageSize >= 1 ? Math.floor(pageSize) : 10;
  const totalPages = totalItems > 0 ? Math.ceil(totalItems / safePageSize) : 0;

  const parsedCurrent = Number.isFinite(currentPage) ? Math.floor(currentPage) : 1;
  const clampedPage = totalPages > 0
    ? Math.min(Math.max(1, parsedCurrent), totalPages)
    : 1;

  const startIndex = totalItems > 0 ? (clampedPage - 1) * safePageSize : 0;
  const endIndex = totalItems > 0 ? Math.min(startIndex + safePageSize, totalItems) : 0;
  const paginated = totalItems > 0 ? safeItems.slice(startIndex, endIndex) : [];

  return {
    items: paginated,
    currentPage: clampedPage,
    totalPages,
    startIndex,
    endIndex,
    totalItems
  };
}
