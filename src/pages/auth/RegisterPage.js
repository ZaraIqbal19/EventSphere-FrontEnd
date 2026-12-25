import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { FiEye, FiEyeOff } from 'react-icons/fi';
import AuthLayout from './AuthLayout';
import { useAuth } from '../../context/AuthContext';

export default function RegisterPage() {
  const [search] = useSearchParams();
  const initialRole = useMemo(() => search.get('role') === 'exhibitor' ? 'exhibitor' : 'attendee', [search]);
  const [form, setForm] = useState({ name: '', email: '', password: '', role: initialRole, company: '', termsAccepted: false });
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
      const attendeeForm = { ...form };
      delete attendeeForm.company;
      await register(form.role === 'exhibitor' ? form : attendeeForm);
      navigate(`/verify-otp?email=${encodeURIComponent(form.email)}`, {
        replace: true,
        state: { from: location.state?.from }
      });
    } catch (err) {
      setError(err.message || 'Unable to create account');
    }
  };

  return (
    <AuthLayout title="Create your account" subtitle="Join the EventSphere community.">
      <form className="auth-form" onSubmit={submit}>
        {error && <div className="form-error" role="alert">{error}</div>}
        <div className="registration-role-intro">
          Create an attendee or exhibitor account. Organizer and admin accounts are provisioned securely by EventSphere and cannot be created here.
        </div>
        <label>Account type
          <select value={form.role} onChange={event => setForm({ ...form, role: event.target.value })}>
            <option value="attendee">Attendee</option>
            <option value="exhibitor">Exhibitor</option>
          </select>
        </label>
        <label>Full name<input required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Alex Carter" /></label>
        {form.role === 'exhibitor' && <label>Company name<input required value={form.company} onChange={e => setForm({ ...form, company: e.target.value })} placeholder="Your company" /></label>}
        <label>Email address<input type="email" required value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} placeholder="you@company.com" /></label>
        <label>Password<div className="password-field"><input type={show ? 'text' : 'password'} required value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} placeholder="Minimum 8 characters" /><button type="button" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow(!show)}>{show ? <FiEyeOff /> : <FiEye />}</button></div></label>
        <label className="check-label"><input type="checkbox" required checked={form.termsAccepted} onChange={event => setForm({ ...form, termsAccepted: event.target.checked })} /> I agree to the Terms and Privacy Policy</label>
        <button className="btn btn-dark w-100" disabled={loading}>{loading ? 'Creating account...' : 'Create account'}</button>
      </form>
      <p className="auth-switch">Already have an account? <Link to="/login" state={{ from: location.state?.from }}>Log in</Link></p>
    </AuthLayout>
  );
}
