import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ChristmasHero from '../ChristmasHero';

describe('ChristmasHero', () => {
  it('muestra textos configurables, capa de nieve y ejecuta ambos botones CTA', async () => {
    const user = userEvent.setup();
    const onExplore = vi.fn();

    render(
      <ChristmasHero
        onExplore={onExplore}
        config={{
          etiqueta: 'Especial Fiestas',
          titulo: 'Felices Fiestas',
          subtitulo: 'Regalos seleccionados para vos.',
          efectos_activos: true
        }}
      />
    );

    expect(screen.getByText('Especial Fiestas')).toBeInTheDocument();
    expect(screen.getByText('Felices Fiestas')).toBeInTheDocument();
    expect(screen.getByText('Regalos seleccionados para vos.')).toBeInTheDocument();
    expect(screen.getByTestId('seasonal-snow-layer')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Explorar Catálogo/i }));
    expect(onExplore).toHaveBeenCalledWith('Todos');

    await user.click(screen.getByRole('button', { name: /Ver Novedades/i }));
    expect(onExplore).toHaveBeenCalledWith('Maquillaje');
  });

  it('oculta los efectos de nieve cuando efectos_activos es false', () => {
    render(
      <ChristmasHero
        onExplore={vi.fn()}
        config={{
          efectos_activos: false
        }}
      />
    );

    expect(screen.queryByTestId('seasonal-snow-layer')).not.toBeInTheDocument();
  });
});
