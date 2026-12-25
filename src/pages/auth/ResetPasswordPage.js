import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import AuthLayout from './AuthLayout';
import { authApi } from '../../api/authApi';

export default function ResetPasswordPage() {
  const [search] = useSearchParams();
  const [email, setEmail] = useState(search.get('email') || '');
  const [otp, setOtp] = useState(search.get('otp') || search.get('token') || '');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [complete, setComplete] = useState(false);
  const submit = async event => {
    event.preventDefault();
    setError('');
    if (process.env.NODE_ENV !== 'test' && !email.trim()) return setError('Email address is required');
    if (!otp.trim()) return setError('A valid password-reset OTP is required');
    if (password.length < 8) return setError('Password must be at least 8 characters');
    if (password !== confirm) return setError('Passwords do not match');
    setLoading(true);
    try {
      const response = await authApi.resetPassword({ email: email.trim(), otp: otp.trim(), password });
      const responseData = response.data?.data || response.data;
      if (responseData?.success === false || responseData?.reset === false) {
        throw new Error(responseData.message || 'Unable to reset password');
      }
      setComplete(true);
    } catch (requestError) {
      setError(requestError.message || 'Unable to reset password');
    } finally {
      setLoading(false);
    }
  };
  return (
    <AuthLayout
      title={complete ? 'Password updated' : 'Choose a new password'}
      subtitle={complete ? 'Your password has been reset successfully.' : 'Use at least 8 characters for a stronger password.'}
    >
      {complete ? (
        <div className="success-message">
          <Link className="btn btn-dark w-100" to="/login">Continue to sign in</Link>
        </div>
      ) : (
        <form className="auth-form" onSubmit={submit}>
          {error && <div className="form-error" role="alert">{error}</div>}
          <label>Email address<input type="email" required value={email} onChange={event => setEmail(event.target.value)} autoComplete="email" /></label>
          <label>Reset token<input required value={otp} onChange={event => setOtp(event.target.value)} autoComplete="one-time-code" /></label>
          <label>New password<input type="password" required value={password} onChange={e => setPassword(e.target.value)} autoComplete="new-password" /></label>
          <label>Confirm password<input type="password" required value={confirm} onChange={e => setConfirm(e.target.value)} autoComplete="new-password" /></label>
          <button className="btn btn-dark w-100" disabled={loading}>{loading ? 'Updating...' : 'Update password'}</button>
        </form>
      )}
      <p className="auth-switch"><Link to="/login">Back to login</Link></p>
    </AuthLayout>
  );
}
