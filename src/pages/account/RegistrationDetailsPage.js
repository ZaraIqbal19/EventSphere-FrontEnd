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

export default function RegistrationDetailsPage() {
  const { registrationId } = useParams();
  const { user } = useAuth();
  const [registration, setRegistration] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    const preview = getDemoRegistrationFixture(user?.id, registrationId);
    const bookingRequest = preview ? Promise.resolve({ data: preview }) : bookingApi.get(registrationId);
    Promise.all([bookingRequest, expoApi.list()])
      .then(([bookingResponse, eventResponse]) => {
        if (!bookingResponse.data || !Array.isArray(eventResponse.data)) {
          throw new Error('Registration details could not be loaded.');
        }
        const booking = bookingResponse.data;
        const event = eventResponse.data.find(item => item.id === booking.eventId);
        if (active) setRegistration(createRegistrationViewData(booking, event));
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
  const cancelRegistration = async () => {
    if (!registration || registration.isMockPreview) return;
    setCancelling(true);
    try {
      await bookingApi.cancel(registration.id);
      setRegistration(current => current ? {...current, status: 'Cancelled', registrationStatus: 'Cancelled'} : current);
      setCancelOpen(false);
    } catch (cancelError) {
      setError(cancelError?.message || 'Your registration could not be cancelled.');
      setCancelOpen(false);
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
                  {!registration.isMockPreview && !['Cancelled','Checked in'].includes(registration.registrationStatus) && (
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
                  <div><dt>Total amount</dt><dd>{formatMoney(registration.totalAmount, registration.currency || 'USD')}</dd></div>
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
          </>
        )}
      </main>
      <PublicFooter />
      <ConfirmDialog
        open={cancelOpen}
        title="Cancel registration"
        message={`Cancel your registration for "${registration?.eventTitle || 'this event'}"? This action cannot be undone.`}
        cancelLabel="Keep registration"
        confirmLabel={cancelling ? 'Cancelling...' : 'Cancel registration'}
        confirmDisabled={cancelling}
        onCancel={() => !cancelling && setCancelOpen(false)}
        onConfirm={cancelRegistration}
      />
    </div>
  );
}
