import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import CartToast from '../CartToast';

describe('CartToast', () => {
  it('no renderiza nada cuando toast es null', () => {
    render(<CartToast toast={null} onDismiss={vi.fn()} onOpenCart={vi.fn()} />);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('muestra el producto agregado, cantidad y permite abrir el carrito o cerrar', async () => {
    const user = userEvent.setup();
    const onDismiss = vi.fn();
    const onOpenCart = vi.fn();

    render(
      <CartToast
        toast={{ id: 1, name: 'Labial Mate', quantity: 2, image: 'https://example.com/img.webp' }}
        onDismiss={onDismiss}
        onOpenCart={onOpenCart}
      />
    );

    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.getByText('Agregado al carrito')).toBeInTheDocument();
    expect(screen.getByText('2x Labial Mate')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Ver carrito' }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(onOpenCart).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Cerrar aviso' }));
    expect(onDismiss).toHaveBeenCalledTimes(2);
  });
});
