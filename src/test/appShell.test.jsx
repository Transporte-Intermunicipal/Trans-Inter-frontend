import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppShell } from '../components/layout/AppShell';
import { useAuthStore } from '../store/authStore';

describe('AppShell sidebar icons & collapse mode', () => {
  beforeEach(() => {
    window.localStorage.clear();
    useAuthStore.setState({
      isAuthenticated: true,
      token: 'tok-test',
      logout: vi.fn().mockResolvedValue(undefined),
      user: {
        id: 1,
        nombre: 'Laura Gómez',
        rol: 'administrador',
        correo: 'admin@demo.com',
      },
    });
  });

  it('renders representative icons on every sidebar navigation link', () => {
    render(
      <MemoryRouter initialEntries={['/cuenta']}>
        <AppShell sectionTitle="Mi cuenta">
          <div>Contenido de prueba</div>
        </AppShell>
      </MemoryRouter>
    );

    const aside = document.getElementById('app-sidebar');
    expect(aside).toBeTruthy();

    const links = aside.querySelectorAll('nav a');
    expect(links.length).toBe(11);
    for (const link of links) {
      expect(link.querySelector('svg[aria-hidden="true"]')).toBeTruthy();
    }
    expect(screen.getByRole('link', { name: 'Portal público' }).querySelector('svg')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Cerrar sesión' }).querySelector('svg')).toBeTruthy();
  });

  it('toggles between expanded and icon-only collapsed sidebar and adapts grid layout', () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/cuenta']}>
        <AppShell sectionTitle="Mi cuenta">
          <div>Contenido adaptable</div>
        </AppShell>
      </MemoryRouter>
    );

    const shellGrid = container.firstElementChild;
    const aside = document.getElementById('app-sidebar');
    const toggleBtn = screen.getByRole('button', { name: 'Ocultar barra lateral' });

    expect(shellGrid.className).toContain('lg:grid-cols-[248px_1fr]');
    expect(aside.className).toContain('lg:w-[248px]');
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'true');

    fireEvent.click(toggleBtn);

    expect(shellGrid.className).toContain('lg:grid-cols-[78px_1fr]');
    expect(aside.className).toContain('lg:w-[78px]');
    expect(window.localStorage.getItem('via_sidebar_collapsed')).toBe('true');

    const expandBtn = screen.getByRole('button', { name: 'Expandir barra lateral' });
    expect(expandBtn).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByText('Mi cuenta', { selector: 'nav span' }).className).toContain('lg:sr-only');
    expect(screen.getByText(/Trans-Inter/).closest('div').className).toContain('lg:sr-only');

    fireEvent.click(expandBtn);
    expect(shellGrid.className).toContain('lg:grid-cols-[248px_1fr]');
    expect(window.localStorage.getItem('via_sidebar_collapsed')).toBe('false');
  });
});
