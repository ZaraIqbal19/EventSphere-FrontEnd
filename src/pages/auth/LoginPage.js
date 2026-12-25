import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { FiEye, FiEyeOff } from 'react-icons/fi';
import AuthLayout from './AuthLayout';
import { useAuth } from '../../context/AuthContext';
import { getPostAuthDestination } from '../../utils/returnLocation';
import { authApi } from '../../api/authApi';

export default function LoginPage() {
  const [form, setForm] = useState({ email: 'organizer@eventsphere.com', password: 'Organizer@123' });
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [reactivationOpen, setReactivationOpen] = useState(false);
  const [reactivationEmail, setReactivationEmail] = useState('');
  const [reactivationLoading, setReactivationLoading] = useState(false);
  const [reactivationFeedback, setReactivationFeedback] = useState(null);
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

  const toggleReactivation = () => {
    if (!reactivationOpen) {
      setReactivationEmail(form.email);
      setReactivationFeedback(null);
    }
    setReactivationOpen(!reactivationOpen);
  };

  const submitReactivation = async event => {
    event.preventDefault();
    setReactivationLoading(true);
    setReactivationFeedback(null);
    try {
      const response = await authApi.reactivateAccount({ email: reactivationEmail });
      setReactivationFeedback({ type: 'success', message: response.data.message });
    } catch (reactivationError) {
      setReactivationFeedback({
        type: 'error',
        message: reactivationError.message || 'Your account could not be reactivated.'
      });
    } finally {
      setReactivationLoading(false);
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
      <button
        className="account-reactivation-toggle"
        type="button"
        aria-expanded={reactivationOpen}
        aria-controls="reactivation-form"
        onClick={toggleReactivation}
      >
        Deactivated your account? Reactivate it
      </button>
      {reactivationOpen && (
        <form id="reactivation-form" className="auth-form account-reactivation-form" onSubmit={submitReactivation}>
          <p className="account-reactivation-copy">Enter the email address associated with your account.</p>
          <label htmlFor="reactivation-email">
            Email address
            <input
              id="reactivation-email"
              type="email"
              autoComplete="email"
              required
              value={reactivationEmail}
              onChange={event => setReactivationEmail(event.target.value)}
              placeholder="name@example.com"
            />
          </label>
          {reactivationFeedback && (
            <p
              className={reactivationFeedback.type === 'error' ? 'form-error' : 'account-reactivation-success'}
              role={reactivationFeedback.type === 'error' ? 'alert' : 'status'}
            >
              {reactivationFeedback.message}
            </p>
          )}
          <button className="btn sign-in-button w-100" type="submit" disabled={reactivationLoading}>
            {reactivationLoading ? 'Reactivating…' : 'Reactivate account'}
          </button>
        </form>
      )}
      <details className="demo-roles"><summary>Need attendee or exhibitor demo access?</summary><span>Attendee: attendee@eventsphere.com / Attendee@123</span><span>Exhibitor: exhibitor@eventsphere.com / Exhibitor@123</span></details>
      <p className="auth-switch">New to EventSphere? <Link to="/register" state={{ from: location.state?.from }}>Create an account</Link></p>
    </AuthLayout>
  );
}
