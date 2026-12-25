import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { FiCheckCircle, FiXCircle } from 'react-icons/fi';
import { bookingApi } from '../api/bookingApi';
import PublicFooter from '../components/common/PublicFooter';
import PublicNav from '../components/common/PublicNav';
import { useAuth } from '../context/AuthContext';

export default function TicketVerificationPage() {
  const { token } = useParams();
  const { user } = useAuth();
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [checkingIn, setCheckingIn] = useState(false);

  const verify = useCallback(() => {
    setLoading(true);
    setError('');
    bookingApi.verifyTicket(token)
      .then(response => setResult(response.data))
      .catch(verificationError => setError(verificationError?.message || 'Ticket verification is unavailable.'))
      .finally(() => setLoading(false));
  }, [token]);

  useEffect(() => {
    verify();
  }, [verify]);

  const checkIn = async () => {
    setCheckingIn(true);
    setError('');
    try {
      await bookingApi.checkInTicket(token);
      verify();
    } catch (checkInError) {
      setError(checkInError?.message || 'Ticket check-in failed.');
    } finally {
      setCheckingIn(false);
    }
  };

  const isOrganizer = user?.role === 'organizer';
  const valid = Boolean(result?.valid);

  return (
    <div className="landing-page">
      <PublicNav />
      <main className="ticket-verify-page">
        <section className={`ticket-verify-card ${valid ? 'is-valid' : 'is-invalid'}`}>
          {loading
            ? <p role="status">Verifying ticket…</p>
            : error
              ? <p role="alert">{error}</p>
              : result?.ticket
                ? <>
                  {valid ? <FiCheckCircle aria-hidden="true" /> : <FiXCircle aria-hidden="true" />}
                  <span className="eyebrow">EventSphere ticket verification</span>
                  <h1>{valid ? 'Ticket is valid' : 'Ticket is not valid for entry'}</h1>
                  <dl>
                    <div><dt>Event</dt><dd>{result.ticket.eventTitle}</dd></div>
                    <div><dt>Ticket ID</dt><dd>{result.ticket.ticketId}</dd></div>
                    <div><dt>Status</dt><dd>{result.ticket.status}</dd></div>
                  </dl>
                  {isOrganizer && valid && (
                    <button className="btn btn-dark" type="button" disabled={checkingIn} onClick={checkIn}>
                      {checkingIn ? 'Checking in…' : 'Check in ticket'}
                    </button>
                  )}
                  {result.ticket.status?.startsWith('Demo') && <p className="ticket-demo-warning">Demo verification only. This pass is not valid for real-world entry.</p>}
                </>
                : <>
                  <FiXCircle aria-hidden="true" />
                  <span className="eyebrow">EventSphere ticket verification</span>
                  <h1>Ticket not found</h1>
                  <p>This verification link is unknown or no longer available.</p>
                </>}
          <Link to="/events">Explore events</Link>
        </section>
      </main>
      <PublicFooter />
    </div>
  );
}
