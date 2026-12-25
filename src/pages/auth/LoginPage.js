import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { FiEye, FiEyeOff } from 'react-icons/fi';
import AuthLayout from './AuthLayout';
import { useAuth } from '../../context/AuthContext';
import { getPostAuthDestination } from '../../utils/returnLocation';

export default function LoginPage() {
  const [form, setForm] = useState({ email: 'organizer@eventsphere.com', password: 'Organizer@123' });
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const { login, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const submit = async event => {
    event.preventDefault();
    setError('');
    try {
      const user = await login(form);
      navigate(getPostAuthDestination(user, location.state?.from), { replace: true });
    } catch (err) {
      setError(err.message || 'Unable to log in');
    }
  };

  return (
    <AuthLayout title="Sign in" subtitle="Access your EventSphere workspace.">
      <form className="auth-form" onSubmit={submit}>
        {error && <div className="form-error" role="alert">{error}</div>}
        <label htmlFor="login-email">Email address<input id="login-email" type="email" autoComplete="username" required value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} placeholder="name@example.com" /></label>
        <label htmlFor="login-password">Password<div className="password-field"><input id="login-password" type={show ? 'text' : 'password'} autoComplete="current-password" required value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} placeholder="Enter your password" /><button type="button" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow(!show)}>{show ? <FiEyeOff /> : <FiEye />}</button></div></label>
        <div className="auth-options"><span className="default-role-note">Default demo role: Organizer</span><Link to="/forgot-password">Forgot password?</Link></div>
        <button className="btn sign-in-button w-100" type="submit" disabled={loading}>{loading ? 'Signing you in…' : 'Sign in'}</button>
      </form>
      <details className="demo-roles"><summary>Need attendee or exhibitor demo access?</summary><span>Attendee: attendee@eventsphere.com / Attendee@123</span><span>Exhibitor: exhibitor@eventsphere.com / Exhibitor@123</span></details>
      <p className="auth-switch">New to EventSphere? <Link to="/register" state={{ from: location.state?.from }}>Create an account</Link></p>
    </AuthLayout>
  );
}
