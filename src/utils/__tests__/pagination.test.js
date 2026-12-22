import { describe, it, expect } from 'vitest';
import { getPaginationRange, paginateItems, ELLIPSIS } from '../pagination';

describe('pagination utils', () => {
  describe('getPaginationRange', () => {
    it('retorna arreglo vacio cuando totalPages es invalido o <= 0', () => {
      expect(getPaginationRange({ currentPage: 1, totalPages: 0 })).toEqual([]);
      expect(getPaginationRange({ currentPage: 1, totalPages: -5 })).toEqual([]);
      expect(getPaginationRange({ currentPage: 1, totalPages: NaN })).toEqual([]);
      expect(getPaginationRange({ currentPage: 1, totalPages: Infinity })).toEqual([]);
      expect(getPaginationRange({ currentPage: 1, totalPages: undefined })).toEqual([]);
    });

    it('retorna todas las paginas sin elipsis cuando totalPages <= 7', () => {
      expect(getPaginationRange({ currentPage: 1, totalPages: 1 })).toEqual([1]);
      expect(getPaginationRange({ currentPage: 2, totalPages: 5 })).toEqual([1, 2, 3, 4, 5]);
      expect(getPaginationRange({ currentPage: 4, totalPages: 7 })).toEqual([1, 2, 3, 4, 5, 6, 7]);
    });

    it('muestra elipsis solo a la derecha en las primeras paginas de 52', () => {
      expect(getPaginationRange({ currentPage: 1, totalPages: 52 })).toEqual([
        1, 2, 3, 4, 5, ELLIPSIS, 52
      ]);
      expect(getPaginationRange({ currentPage: 4, totalPages: 52 })).toEqual([
        1, 2, 3, 4, 5, ELLIPSIS, 52
      ]);
    });

    it('muestra elipsis a ambos lados en paginas intermedias de 52', () => {
      expect(getPaginationRange({ currentPage: 5, totalPages: 52 })).toEqual([
        1, ELLIPSIS, 4, 5, 6, ELLIPSIS, 52
      ]);
      expect(getPaginationRange({ currentPage: 25, totalPages: 52 })).toEqual([
        1, ELLIPSIS, 24, 25, 26, ELLIPSIS, 52
      ]);
    });

    it('muestra elipsis solo a la izquierda en las ultimas paginas de 52', () => {
      expect(getPaginationRange({ currentPage: 49, totalPages: 52 })).toEqual([
        1, ELLIPSIS, 48, 49, 50, 51, 52
      ]);
      expect(getPaginationRange({ currentPage: 52, totalPages: 52 })).toEqual([
        1, ELLIPSIS, 48, 49, 50, 51, 52
      ]);
    });

    it('hace clamping seguro ante currentPage fuera de rango o no numerico', () => {
      expect(getPaginationRange({ currentPage: -10, totalPages: 52 })).toEqual([
        1, 2, 3, 4, 5, ELLIPSIS, 52
      ]);
      expect(getPaginationRange({ currentPage: 999, totalPages: 52 })).toEqual([
        1, ELLIPSIS, 48, 49, 50, 51, 52
      ]);
      expect(getPaginationRange({ currentPage: NaN, totalPages: 10 })).toEqual([
        1, 2, 3, 4, 5, ELLIPSIS, 10
      ]);
    });

    it('maneja siblingCount personalizado o invalido', () => {
      expect(getPaginationRange({ currentPage: 10, totalPages: 20, siblingCount: 2 })).toEqual([
        1, ELLIPSIS, 8, 9, 10, 11, 12, ELLIPSIS, 20
      ]);
      expect(getPaginationRange({ currentPage: 10, totalPages: 20, siblingCount: -3 })).toEqual([
        1, ELLIPSIS, 10, ELLIPSIS, 20
      ]);
    });
  });

  describe('paginateItems', () => {
    const sampleItems = Array.from({ length: 25 }, (_, idx) => ({ id: idx + 1 }));

    it('pagina correctamente de a 10 items por defecto', () => {
      const page1 = paginateItems(sampleItems, 1, 10);
      expect(page1.items).toHaveLength(10);
      expect(page1.items[0].id).toBe(1);
      expect(page1.items[9].id).toBe(10);
      expect(page1.currentPage).toBe(1);
      expect(page1.totalPages).toBe(3);
      expect(page1.startIndex).toBe(0);
      expect(page1.endIndex).toBe(10);
      expect(page1.totalItems).toBe(25);

      const page3 = paginateItems(sampleItems, 3, 10);
      expect(page3.items).toHaveLength(5);
      expect(page3.items[0].id).toBe(21);
      expect(page3.items[4].id).toBe(25);
      expect(page3.startIndex).toBe(20);
      expect(page3.endIndex).toBe(25);
    });

    it('hace clamping cuando currentPage excede totalPages o es menor que 1', () => {
      const over = paginateItems(sampleItems, 99, 10);
      expect(over.currentPage).toBe(3);
      expect(over.items).toHaveLength(5);

      const under = paginateItems(sampleItems, 0, 10);
      expect(under.currentPage).toBe(1);
      expect(under.items).toHaveLength(10);
    });

    it('maneja arreglo vacio y entradas no-array sin errores', () => {
      expect(paginateItems([], 2, 10)).toEqual({
        items: [],
        currentPage: 1,
        totalPages: 0,
        startIndex: 0,
        endIndex: 0,
        totalItems: 0
      });

      expect(paginateItems(null, 1, 10)).toEqual({
        items: [],
        currentPage: 1,
        totalPages: 0,
        startIndex: 0,
        endIndex: 0,
        totalItems: 0
      });
    });

    it('usa pageSize 10 por defecto cuando el pageSize es invalido', () => {
      const result = paginateItems(sampleItems, 1, 0);
      expect(result.items).toHaveLength(10);
      expect(result.totalPages).toBe(3);
    });
  });
});
