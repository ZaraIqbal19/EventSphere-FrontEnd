import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { FiArrowLeft, FiArrowRight, FiCalendar, FiMapPin, FiUsers } from 'react-icons/fi';
import { bookingApi } from '../api/bookingApi';
import { expoApi } from '../api/expoApi';
import PublicFooter from '../components/common/PublicFooter';
import PublicNav from '../components/common/PublicNav';
import { useAuth } from '../context/AuthContext';
import { formatMoney, getAvailableTicketCount, getTicketTypes } from '../utils/eventTickets';
import { getEventImageUrl } from '../utils/eventAssets';

function formatEventDate(event) {
  if (!event?.date) return 'Date to be announced';
  const start = new Date(`${event.date}T12:00:00`);
  const end = event.endDate ? new Date(`${event.endDate}T12:00:00`) : null;
  if (Number.isNaN(start.getTime())) return event.date;
  const startLabel = new Intl.DateTimeFormat('en', { month: 'long', day: 'numeric', year: 'numeric' }).format(start);
  if (!end || Number.isNaN(end.getTime()) || event.date === event.endDate) return startLabel;
  const endLabel = new Intl.DateTimeFormat('en', { month: 'long', day: 'numeric', year: 'numeric' }).format(end);
  return `${startLabel} – ${endLabel}`;
}

export default function EventDetailsPage() {
  const { eventId } = useParams();
  const user = useAuth()?.user;
  const [event, setEvent] = useState(null);
  const [ticketAvailability, setTicketAvailability] = useState(null);
  const [ticketAvailabilityError, setTicketAvailabilityError] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setTicketAvailability(null);
    setTicketAvailabilityError('');
    expoApi.get(eventId)
      .then(response => {
        if (!active) return;
        setEvent(response.data);
        if (user?.role?.toLowerCase() === 'attendee') {
          bookingApi.getAvailability(eventId)
            .then(availability => {
              if (active) setTicketAvailability(availability.data);
            })
            .catch(availabilityError => {
              if (active) {
                setTicketAvailabilityError(
                  availabilityError?.message || 'Live ticket availability could not be loaded.'
                );
              }
            });
        }
      })
      .catch(loadError => {
        if (active) setError(loadError?.message || 'Event details could not be loaded.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [eventId, user?.role]);

  const toggleRegistration = async () => {
    setSaving(true);
    try {
      if (event.registered) await expoApi.unregister(event.id);
      else await expoApi.register(event.id);
      setEvent({ ...event, registered: !event.registered });
    } catch (err) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  };

  const eventIsPast = event?.date && new Date(`${event.endDate || event.date}T23:59:59`) < new Date();
  const isRealAttendee = event?.registered !== undefined;
  const configuredTickets = ticketAvailability
    ?? (Array.isArray(event?.ticketTypes) ? getTicketTypes(event) : []);
  const ticketTypes = configuredTickets.map(ticket => ({
    ...ticket,
    id: ticket.id || ticket.ticketTypeId,
    name: ticket.name || ticket.ticketName || 'Ticket',
    remaining: getAvailableTicketCount(ticket)
  }));
  const lowestPrice = ticketTypes.length
    ? Math.min(...ticketTypes.map(ticket => Number(ticket.price)))
    : null;

  const renderButton = () => {
    if (eventIsPast || event.status?.toLowerCase() !== 'published') {
      return <button className="btn btn-dark" type="button" disabled>Registration closed</button>;
    }
    if (user?.role?.toLowerCase() === 'exhibitor') {
      return <Link className="btn btn-dark" to="/exhibitor/expos">View exhibitor opportunities <FiArrowRight /></Link>;
    }
    return (
      <>
        <Link className="btn btn-dark" to={`/events/${event.id}/book`}>
          {isRealAttendee ? 'Register Now' : 'Apply for Ticket / Get Ticket'} <FiArrowRight />
        </Link>
        {isRealAttendee && (
          <button className="btn btn-outline-dark" type="button" onClick={toggleRegistration} disabled={saving}>
            {saving ? 'Please wait…' : event.registered ? 'Cancel expo registration' : 'Register for expo'}
          </button>
        )}
      </>
    );
  };

  return (
    <div className="landing-page">
      <PublicNav />
      <main className="event-detail-page">
        <Link className="event-back-link" to="/events"><FiArrowLeft /> Back to events</Link>
        {loading && <p className="events-status" role="status">Loading event details…</p>}
        {!loading && error && <p className="events-status events-error" role="alert">{error}</p>}
        {!loading && !error && !event && <div className="events-status"><h2>Event not found</h2><Link to="/events">Explore events</Link></div>}
        {!loading && !error && event && (
          <>
            <section className="event-detail-hero">
              <div className="event-detail-art">
                {getEventImageUrl(event) && <img src={getEventImageUrl(event)} alt="" />}
                <span>{event.theme}</span>
              </div>
              <div className="event-detail-copy">
                <span className="eyebrow">EventSphere experience · {event.status}</span>
                <h1>{event.title}</h1>
                <p>{event.description}</p>
                <div className="event-detail-facts">
                  <span><FiCalendar /> {formatEventDate(event)}</span>
                  <span><FiCalendar /> {event.startTime || 'Time to be announced'}</span>
                  <span><FiMapPin /> {event.location || 'Venue to be announced'}</span>
                  <span><FiUsers /> {Number(event.attendees || 0).toLocaleString()} expected attendees</span>
                </div>
                <div className="event-detail-cta">
                  {renderButton()}
                  {lowestPrice !== null && !eventIsPast && (
                    <span>Tickets from {formatMoney(lowestPrice, 'PKR')}</span>
                  )}
                </div>
              </div>
            </section>
            <section className="event-detail-info">
              <div>
                <span className="eyebrow">Plan your visit</span>
                <h2>Everything you need to know</h2>
                <p>{event.description}</p>
              </div>
              <aside>
                <span>Ticket options</span>
                {ticketAvailabilityError && (
                  <p className="ticket-availability-error" role="status">
                    {ticketAvailabilityError} Showing the saved expo ticket settings.
                  </p>
                )}
                {ticketTypes.length
                  ? ticketTypes.map(ticket => (
                    <div className="event-ticket-option" key={ticket.id}>
                      <div>
                        <strong>{ticket.name}</strong>
                        <small>
                          {ticket.remaining === null
                            ? 'Availability not reported'
                            : `${ticket.remaining.toLocaleString()} available`}
                        </small>
                      </div>
                      <span>{formatMoney(ticket.price, 'PKR')}</span>
                    </div>
                  ))
                  : <p>No ticket categories are configured for this expo.</p>}
                <small>Prices and remaining capacity reflect the expo’s ticket inventory.</small>
              </aside>
            </section>
          </>
        )}
      </main>
      <PublicFooter />
    </div>
  );
}