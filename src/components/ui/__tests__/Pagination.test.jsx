import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Pagination from '../Pagination';

describe('Pagination component', () => {
  it('no renderiza nada cuando totalPages <= 1', () => {
    const { container, rerender } = render(
      <Pagination currentPage={1} totalPages={1} onPageChange={vi.fn()} />
    );
    expect(container.firstChild).toBeNull();

    rerender(<Pagination currentPage={1} totalPages={0} onPageChange={vi.fn()} />);
    expect(container.firstChild).toBeNull();
  });

  it('renderiza paginacion truncada con elipsis para 52 paginas y deshabilita Anterior en pagina 1', () => {
    render(
      <Pagination
        currentPage={1}
        totalPages={52}
        totalItems={515}
        itemsPerPage={10}
        onPageChange={vi.fn()}
      />
    );

    const prevButtons = screen.getAllByRole('button', { name: 'Página anterior' });
    prevButtons.forEach((btn) => expect(btn).toBeDisabled());

    const nextButtons = screen.getAllByRole('button', { name: 'Página siguiente' });
    nextButtons.forEach((btn) => expect(btn).toBeEnabled());

    expect(screen.getByRole('button', { name: 'Página 1' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('button', { name: 'Página 5' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Página 52' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Página 25' })).not.toBeInTheDocument();
    expect(screen.getByText('...')).toBeInTheDocument();
    expect(screen.getByText(/Mostrando 1-10 de 515 resultados/)).toBeInTheDocument();
  });

  it('muestra dos elipsis en pagina intermedia y deshabilita Siguiente en la ultima pagina', () => {
    const { rerender } = render(
      <Pagination currentPage={25} totalPages={52} onPageChange={vi.fn()} />
    );

    expect(screen.getAllByText('...')).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'Página 24' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Página 25' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('button', { name: 'Página 26' })).toBeInTheDocument();

    rerender(<Pagination currentPage={52} totalPages={52} onPageChange={vi.fn()} />);
    const nextButtons = screen.getAllByRole('button', { name: 'Página siguiente' });
    nextButtons.forEach((btn) => expect(btn).toBeDisabled());
  });

  it('llama a onPageChange al hacer click en una pagina o en Siguiente/Anterior', async () => {
    const user = userEvent.setup();
    const onPageChange = vi.fn();

    render(<Pagination currentPage={3} totalPages={52} onPageChange={onPageChange} />);

    await user.click(screen.getByRole('button', { name: 'Página 52' }));
    expect(onPageChange).toHaveBeenCalledWith(52);

    const nextButtons = screen.getAllByRole('button', { name: 'Página siguiente' });
    await user.click(nextButtons[0]);
    expect(onPageChange).toHaveBeenCalledWith(4);

    const prevButtons = screen.getAllByRole('button', { name: 'Página anterior' });
    await user.click(prevButtons[0]);
    expect(onPageChange).toHaveBeenCalledWith(2);
  });

  it('soporta variante admin mostrando resumen de pagina y rango', () => {
    render(
      <Pagination
        variant="admin"
        currentPage={2}
        totalPages={10}
        totalItems={95}
        itemsPerPage={10}
        itemLabel="productos"
        onPageChange={vi.fn()}
      />
    );

    expect(screen.getByText(/Página 2 de 10 · 11-20 de 95 productos/)).toBeInTheDocument();
  });
});
