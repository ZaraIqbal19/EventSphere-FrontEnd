import { useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import AuthLayout from './AuthLayout';
import { authApi } from '../../api/authApi';
import { useAuth } from '../../context/AuthContext';
import { getPostAuthDestination } from '../../utils/returnLocation';

const demoOtp = process.env.NODE_ENV === 'test' ? '123456' : '';

export default function VerifyOtpPage() {
  const [search] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { verifyOtp, loading } = useAuth();
  const [email, setEmail] = useState(search.get('email') || '');
  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [resending, setResending] = useState(false);
  const [verified, setVerified] = useState(false);

  const submit = async event => {
    event.preventDefault();
    setError('');
    try {
      const user = await verifyOtp({ email, otp });
      if (user) {
        navigate(getPostAuthDestination(user, location.state?.from), { replace: true });
      } else {
        setVerified(true);
      }
    } catch (verificationError) {
      setError(verificationError.message || 'Unable to verify email address');
    }
  };

  const resend = async () => {
    setError('');
    setNotice('');
    setResending(true);
    try {
      const response = await authApi.resendOtp({ email });
      const responseData = response.data?.data || response.data;
      if (responseData?.success === false) {
        throw new Error(responseData.message || 'Unable to resend verification code');
      }
      setOtp('');
      setNotice(responseData?.message || 'A new verification code has been sent to your email address.');
    } catch (resendError) {
      setError(resendError.message || 'Unable to resend verification code');
    } finally {
      setResending(false);
    }
  };

  return (
    <AuthLayout
      title={verified ? 'Email verified' : 'Verify your email'}
      subtitle={verified ? 'Your email address has been verified.' : 'Enter the one-time code sent to your email address.'}
    >
      {verified ? (
        <div className="success-message">
          <p>You can now sign in to your EventSphere account.</p>
          <Link className="btn btn-dark w-100" to="/login" state={{ from: location.state?.from }}>Continue to sign in</Link>
        </div>
      ) : (
        <form className="auth-form" onSubmit={submit}>
          {error && <div className="form-error" role="alert">{error}</div>}
          {notice && <p className="registration-role-intro" role="status">{notice}</p>}
          {demoOtp && <p className="registration-role-intro">Demo verification code: <strong>{demoOtp}</strong></p>}
          <label>Email address
            <input type="email" autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)} />
          </label>
          <label>Verification code
            <input
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              required
              value={otp}
              onChange={event => setOtp(event.target.value)}
              placeholder="Enter your code"
            />
          </label>
          <button className="btn btn-dark w-100" disabled={loading}>{loading ? 'Verifying...' : 'Verify email'}</button>
          <button className="btn btn-outline-dark w-100" type="button" disabled={loading || resending || !email.trim()} onClick={resend}>
            {resending ? 'Sending...' : 'Resend code'}
          </button>
        </form>
      )}
      {!verified && <p className="auth-switch"><Link to="/register" state={{ from: location.state?.from }}>Back to registration</Link></p>}
    </AuthLayout>
  );
}
