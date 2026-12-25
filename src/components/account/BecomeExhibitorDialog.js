import { useEffect, useRef, useState } from 'react';
import { FiShield } from 'react-icons/fi';
import { useAuth } from '../../context/AuthContext';

export default function BecomeExhibitorDialog({ onClose, onStatusChange }) {
  const { user, applyExhibitor, getExhibitorStatus } = useAuth();
  const [company, setCompany] = useState('');
  const [consent, setConsent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [applicationStatus, setApplicationStatus] = useState(null);
  const [statusLoading, setStatusLoading] = useState(true);
  const [statusError, setStatusError] = useState('');
  const [statusAttempt, setStatusAttempt] = useState(0);
  const inFlight = useRef(false);

  useEffect(() => {
    let active = true;
    setStatusLoading(true);
    setStatusError('');
    getExhibitorStatus()
      .then(status => {
        if (active) {
          setApplicationStatus(status);
          onStatusChange?.(status);
        }
      })
      .catch(requestError => {
        if (active) setStatusError(requestError?.message || 'Unable to check your exhibitor application status.');
      })
      .finally(() => {
        if (active) setStatusLoading(false);
      });
    return () => { active = false; };
  }, [getExhibitorStatus, onStatusChange, statusAttempt]);

  const retryStatusCheck = () => {
    setStatusError('');
    setStatusLoading(true);
    setStatusAttempt(attempt => attempt + 1);
  };

  const submitApplication = async event => {
    event.preventDefault();
    if (inFlight.current) return;
    if (user?.role !== 'attendee') {
      setError('Only signed-in attendee accounts can apply as exhibitors.');
      return;
    }

    const companyName = company.trim();
    if (companyName.length < 2 || companyName.length > 100) {
      setError('Company name must be between 2 and 100 characters.');
      return;
    }
    if (!consent) {
      setError('Confirm that you are authorized to represent this company.');
      return;
    }

    inFlight.current = true;
    setLoading(true);
    setError('');
    try {
      const application = await applyExhibitor({ company: companyName });
      setApplicationStatus('pending');
      onStatusChange?.('pending');
      setSuccessMessage(application.applicationStatus === 'pending'
        ? 'Your exhibitor application was submitted and is pending organizer approval.'
        : application.message || 'Your exhibitor application was submitted for review.');
    } catch (requestError) {
      setError(requestError?.message || 'We could not submit your application. Please try again.');
    } finally {
      inFlight.current = false;
      setLoading(false);
    }
  };

  return (
    <div
      className="dialog-backdrop"
      onMouseDown={event => {
        if (event.target === event.currentTarget && !loading) onClose();
      }}
    >
      <section
        className="form-dialog compact become-exhibitor-form"
        role="dialog"
        aria-modal="true"
        aria-labelledby="exhibitor-application-title"
      >
        <div className="dialog-title">
          <div>
            <span className="upgrade-eyebrow">ATTENDEE ACCOUNT</span>
            <h3 id="exhibitor-application-title">
              {successMessage ? 'Application submitted' : 'Become an exhibitor'}
            </h3>
          </div>
          <button type="button" aria-label="Close dialog" disabled={loading} onClick={onClose}>×</button>
        </div>
        <p className="upgrade-copy">Set up your company profile to apply for booth space and present your products at upcoming events.</p>
        <div className="upgrade-account-card">
          <span className="upgrade-account-icon"><FiShield /></span>
          <div><small>Signed in as</small><b>{user?.name}</b><span>{user?.email}</span></div>
        </div>

        {successMessage ? (
          <>
            <p role="status">{successMessage}</p>
            <div className="dialog-actions">
            <button type="button" className="btn btn-dark" onClick={onClose}>Done</button>
            </div>
          </>
        ) : (
          <>
            {statusLoading && <p role="status">Checking your exhibitor application status…</p>}
            {statusError && (
              <>
                <p className="form-error" role="alert">{statusError}</p>
                <div className="dialog-actions">
                  <button type="button" className="btn btn-outline-dark" onClick={retryStatusCheck}>Retry status check</button>
                </div>
              </>
            )}
            {!statusLoading && !statusError && applicationStatus === 'pending' && (
              <p className="exhibitor-approval-notice" role="status">Your exhibitor application is pending organizer approval.</p>
            )}
            {!statusLoading && !statusError && applicationStatus === 'none' && (
              <p className="exhibitor-approval-notice" role="status">No exhibitor application has been submitted yet.</p>
            )}
            {!statusLoading && !statusError && applicationStatus === 'approved' && (
              <p className="exhibitor-approval-notice" role="status">Your exhibitor application has been approved.</p>
            )}
            {!statusLoading && !statusError && applicationStatus === 'rejected' && (
              <p className="exhibitor-approval-notice" role="status">Your previous application was rejected. You can submit a new application.</p>
            )}
            {!statusLoading && !statusError && !['pending', 'approved'].includes(applicationStatus) && (
              <form onSubmit={submitApplication}>
                <label className="upgrade-company-label" htmlFor="exhibitor-company">
                  Company name
                  <input
                    id="exhibitor-company"
                    autoFocus
                    required
                    minLength={2}
                    maxLength={100}
                    value={company}
                    onChange={event => setCompany(event.target.value)}
                    placeholder="Enter your company name"
                  />
                </label>
                <label className="upgrade-consent">
                  <input
                    type="checkbox"
                    required
                    checked={consent}
                    onChange={event => setConsent(event.target.checked)}
                  />
                  <span>I confirm that I’m authorized to represent this company.</span>
                </label>
                {error && <p className="form-error" role="alert">{error}</p>}
                <div className="dialog-actions">
                  <button type="button" className="btn btn-light" disabled={loading} onClick={onClose}>Cancel</button>
                  <button className="btn sign-in-button" disabled={loading || !company.trim() || !consent}>
                    {loading ? 'Submitting…' : 'Submit application'}
                  </button>
                </div>
              </form>
            )}
          </>
        )}
      </section>
    </div>
  );
}
