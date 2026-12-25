import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { FiArrowLeft, FiArrowRight, FiCalendar, FiCheckCircle, FiMapPin, FiShield } from 'react-icons/fi';
import { bookingApi } from '../api/bookingApi';
import { expoApi } from '../api/expoApi';
import TicketPassTools from '../components/tickets/TicketPassTools';
import PublicFooter from '../components/common/PublicFooter';
import PublicNav from '../components/common/PublicNav';
import { useAuth } from '../context/AuthContext';
import { formatMoney, getTicketTypes } from '../utils/eventTickets';
import { getEventImageUrl } from '../utils/eventAssets';

function formatEventDate(event) {
  if (!event?.date) return 'Date to be announced';
  const date = new Date(`${event.date}T12:00:00`);
  return Number.isNaN(date.getTime())
    ? event.date
    : new Intl.DateTimeFormat('en', { dateStyle: 'long' }).format(date);
}

export default function EventBookingPage() {
  const { eventId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [event, setEvent] = useState(null);
  const [availability, setAvailability] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [step, setStep] = useState('details');
  const [booking, setBooking] = useState(null);
  const [form, setForm] = useState({
    fullName: user?.name || '',
    email: user?.email || '',
    phone: '',
    ticketTypeId: '',
    quantity: '1'
  });
  const [working, setWorking] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('jazzcash');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    Promise.all([expoApi.get(eventId), bookingApi.getAvailability(eventId)])
      .then(([eventResponse, availabilityResponse]) => {
        if (!active) return;
        const nextEvent = eventResponse.data;
        if (nextEvent.status?.toLowerCase() !== 'published') throw new Error('This event is not accepting ticket applications.');
        if (new Date(`${nextEvent.date}T23:59:59`) < new Date()) throw new Error('Ticket sales for this event have ended.');
        setEvent(nextEvent);
        setAvailability(availabilityResponse.data);
        const firstAvailable = getTicketTypes(nextEvent).find(ticket => (
          availabilityResponse.data.find(item => item.ticketTypeId === ticket.id)?.available > 0
        ));
        setForm(current => ({
          ...current,
          fullName: user?.name || current.fullName,
          email: user?.email || current.email,
          ticketTypeId: firstAvailable?.id || ''
        }));
      })
      .catch(loadError => {
        if (active) setError(loadError?.message || 'Ticket application details could not be loaded.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [eventId, user?.id, user?.name, user?.email]);

  useEffect(() => {
    const bookingId = searchParams.get('bookingId');
    const paymentResult = searchParams.get('payment');
    if (!event || !bookingId) return undefined;
    let active = true;
    bookingApi.get(bookingId)
      .then(response => {
        if (!active) return;
        const savedBooking = response.data;
        setBooking(savedBooking);
        if (savedBooking.status === 'Confirmed' && savedBooking.paymentStatus !== 'Pending' && savedBooking.tickets?.length) {
          setStep('confirmation');
          setError('');
        } else if (savedBooking.status === 'Pending Payment') {
          setStep('payment');
          setError(paymentResult === 'cancelled'
            ? 'Checkout was cancelled. No ticket was issued and no payment was confirmed.'
            : '');
        } else {
          setStep('details');
          setError('This booking is no longer available for payment.');
        }
      })
      .catch(lookupError => {
        if (active) setError(lookupError?.message || 'Payment status could not be checked.');
      });
    return () => { active = false; };
  }, [event, searchParams]);

  const ticketTypes = useMemo(() => getTicketTypes(event), [event]);
  const selectedTicket = ticketTypes.find(ticket => ticket.id === form.ticketTypeId);
  const selectedAvailability = availability.find(ticket => ticket.ticketTypeId === form.ticketTypeId);
  const quantity = Number(form.quantity);
  const total = selectedTicket && Number.isInteger(quantity) ? selectedTicket.price * quantity : 0;
  const currency = 'PKR';
  const paymentMethods = [
    { id: 'jazzcash', label: 'JazzCash' },
    { id: 'easypaisa', label: 'EasyPaisa' },
    { id: 'card', label: 'Debit/Credit Card' },
    { id: 'bank-transfer', label: 'Bank Transfer' }
  ];

  const updateForm = (key, value) => setForm(current => ({ ...current, [key]: value }));

  const submitDetails = async submitEvent => {
    submitEvent.preventDefault();
    setError('');
    if (!selectedTicket || !selectedAvailability || quantity > selectedAvailability.available) {
      setError('The selected ticket type does not have enough tickets available.');
      return;
    }

    setWorking(true);
    try {
      const response = await bookingApi.create({
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        eventId: event.id,
        ticketTypeId: selectedTicket.id,
        quantity
      });
      if (!response.data?.id || response.data.status !== 'Pending Payment') {
        throw new Error('Your application could not be saved for payment.');
      }
      setBooking(response.data);
      setStep('payment');
    } catch (bookingError) {
      setError(bookingError?.message || 'Your ticket application could not be submitted.');
    } finally {
      setWorking(false);
    }
  };

  const simulatePayment = async () => {
    if (!booking?.id) return;
    setWorking(true);
    setError('');
    try {
      await new Promise(resolve => setTimeout(resolve, 2000));
      const response = await bookingApi.createDemoPayment(booking.id, { method: paymentMethod });
      if (response.data?.status !== 'Confirmed' || !response.data?.tickets?.length) {
        throw new Error('Payment was not verified. No ticket was issued.');
      }
      setBooking(response.data);
      setStep('confirmation');
      navigate(`/events/${event.id}/book?payment=success&bookingId=${encodeURIComponent(response.data.id)}`, { replace: true });
    } catch (paymentError) {
      setError(paymentError?.message || 'Demo payment could not be verified. No ticket was issued.');
    } finally {
      setWorking(false);
    }
  };

  const cancelCheckout = async () => {
    if (!booking?.id) return;
    setWorking(true);
    setError('');
    try {
      await bookingApi.cancel(booking.id);
      navigate(`/events/${event.id}`);
    } catch (cancelError) {
      setError(cancelError?.message || 'This checkout could not be cancelled.');
      setWorking(false);
    }
  };

  return (
    <div className="landing-page">
      <PublicNav />
      <main className="ticket-flow-page">
        <Link className="event-back-link" to={event ? `/events/${event.id}` : '/events'}><FiArrowLeft /> Back to event</Link>
        {loading && <p className="events-status" role="status">Preparing your ticket application…</p>}
        {!loading && error && !event && <div className="events-status events-error" role="alert">{error}<p><Link to="/events">Return to events</Link></p></div>}
        {!loading && event && step !== 'confirmation' && (
          <>
            <header className="ticket-flow-heading">
              <span className="eyebrow">{step === 'details' ? 'Ticket application' : 'Review and payment'}</span>
              <h1>{step === 'details' ? 'Make this event yours.' : 'Review your order'}</h1>
              <p>{event.title} · {formatEventDate(event)} · {event.startTime || 'Time to be announced'} · {event.location}</p>
            </header>
            <div className="ticket-flow-layout">
              <section className="ticket-flow-card">
                {step === 'details' && (
                  <form className="ticket-form" onSubmit={submitDetails}>
                    <h2>Attendee details</h2>
                    <p>Tell us who will be attending. Your email is linked to your EventSphere account.</p>
                    <div className="ticket-form-grid">
                      <label>Full name
                        <input autoComplete="name" required maxLength={100} value={form.fullName} onChange={eventChange => updateForm('fullName', eventChange.target.value)} />
                      </label>
                      <label>Email address
                        <input type="email" autoComplete="email" required value={form.email} onChange={eventChange => updateForm('email', eventChange.target.value)} />
                      </label>
                      <label>Phone number
                        <input type="tel" autoComplete="tel" inputMode="tel" pattern="\\+?[0-9\\s()\\-]{7,20}" title="Enter a phone number with 7 to 20 digits or phone symbols." required value={form.phone} onChange={eventChange => updateForm('phone', eventChange.target.value)} placeholder="+1 555 123 4567" />
                      </label>
                      <label>Event name
                        <input value={event.title} readOnly />
                      </label>
                      <label>Ticket type
                        <select required value={form.ticketTypeId} onChange={eventChange => updateForm('ticketTypeId', eventChange.target.value)}>
                          <option value="">Select a ticket</option>
                          {ticketTypes.map(ticket => {
                            const remaining = availability.find(item => item.ticketTypeId === ticket.id)?.available || 0;
                            return <option key={ticket.id} value={ticket.id} disabled={remaining < 1}>{ticket.name} · {formatMoney(ticket.price, currency)} · {remaining} left</option>;
                          })}
                        </select>
                      </label>
                      <label>Number of tickets
                        <input type="number" min="1" max={Math.min(6, selectedAvailability?.available || 1)} required value={form.quantity} onChange={eventChange => updateForm('quantity', eventChange.target.value)} />
                        <small>Limit 6 tickets per order.</small>
                      </label>
                    </div>
                    {selectedTicket && (
                      <dl className="ticket-selection-summary">
                        <div><dt>Price per ticket</dt><dd>{formatMoney(selectedTicket.price, currency)}</dd></div>
                        <div><dt>Total amount</dt><dd>{formatMoney(total, currency)}</dd></div>
                      </dl>
                    )}
                    {error && <p className="ticket-flow-error" role="alert">{error}</p>}
                    <p className="ticket-demo-warning" role="status">Demo booking and payment only. No real payment details are requested, no money is charged, and demo passes are not valid for real-world entry.</p>
                    <button className="btn btn-dark" type="submit" disabled={working || loading}>
                      {working ? 'Saving application…' : 'Review order'} <FiArrowRight />
                    </button>
                  </form>
                )}
                {step === 'payment' && booking && (
                  <section className="ticket-payment">
                    <h2>Order summary</h2>
                    <div className="ticket-order-line"><span>{booking.ticketType} × {booking.quantity}</span><strong>{formatMoney(booking.totalAmount, booking.currency)}</strong></div>
                    <div className="ticket-order-line"><span>Payment status</span><strong>Not paid</strong></div>
                    <div className="ticket-order-total"><span>Total</span><strong>{formatMoney(booking.totalAmount, booking.currency)}</strong></div>
                    {booking.expiresAt && <p className="ticket-reservation-expiry">This unpaid booking expires at {new Date(booking.expiresAt).toLocaleTimeString()}.</p>}
                    <h3>Demo payment method</h3>
                    <div className="demo-payment-options">
                      {paymentMethods.map(method => (
                        <label className="demo-payment-option" key={method.id}>
                          <input
                            type="radio"
                            name="demo-payment-method"
                            value={method.id}
                            checked={paymentMethod === method.id}
                            onChange={() => setPaymentMethod(method.id)}
                          />
                          <span><strong>{method.label}</strong><small>Simulated only · no credentials · no charge</small></span>
                        </label>
                      ))}
                    </div>
                    <p className="ticket-demo-warning">Demo Payment System — selecting a method only records a simulated payment. Do not enter card numbers, PINs, or OTPs.</p>
                    {working && (
                      <p className="ticket-payment-processing" role="status">
                        <span className="ticket-payment-spinner" aria-hidden="true" />
                        Processing demo payment…
                      </p>
                    )}
                    {error && <p className="ticket-flow-error" role="alert">{error}</p>}
                    <div className="ticket-flow-actions">
                      <button className="btn btn-light" type="button" disabled={working} onClick={cancelCheckout}>Cancel checkout</button>
                      <button className="btn btn-light" type="button" disabled={working} onClick={() => setStep('details')}>Edit details</button>
                      <button className="btn btn-dark" type="button" disabled={working} onClick={simulatePayment}>
                        <FiShield /> {working ? 'Processing demo payment…' : 'Pay now (demo)'}
                      </button>
                    </div>
                  </section>
                )}
              </section>
              <aside className="ticket-event-summary">
                {getEventImageUrl(event) && <img src={getEventImageUrl(event)} alt="" />}
                <span className="eyebrow">Your event</span>
                <h2>{event.title}</h2>
                <p><FiCalendar /> {formatEventDate(event)} · {event.startTime || 'Time to be announced'}</p>
                <p><FiMapPin /> {event.location}</p>
                {selectedTicket && step === 'details' && (
                  <div className="ticket-summary-price">
                    <span>{formatMoney(selectedTicket.price, currency)} × {quantity || 0}</span>
                    <strong>{formatMoney(total, currency)}</strong>
                  </div>
                )}
                <small>Ticket prices are shown in PKR and are configured by the event organizer.</small>
              </aside>
            </div>
          </>
        )}
        {!loading && event && step === 'confirmation' && booking && (
          <section className="ticket-confirmation">
            <FiCheckCircle className="ticket-confirmation-icon" aria-hidden="true" />
            <span className="eyebrow">Payment successful · Demo Payment System</span>
            <h1>Your digital passes are ready.</h1>
            <p className="ticket-demo-warning">Demo payment verified for testing only — no real payment was taken. These demo passes are not valid for real-world entry.</p>
            <div className="ticket-confirmation-summary">
              <div><span>Event</span><strong>{booking.eventTitle}</strong></div>
              <div><span>Date &amp; time</span><strong>{formatEventDate(event)} · {event.startTime || 'Time to be announced'}</strong></div>
              <div><span>Venue</span><strong>{booking.eventLocation}</strong></div>
              <div><span>Attendee</span><strong>{booking.fullName}</strong></div>
              <div><span>Ticket type</span><strong>{booking.ticketType} · {booking.quantity}</strong></div>
              <div><span>Booking status</span><strong>{booking.status === 'Confirmed' ? (booking.isDemoPayment ? 'Confirmed · demo' : 'Confirmed') : booking.status}</strong></div>
              <div><span>Payment status</span><strong>{booking.paymentStatus}</strong></div>
              <div><span>Payment method</span><strong>{booking.paymentMethod}</strong></div>
              <div><span>Transaction ID</span><strong>{booking.transactionId}</strong></div>
              <div><span>Total</span><strong>{formatMoney(booking.totalAmount, booking.currency)}</strong></div>
              <div><span>Booking reference</span><strong>{booking.bookingReference}</strong></div>
            </div>
            <div className="ticket-pass-list">
              {booking.tickets.map(ticket => (
                <article className="ticket-pass-card" key={ticket.ticketId}>
                  <div><span className="eyebrow">Digital pass</span><strong>{ticket.ticketId}</strong></div>
                  <TicketPassTools booking={booking} ticket={ticket} imageUrl={getEventImageUrl(event)} />
                </article>
              ))}
            </div>
            <Link className="btn btn-dark" to="/account/tickets">Go to My Tickets</Link>
          </section>
        )}
      </main>
      <PublicFooter />
    </div>
  );
}
