import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { FiArrowLeft, FiArrowRight, FiCalendar, FiCheckCircle, FiMapPin, FiShield } from 'react-icons/fi';
import { bookingApi } from '../api/bookingApi';
import { expoApi } from '../api/expoApi';
import { attendeeApi } from '../api/attendeeApi';
import { WALLET_CHANGE_EVENT, walletLedger } from '../api/walletLedger';
import TicketPassTools from '../components/tickets/TicketPassTools';
import { WalletBill } from '../components/wallet/WalletPage';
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
  const [recipientBooths, setRecipientBooths] = useState([]);
  const [recipientLoading, setRecipientLoading] = useState(false);
  const [recipientError, setRecipientError] = useState('');
  const [selectedRecipient, setSelectedRecipient] = useState('');
  const [wallet, setWallet] = useState(null);
  const [walletError, setWalletError] = useState('');
  const [walletTransaction, setWalletTransaction] = useState(null);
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

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setRecipientError('');
    setRecipientBooths([]);
    setSelectedRecipient('');
    (async () => {
      const [eventResponse, availabilityResponse] = await Promise.all([
        expoApi.get(eventId),
        bookingApi.getAvailability(eventId)
      ]);
        if (!active) return;
        const nextEvent = eventResponse.data;
        if (nextEvent.status?.toLowerCase() !== 'published') throw new Error('This event is not accepting ticket applications.');
        if (new Date(`${nextEvent.date}T23:59:59`) < new Date()) throw new Error('Ticket sales for this event have ended.');
        setEvent(nextEvent);
        setAvailability(availabilityResponse.data);
        const paidEvent = getTicketTypes(nextEvent).some(ticket => Number(ticket.price) > 0);
        if (paidEvent) {
          setRecipientLoading(true);
          try {
            const exhibitorResponse = await attendeeApi.getExpoExhibitors(nextEvent.id);
            if (!Array.isArray(exhibitorResponse.data)) {
              throw new Error('The expo booth owners response did not contain a list.');
            }
            const options = exhibitorResponse.data.flatMap(exhibitor => (
              exhibitor.booths.map(booth => ({
                id: `${exhibitor.userId}:${booth.id || booth.number}`,
                boothId: booth.id,
                boothNumber: booth.number,
                floorName: booth.floorName,
                exhibitor: {
                  id: exhibitor.userId,
                  name: exhibitor.company,
                  company: exhibitor.company,
                  role: 'exhibitor',
                  walletBalance: exhibitor.walletBalance
                }
              }))
            ));
            if (active) {
              setRecipientBooths(options);
              setSelectedRecipient('');
              if (!options.length) setRecipientError('This expo has no assigned exhibitor booths, so the required 90% recipient is unavailable.');
            }
          } catch (boothLoadError) {
            if (active) setRecipientError(boothLoadError?.message || 'Expo booth owners could not be loaded.');
          } finally {
            if (active) setRecipientLoading(false);
          }
        } else {
          setRecipientBooths([]);
        }
        const firstAvailable = getTicketTypes(nextEvent).find(ticket => (
          availabilityResponse.data.find(item => item.ticketTypeId === ticket.id)?.available > 0
        ));
        setForm(current => ({
          ...current,
          fullName: user?.name || current.fullName,
          email: user?.email || current.email,
          ticketTypeId: firstAvailable?.id || ''
        }));
    })()
      .catch(loadError => {
        if (active) setError(loadError?.message || 'Ticket application details could not be loaded.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [eventId, user?.id, user?.name, user?.email]);

  useEffect(() => {
    const refreshWallet = () => {
      try {
        if (!user?.id) throw new Error('Your account ID is not available for wallet access.');
        setWallet(walletLedger.snapshot(user));
        setWalletError('');
      } catch (loadError) {
        setWallet(null);
        setWalletError(loadError?.message || 'Your wallet could not be loaded.');
      }
    };
    refreshWallet();
    window.addEventListener(WALLET_CHANGE_EVENT, refreshWallet);
    window.addEventListener('storage', refreshWallet);
    return () => {
      window.removeEventListener(WALLET_CHANGE_EVENT, refreshWallet);
      window.removeEventListener('storage', refreshWallet);
    };
  }, [user]);

  useEffect(() => {
    const bookingId = searchParams.get('bookingId');
    const paymentResult = searchParams.get('payment');
    if (!event || !bookingId) return undefined;
    let active = true;
    bookingApi.get(bookingId)
      .then(response => {
        if (!active) return;
        const savedBooking = response.data;
        let savedTransaction = walletLedger.getTransactionByReference(`ticket:${bookingId}`, 'ticket-purchase');
        if (savedTransaction?.status === 'Pending' && savedBooking.status === 'Confirmed') {
          savedTransaction = walletLedger.commitTransfer(savedTransaction.id);
        } else if (savedTransaction?.status === 'Pending' && savedBooking.status !== 'Confirmed') {
          savedTransaction = walletLedger.releaseTransfer(savedTransaction.id);
        }
        setWalletTransaction(savedTransaction);
        setBooking({
          ...savedBooking,
          ...(savedTransaction?.status === 'Completed' && { paymentMethod: savedTransaction.method, walletTransactionId: savedTransaction.id })
        });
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
  const totalCents = Math.round(total * 100);
  const availableCents = wallet?.availableCents ?? 0;
  const selectedRecipientOption = recipientBooths.find(option => option.id === selectedRecipient);
  const organizerId = event?.organizerId
    || event?.organizer?.id
    || event?.organizer?._id
    || event?.createdBy?.id
    || event?.createdBy?._id
    || event?.ownerId;
  const organizerAccount = organizerId ? {
    id: String(organizerId),
    name: event.organizerName || event.organizer?.name || event.createdBy?.name || 'Expo organizer',
    role: 'organizer',
    walletBalance: event.organizerWalletBalance ?? event.organizer?.walletBalance ?? event.createdBy?.walletBalance
  } : null;
  const walletCanCoverTotal = totalCents === 0 || (wallet && totalCents <= availableCents);
  const walletCanCoverTicket = selectedTicket?.price > 0
    ? Math.floor(availableCents / Math.round(selectedTicket.price * 100))
    : 6;
  const recipientAvailable = totalCents === 0
    || (recipientBooths.length > 0 && Boolean(selectedRecipientOption) && Boolean(organizerAccount));
  const currency = 'PKR';

  const updateForm = (key, value) => setForm(current => ({ ...current, [key]: value }));

  const submitDetails = async submitEvent => {
    submitEvent.preventDefault();
    setError('');
    if (!selectedTicket || !selectedAvailability || quantity > selectedAvailability.available) {
      setError('The selected ticket type does not have enough tickets available.');
      return;
    }
    if (totalCents > 0 && !wallet) {
      setError(walletError || 'Your wallet balance could not be checked.');
      return;
    }
    if (wallet && totalCents > wallet.availableCents) {
      setError('Your ticket total is higher than your available wallet balance. Choose fewer tickets or a lower-priced ticket.');
      return;
    }
    if (totalCents > 0 && (!selectedRecipientOption || !organizerAccount)) {
      setError(recipientError || 'Select an assigned booth and verify the expo organizer account before continuing.');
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
      const serverTotalCents = Math.round(Number(response.data.totalAmount) * 100);
      if (!Number.isFinite(serverTotalCents) || serverTotalCents !== totalCents) {
        await bookingApi.cancel(response.data.id);
        throw new Error('The server ticket total did not match the displayed PKR total. The pending booking was cancelled.');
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
    let reservedTransaction = null;
    try {
      const bookingTotalCents = Math.round(Number(booking.totalAmount) * 100);
      if (!Number.isFinite(bookingTotalCents) || bookingTotalCents < 0) {
        throw new Error('The booking total is invalid.');
      }
      if (bookingTotalCents > 0) {
        if (!wallet || bookingTotalCents > wallet.availableCents) {
          throw new Error('Your available wallet balance no longer covers this booking.');
        }
        if (!selectedRecipientOption || !organizerAccount) {
          throw new Error(recipientError || 'The expo organizer and a booth owner must be available before payment.');
        }
        const organizerShareCents = Math.round(bookingTotalCents * 0.1);
        const exhibitorShareCents = bookingTotalCents - organizerShareCents;
        reservedTransaction = walletLedger.reserveTransfer({
          reference: `ticket:${booking.id}`,
          type: 'ticket-purchase',
          description: `${booking.eventTitle} ticket`,
          debits: [{ account: user, amount: bookingTotalCents / 100 }],
          credits: [
            { account: organizerAccount, amount: organizerShareCents / 100 },
            { account: selectedRecipientOption.exhibitor, amount: exhibitorShareCents / 100 }
          ],
          metadata: {
            eventId: event.id,
            eventName: event.title,
            ticketType: booking.ticketType,
            quantity: booking.quantity,
            boothId: selectedRecipientOption.boothId,
            boothNumber: selectedRecipientOption.boothNumber,
            floorName: selectedRecipientOption.floorName,
            exhibitorId: selectedRecipientOption.exhibitor.id,
            exhibitorName: selectedRecipientOption.exhibitor.name,
            organizerId: organizerAccount.id,
            organizerName: organizerAccount.name,
            organizerShareCents,
            exhibitorShareCents
          }
        });
        setWalletTransaction(reservedTransaction);
      }
      await new Promise(resolve => setTimeout(resolve, 2000));
      const response = await bookingApi.createDemoPayment(booking.id, { method: 'jazzcash' });
      if (response.data?.status !== 'Confirmed' || !response.data?.tickets?.length) {
        throw new Error('Payment was not verified. No ticket was issued.');
      }
      const completedTransaction = reservedTransaction
        ? walletLedger.commitTransfer(reservedTransaction.id)
        : null;
      setWalletTransaction(completedTransaction);
      if (completedTransaction) {
        const updatedWallet = walletLedger.snapshot(user);
        setWallet(updatedWallet);
      }
      setBooking({
        ...response.data,
        paymentMethod: completedTransaction ? completedTransaction.method : 'No charge',
        walletTransactionId: completedTransaction?.id
      });
      setStep('confirmation');
      navigate(`/events/${event.id}/book?payment=success&bookingId=${encodeURIComponent(response.data.id)}`, { replace: true });
    } catch (paymentError) {
      let verifiedBooking = null;
      try {
        verifiedBooking = (await bookingApi.get(booking.id)).data;
      } catch (verificationError) {
        setError(`${paymentError?.message || 'Wallet payment could not be verified.'} The booking status is also unavailable: ${verificationError?.message || 'verification failed'}. The wallet amount remains reserved until the status can be checked.`);
        setWorking(false);
        return;
      }
      if (verifiedBooking?.status === 'Confirmed' && verifiedBooking?.tickets?.length) {
        const completedTransaction = reservedTransaction
          ? walletLedger.commitTransfer(reservedTransaction.id)
          : null;
        setWalletTransaction(completedTransaction);
        if (completedTransaction) {
          const updatedWallet = walletLedger.snapshot(user);
          setWallet(updatedWallet);
        }
        setBooking({
          ...verifiedBooking,
          paymentMethod: completedTransaction ? completedTransaction.method : 'No charge',
          walletTransactionId: completedTransaction?.id
        });
        setStep('confirmation');
        navigate(`/events/${event.id}/book?payment=success&bookingId=${encodeURIComponent(verifiedBooking.id)}`, { replace: true });
      } else {
        if (reservedTransaction) {
          const released = walletLedger.releaseTransfer(reservedTransaction.id, 'Failed');
          setWalletTransaction(released);
          setWallet(walletLedger.snapshot(user));
        }
        setBooking(verifiedBooking || booking);
        setError(paymentError?.message || 'Wallet payment could not be verified. No ticket was issued.');
      }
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
      const reserved = walletLedger.getTransactionByReference(`ticket:${booking.id}`, 'ticket-purchase');
      if (reserved?.status === 'Pending') {
        walletLedger.releaseTransfer(reserved.id);
        setWallet(walletLedger.snapshot(user));
      }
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
                      {getTicketTypes(event).some(ticket => Number(ticket.price) > 0) && (
                        <label className="ticket-recipient-select">Exhibitor booth for the 90% revenue share
                          <select
                            required={Number(selectedTicket?.price) > 0}
                            value={selectedRecipient}
                            onChange={eventChange => setSelectedRecipient(eventChange.target.value)}
                            disabled={recipientLoading || recipientBooths.length === 0}
                          >
                            <option value="">{recipientLoading ? 'Loading expo booths…' : 'Select an exhibitor booth'}</option>
                            {recipientBooths.map(option => (
                              <option key={option.id} value={option.id}>
                                {option.exhibitor.name} · Booth {option.boothNumber || '—'}{option.floorName ? ` · ${option.floorName}` : ''}
                              </option>
                            ))}
                          </select>
                        </label>
                      )}
                      <label>Number of tickets
                        <input type="number" min="1" max={Math.min(6, selectedAvailability?.available || 1, walletCanCoverTicket || 1)} required value={form.quantity} onChange={eventChange => updateForm('quantity', eventChange.target.value)} />
                        <small>Limit 6 tickets per order.</small>
                      </label>
                    </div>
                    {selectedTicket && (
                      <dl className="ticket-selection-summary">
                        <div><dt>Price per ticket</dt><dd>{formatMoney(selectedTicket.price, currency)}</dd></div>
                        <div><dt>Total amount</dt><dd>{formatMoney(total, currency)}</dd></div>
                        <div><dt>Available wallet</dt><dd>{wallet ? formatMoney(wallet.availableCents / 100, currency) : 'Loading…'}</dd></div>
                      </dl>
                    )}
                    {walletError && <p className="ticket-flow-error" role="alert">{walletError}</p>}
                    {recipientError && <p className="ticket-flow-error" role="alert">{recipientError}</p>}
                    {totalCents > 0 && !organizerAccount && <p className="ticket-flow-error" role="alert">The expo response does not identify an organizer wallet, so payment cannot be settled safely.</p>}
                    {wallet && totalCents > wallet.availableCents && <p className="ticket-flow-error" role="alert">Your wallet cannot cover this ticket total. Available balance: {formatMoney(wallet.availableCents / 100, currency)}.</p>}
                    {selectedRecipientOption && <p className="ticket-recipient-note">10% of the ticket total goes to the organizer; 90% goes to {selectedRecipientOption.exhibitor.name} for booth {selectedRecipientOption.boothNumber || '—'}.</p>}
                    {error && <p className="ticket-flow-error" role="alert">{error}</p>}
                    <p className="ticket-demo-warning" role="status">Frontend wallet demo only. No bank/card details are requested; balances are browser-local and no real money is transferred.</p>
                    <button className="btn btn-dark" type="submit" disabled={working || loading}>
                      {working ? 'Saving application…' : 'Review order'} <FiArrowRight />
                    </button>
                  </form>
                )}
                {step === 'payment' && booking && (
                  <section className="ticket-payment">
                    <h2>Order summary</h2>
                    <div className="ticket-order-line"><span>{booking.ticketType} × {booking.quantity}</span><strong>{formatMoney(booking.totalAmount, currency)}</strong></div>
                    <div className="ticket-order-line"><span>Payment method</span><strong>EventSphere Wallet (Demo)</strong></div>
                    <div className="ticket-order-line"><span>Available wallet</span><strong>{wallet ? formatMoney(wallet.availableCents / 100, currency) : walletError || 'Loading…'}</strong></div>
                    {selectedRecipientOption && <div className="ticket-order-line"><span>90% recipient</span><strong>{selectedRecipientOption.exhibitor.name} · Booth {selectedRecipientOption.boothNumber || '—'}</strong></div>}
                    <div className="ticket-order-line"><span>Payment status</span><strong>Wallet verification pending</strong></div>
                    <div className="ticket-order-total"><span>Total</span><strong>{formatMoney(booking.totalAmount, currency)}</strong></div>
                    {booking.expiresAt && <p className="ticket-reservation-expiry">This unpaid booking expires at {new Date(booking.expiresAt).toLocaleTimeString()}.</p>}
                    <h3>Pay from your EventSphere wallet</h3>
                    <p className="ticket-demo-warning">This browser-local wallet is a demo ledger. Never enter card numbers, bank details, PINs, or OTPs.</p>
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
                      <button className="btn btn-dark" type="button" disabled={working || !walletCanCoverTotal || !recipientAvailable} onClick={simulatePayment}>
                        <FiShield /> {working ? 'Processing wallet payment…' : 'Pay with wallet'}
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
                <small>Ticket prices are shown in PKR and are configured by the event organizer. Your wallet balance is checked before a booking is submitted.</small>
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
              <div><span>Total</span><strong>{formatMoney(booking.totalAmount, currency)}</strong></div>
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
            {walletTransaction && <WalletBill transaction={walletTransaction} accountId={user?.id} />}
            <Link className="btn btn-dark" to="/account/tickets">Go to My Tickets</Link>
          </section>
        )}
      </main>
      <PublicFooter />
    </div>
  );
}
