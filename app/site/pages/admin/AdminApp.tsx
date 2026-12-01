import { FormEvent, useEffect, useState } from 'react';
import { Link, Navigate, NavLink, Route, Routes, useNavigate } from 'react-router-dom';
import { apiGet, apiRequest } from '../../api';
import AdminDashboard from './AdminDashboard';
import AdminManagementPage from './AdminManagementPage';

interface AdminIdentity {
  name: string;
  username: string;
  role: string;
}

interface AdminResponse {
  success: boolean;
  admin: AdminIdentity;
}

function AdminLogin({ onLogin }: { onLogin: (admin: AdminIdentity) => void }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const result = await apiRequest<AdminResponse>('/api/admin/auth/login', 'POST', { username, password });
      onLogin(result.admin);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Sign-in failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="admin-login-page">
      <form className="admin-login-card" onSubmit={submit}>
        <Link className="brand" to="/">
          <img className="brand-logo" src="/assets/logo/logo.png" alt="Deepa Gold" />
          <small>Store Website</small>
        </Link>
        <h1>Administrator Sign In</h1>
        {error && <p className="error-message" role="alert">{error}</p>}
        <label>Email or username<input autoComplete="username" required value={username} onChange={(e) => setUsername(e.target.value)} /></label>
        <label>Password<input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></label>
        <button className="button primary" disabled={busy}>{busy ? 'Signing in…' : 'Sign in securely'}</button>
        <Link to="/">← Return to the website</Link>
      </form>
    </main>
  );
}

function AdminShell({
  admin,
  onLogout,
}: {
  admin: AdminIdentity;
  onLogout: () => void;
}) {
  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <Link className="brand" to="/admin/dashboard">
          <img className="brand-logo" src="/assets/logo/logo.png" alt="Deepa Gold" />
          <small>Admin Portal</small>
        </Link>
        <nav>
          <NavLink to="/admin/dashboard">Overview</NavLink>
          <NavLink to="/admin/products">Products</NavLink>
          <NavLink to="/admin/categories">Categories</NavLink>
          <NavLink to="/admin/services">Services</NavLink>
          <NavLink to="/admin/banners">Banners</NavLink>
          <NavLink to="/admin/rates">Bullion rates</NavLink>
          <NavLink to="/admin/inquiries">Inquiries</NavLink>
          <NavLink to="/admin/settings">Store settings</NavLink>
        </nav>
        <div className="admin-user">
          <span>{admin.name}</span>
          <small>{admin.role}</small>
          <button onClick={onLogout}>Sign out</button>
          <Link to="/">View website ↗</Link>
        </div>
      </aside>
      <main className="admin-content">
        <Routes>
          <Route path="dashboard" element={<AdminDashboard />} />
          {['products', 'categories', 'services', 'banners', 'rates', 'inquiries', 'settings'].map((section) => (
            <Route
              key={section}
              path={section}
              element={<AdminManagementPage section={section} />}
            />
          ))}
          <Route path="*" element={<Navigate to="/admin/dashboard" replace />} />
        </Routes>
      </main>
    </div>
  );
}

export default function AdminApp() {
  const [admin, setAdmin] = useState<AdminIdentity | null>(null);
  const [checking, setChecking] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    apiGet<AdminResponse>('/api/admin/auth/me')
      .then((result) => setAdmin(result.admin))
      .catch(() => setAdmin(null))
      .finally(() => setChecking(false));
  }, []);

  async function logout() {
    try {
      await apiRequest('/api/admin/auth/logout', 'POST');
      setAdmin(null);
      navigate('/admin/login');
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Could not sign out.');
    }
  }

  if (checking) return <p className="status-message">Checking admin session…</p>;
  if (!admin) {
    return (
      <Routes>
        <Route path="login" element={<AdminLogin onLogin={(identity) => {
          setAdmin(identity);
          navigate('/admin/dashboard');
        }} />} />
        <Route path="*" element={<Navigate to="/admin/login" replace />} />
      </Routes>
    );
  }
  return <AdminShell admin={admin} onLogout={logout} />;
}
