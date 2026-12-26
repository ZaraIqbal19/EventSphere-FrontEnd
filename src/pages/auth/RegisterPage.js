import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { FiEye, FiEyeOff } from 'react-icons/fi';
import AuthLayout from './AuthLayout';
import { useAuth } from '../../context/AuthContext';

export default function RegisterPage() {
  const [form, setForm] = useState({ name: '', email: '', password: '', termsAccepted: false });
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const { register, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const submit = async event => {
    event.preventDefault();
    setError('');
    if (form.name.trim().split(/\s+/).length < 2) return setError('Full name must contain at least two words');
    if (form.password.length < 8) return setError('Password must be at least 8 characters');
    if (!form.termsAccepted) return setError('Accept the Terms and Privacy Policy to continue');
    try {
      await register({ ...form, role: 'attendee' });
      navigate(`/verify-otp?email=${encodeURIComponent(form.email)}`, {
        replace: true,
        state: { from: location.state?.from }
      });
    } catch (err) {
      setError(err.message || 'Unable to create account');
    }
  };

  return (
    <AuthLayout title="Create your account" subtitle="A better way to discover and experience events.">
      <div className="register-form-panel">
        <div className="registration-role-intro">
          Discover experiences worth sharing, keep your bookings organized, and stay ready for what's next.
        </div>
        <form className="auth-form registration-form" onSubmit={submit}>
          {error && <div className="form-error" role="alert">{error}</div>}
          <label>Full name<input required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="e.g. Alex Carter" /></label>
          <label>Email address<input type="email" required value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} placeholder="name@example.com" /></label>
          <label>Password<div className="password-field"><input type={show ? 'text' : 'password'} required value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} placeholder="At least 8 characters" /><button type="button" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow(!show)}>{show ? <FiEyeOff /> : <FiEye />}</button></div></label>
          <label className="check-label"><input type="checkbox" required checked={form.termsAccepted} onChange={event => setForm({ ...form, termsAccepted: event.target.checked })} /> I agree to the Terms and Privacy Policy</label>
          <button className="btn btn-dark w-100 registration-submit" disabled={loading}>{loading ? 'Creating account...' : 'Create account'}</button>
        </form>
        <p className="auth-switch">Already have an account? <Link to="/login" state={{ from: location.state?.from }}>Log in</Link></p>
      </div>
    </AuthLayout>
  );
}
