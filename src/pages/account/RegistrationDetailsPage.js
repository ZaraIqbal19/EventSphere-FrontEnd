import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { FiArrowLeft, FiCalendar, FiMapPin, FiUser } from 'react-icons/fi';
import { bookingApi } from '../../api/bookingApi';
import { expoApi } from '../../api/expoApi';
import AccountNavigation from '../../components/account/AccountNavigation';
import PublicFooter from '../../components/common/PublicFooter';
import PublicNav from '../../components/common/PublicNav';
import TicketPassTools from '../../components/tickets/TicketPassTools';
import { useAuth } from '../../context/AuthContext';
import { getDemoRegistrationFixture } from '../../mock-data/registrationFixtures';
import { formatMoney } from '../../utils/eventTickets';
import { createRegistrationViewData, formatRegistrationDate } from '../../utils/registrationViewData';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import { walletLedger } from '../../api/walletLedger';
import { WalletBill } from '../../components/wallet/WalletPage';

export default function RegistrationDetailsPage() {
  const { registrationId } = useParams();
  const { user } = useAuth();
  const [registration, setRegistration] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState('');
  const [walletError, setWalletError] = useState('');
  const [walletTransaction, setWalletTransaction] = useState(null);
  const [walletPayment, setWalletPayment] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setWalletPayment(null);
    setWalletTransaction(null);
    setWalletError('');

    const preview = getDemoRegistrationFixture(user?.id, registrationId);
    const bookingRequest = preview ? Promise.resolve({ data: preview }) : bookingApi.get(registrationId);
    Promise.all([bookingRequest, expoApi.list()])
      .then(([bookingResponse, eventResponse]) => {
        if (!bookingResponse.data || !Array.isArray(eventResponse.data)) {
          throw new Error('Registration details could not be loaded.');
        }
        const booking = bookingResponse.data;
        const event = eventResponse.data.find(item => item.id === booking.eventId);
        if (active) {
          setRegistration(createRegistrationViewData(booking, event));
          try {
            let refund = walletLedger.getTransactionByReference(`ticket-refund:${booking.id}`, 'ticket-refund');
            if (booking.status === 'Cancelled' && refund?.status === 'Pending') {
              refund = walletLedger.commitTransfer(refund.id);
            }
            const payment = walletLedger.getTransactionByReference(`ticket:${booking.id}`, 'ticket-purchase');
            setWalletPayment(payment);
            setWalletTransaction(refund || payment);
            setWalletError('');
          } catch (walletLoadError) {
            setWalletPayment(null);
            setWalletError(walletLoadError?.message || 'The wallet transaction could not be loaded.');
          }
        }
      })
      .catch(loadError => {
        if (active) setError(loadError?.message || 'Registration details could not be loaded.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [registrationId, user?.id]);

  const hasIssuedTickets = registration?.status === 'Confirmed'
    && registration.paymentStatus !== 'Pending'
    && registration.tickets?.length > 0;
  const canCancelRegistration = registration && !registration.isMockPreview && (
    registration.status === 'Pending Payment'
    || (
      registration.status === 'Confirmed'
      && registration.isDemoPayment
      && walletPayment?.status === 'Completed'
    )
  );
  const cancelRegistration = async () => {
    if (!registration || registration.isMockPreview) return;
    setCancelling(true);
    setCancelError('');
    let refund = null;
    let serverCancelled = false;
    try {
      const payment = walletLedger.getTransactionByReference(`ticket:${registration.id}`, 'ticket-purchase');
      setWalletPayment(payment);
      if (payment?.status === 'Completed') {
        const exhibitorShare = payment.credits.find(credit => credit.role === 'exhibitor');
        const attendeeDebit = payment.debits.find(debit => debit.id === user?.id);
        if (!exhibitorShare || !attendeeDebit) {
          throw new Error('The exhibitor refund details for this ticket could not be verified.');
        }
        refund = walletLedger.reserveRefund({
          reference: `ticket-refund:${registration.id}`,
          originalReference: `ticket:${registration.id}`,
          type: 'ticket-refund',
          source: exhibitorShare,
          destination: attendeeDebit,
          amount: exhibitorShare.amountCents / 100,
          description: `Refund for ${registration.eventTitle} ticket`,
          metadata: {
            eventId: registration.eventId,
            eventName: registration.eventTitle,
            ticketType: registration.ticketType,
            quantity: registration.quantity,
            exhibitorId: exhibitorShare.id,
            organizerShareRetained: true
          }
        });
        setWalletTransaction(refund);
      }
      await bookingApi.cancel(registration.id);
      serverCancelled = true;
      const completedRefund = refund ? walletLedger.commitTransfer(refund.id) : null;
      setWalletTransaction(completedRefund || refund || walletTransaction);
      setRegistration(current => current ? {
        ...current,
        status: 'Cancelled',
        registrationStatus: 'Cancelled',
        paymentStatus: completedRefund ? 'Cancelled · 90% exhibitor share refunded' : 'Cancelled'
      } : current);
      setCancelOpen(false);
    } catch (cancelError) {
      if (refund?.status === 'Pending' && !serverCancelled) {
        try {
          refund = walletLedger.releaseTransfer(refund.id, 'Failed');
          setWalletTransaction(refund);
        } catch (releaseError) {
          setCancelError(`${cancelError?.message || 'Your registration could not be cancelled.'} The wallet refund reservation could not be released: ${releaseError?.message || 'wallet error'}.`);
          setCancelling(false);
          return;
        }
      }
      if (serverCancelled) {
        setWalletTransaction(refund);
        setCancelError(`Your registration was cancelled, but the wallet refund is still pending: ${cancelError?.message || 'please contact support.'}`);
      } else {
        setCancelError(cancelError?.message || 'Your registration could not be cancelled.');
      }
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="landing-page">
      <PublicNav />
      <main className="account-page registration-details-page">
        <header className="account-heading">
          <span className="eyebrow">Your EventSphere account</span>
          <h1>Registration Details</h1>
          <p>Review your event, attendee, and payment information.</p>
        </header>
        <AccountNavigation active="registrations" />

        {loading && <p className="account-state" role="status">Loading registration details…</p>}
        {!loading && error && (
          <div className="account-empty" role="alert">
            <h2>Registration unavailable</h2>
            <p>{error}</p>
            <Link className="btn btn-dark" to="/account/registrations">Back to My Registrations</Link>
          </div>
        )}
        {!loading && !error && registration && (
          <>
            <Link className="registration-back-link" to="/account/registrations"><FiArrowLeft /> Back to My Registrations</Link>
            {registration.isMockPreview && (
              <p className="registration-demo-note">Sample preview data only. No booking or payment was created, and no ticket has been issued.</p>
            )}
            <section className={`registration-detail-hero ${registration.eventImage ? 'registration-detail-hero--with-image' : ''}`}>
              {registration.eventImage && <img src={registration.eventImage} alt={registration.eventTitle} />}
              <div>
                <span className={`registration-status registration-status--${registration.registrationStatus.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}>
                  {registration.registrationStatus}
                </span>
                <h2>{registration.eventTitle}</h2>
                <p>{registration.eventDescription}</p>
                <div className="registration-detail-actions">
                  <a className="btn btn-dark" href="#digital-ticket">View Ticket</a>
                  {canCancelRegistration && (
                    <button type="button" className="btn btn-outline-dark" onClick={() => setCancelOpen(true)}>Cancel registration</button>
                  )}
                  <span className="registration-reference">{registration.bookingReference || 'Booking reference not issued'}</span>
                </div>
              </div>
            </section>

            <div className="registration-detail-grid">
              <section className="registration-detail-panel">
                <h2><FiCalendar /> Event Information</h2>
                <dl>
                  <div><dt>Event</dt><dd>{registration.eventTitle}</dd></div>
                  <div><dt>Date and time</dt><dd>{formatRegistrationDate(registration.eventDate)} · {registration.eventTime || 'Time to be announced'}</dd></div>
                  <div><dt>Venue and location</dt><dd>{registration.eventLocation || 'Location to be announced'}</dd></div>
                  <div><dt>Organizer</dt><dd>{registration.organizerName}</dd></div>
                </dl>
              </section>

              <section className="registration-detail-panel">
                <h2><FiUser /> Attendee Information</h2>
                <dl>
                  <div><dt>Full name</dt><dd>{registration.fullName || user?.name || 'Not recorded'}</dd></div>
                  <div><dt>Email</dt><dd>{registration.email || user?.email || 'Not recorded'}</dd></div>
                  <div><dt>Phone</dt><dd>{registration.phone || 'Not recorded'}</dd></div>
                </dl>
              </section>

              <section className="registration-detail-panel registration-detail-panel--wide">
                <h2>Registration Information</h2>
                <dl className="registration-facts">
                  <div><dt>Registration ID</dt><dd>{registration.id}</dd></div>
                  <div><dt>Booking reference</dt><dd>{registration.bookingReference || 'Not issued'}</dd></div>
                  <div><dt>Registration date</dt><dd>{formatRegistrationDate(registration.bookedAt)}</dd></div>
                  <div><dt>Ticket type</dt><dd>{registration.ticketType || 'Not specified'}</dd></div>
                  <div><dt>Ticket quantity</dt><dd>{registration.quantity || 1}</dd></div>
                  <div><dt>Total amount</dt><dd>{formatMoney(registration.totalAmount, 'PKR')}</dd></div>
                  <div><dt>Payment method</dt><dd>{registration.paymentMethod || 'Not recorded'}</dd></div>
                  <div><dt>Payment status</dt><dd>{registration.paymentStatus || 'Not recorded'}</dd></div>
                  <div><dt>Registration status</dt><dd>{registration.registrationStatus}</dd></div>
                </dl>
              </section>

              <section className="registration-detail-panel registration-detail-panel--wide" id="digital-ticket">
                <h2><FiMapPin /> Digital Ticket &amp; QR Code</h2>
                {hasIssuedTickets ? (
                  <>
                    <p className="registration-ticket-intro">Your verified ticket and secure QR code are available below.</p>
                    <div className="ticket-pass-list registration-ticket-list">
                      {registration.tickets.map(ticket => (
                        <article className="ticket-pass-card" key={ticket.ticketId}>
                          <div>
                            <span className="eyebrow">Digital entry pass</span>
                            <strong>{ticket.ticketId}</strong>
                          </div>
                          <TicketPassTools booking={registration} ticket={ticket} imageUrl={registration.eventImage} />
                          {ticket.checkedInAt && <span className="account-booking-status">Checked in</span>}
                        </article>
                      ))}
                    </div>
                    {registration.isDemoPayment && (
                      <p className="ticket-demo-warning">Demo pass — no real payment and not valid for real-world entry.</p>
                    )}
                  </>
                ) : (
                  <p className="registration-ticket-pending">
                    No ticket has been issued. A digital pass becomes available only after payment is verified.
                  </p>
                )}
              </section>
            </div>
            {cancelError && <p className="registration-ticket-pending" role="alert">{cancelError}</p>}
            {walletError && <p className="registration-ticket-pending" role="alert">{walletError}</p>}
            {walletTransaction && <WalletBill transaction={walletTransaction} accountId={user?.id} />}
          </>
        )}
      </main>
      <PublicFooter />
      <ConfirmDialog
        open={cancelOpen}
        title="Cancel registration"
        message={`Cancel your registration for "${registration?.eventTitle || 'this event'}"?${registration?.status === 'Confirmed' ? ' The exhibitor’s 90% share will be refunded from their wallet; the organizer’s 10% share is retained. The refund can fail if the exhibitor has already spent those funds.' : ''} This action cannot be undone.`}
        cancelLabel="Keep registration"
        confirmLabel={cancelling ? 'Cancelling...' : 'Cancel registration'}
        confirmDisabled={cancelling}
        onCancel={() => !cancelling && setCancelOpen(false)}
        onConfirm={cancelRegistration}
      />
    </div>
  );
}
