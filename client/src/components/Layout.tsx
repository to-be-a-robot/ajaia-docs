import { Link, Outlet } from 'react-router';
import { useAuth } from '../auth/AuthContext';

export function Layout() {
  const { state, logout } = useAuth();

  return (
    <div className="app">
      <header className="app-header">
        <Link to="/" className="brand">
          Ajaia Docs
        </Link>
        {state.user && (
          <div className="header-user">
            <span className="muted">{state.user.name}</span>
            <button type="button" className="btn btn-ghost" onClick={() => void logout()}>
              Log out
            </button>
          </div>
        )}
      </header>
      <main className="page">
        <Outlet />
      </main>
    </div>
  );
}
