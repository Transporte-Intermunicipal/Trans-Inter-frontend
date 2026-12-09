import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { GuestRoute, ProtectedRoute } from '../routes/ProtectedRoute';
import { RoleRoute } from '../routes/RoleRoute';
import { useAuthStore } from '../store/authStore';

function resetAuthStore(overrides = {}) {
  useAuthStore.setState({
    user: null,
    token: null,
    refreshToken: null,
    isAuthenticated: false,
    isHydrating: false,
    hasHydratedSession: true,
    loading: false,
    error: null,
    sessionNotice: null,
    ...overrides,
  });
}

describe('Route guards', () => {
  beforeEach(() => {
    resetAuthStore();
  });

  it('ProtectedRoute redirige a /login cuando no hay sesión', () => {
    render(
      <MemoryRouter initialEntries={['/cuenta']}>
        <Routes>
          <Route path="/login" element={<div>Pantalla Login</div>} />
          <Route element={<ProtectedRoute />}>
            <Route path="/cuenta" element={<div>Mi Cuenta</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText('Pantalla Login')).toBeInTheDocument();
  });

  it('GuestRoute redirige a /panel para administrador autenticado', () => {
    resetAuthStore({
      isAuthenticated: true,
      token: 'tok-admin',
      user: { id: 1, nombre: 'Admin', rol: 'administrador', correo: 'admin@transinter.com' },
    });

    render(
      <MemoryRouter initialEntries={['/login']}>
        <Routes>
          <Route element={<GuestRoute />}>
            <Route path="/login" element={<div>Formulario Login</div>} />
          </Route>
          <Route path="/panel" element={<div>Panel Operativo</div>} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText('Panel Operativo')).toBeInTheDocument();
  });

  it('RoleRoute bloquea a operador en rutas solo-administrador y permite administrador', () => {
    resetAuthStore({
      isAuthenticated: true,
      token: 'tok-op',
      user: { id: 2, nombre: 'Operador', rol: 'operador', correo: 'op@transinter.com' },
    });

    const { unmount } = render(
      <MemoryRouter initialEntries={['/panel/admin']}>
        <Routes>
          <Route element={<RoleRoute allowedRoles={['administrador']} />}>
            <Route path="/panel/admin" element={<div>Centro Admin</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText(/No tienes permisos para ver esta sección/i)).toBeInTheDocument();
    expect(screen.queryByText('Centro Admin')).not.toBeInTheDocument();
    unmount();

    resetAuthStore({
      isAuthenticated: true,
      token: 'tok-admin',
      user: { id: 1, nombre: 'Admin', rol: 'administrador', correo: 'admin@transinter.com' },
    });

    render(
      <MemoryRouter initialEntries={['/panel/admin']}>
        <Routes>
          <Route element={<RoleRoute allowedRoles={['administrador']} />}>
            <Route path="/panel/admin" element={<div>Centro Admin</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText('Centro Admin')).toBeInTheDocument();
  });
});
