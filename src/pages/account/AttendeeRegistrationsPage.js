import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiArrowRight, FiCalendar, FiMapPin, FiSearch } from 'react-icons/fi';
import { attendeeApi } from '../../api/attendeeApi';
import AccountNavigation from '../../components/account/AccountNavigation';
import PublicFooter from '../../components/common/PublicFooter';
import PublicNav from '../../components/common/PublicNav';
import { useAuth } from '../../context/AuthContext';
import { formatRegistrationDate, isRegistrationPast } from '../../utils/registrationViewData';
function statusClass(status) {
  return status.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

export default function AttendeeRegistrationsPage() {
  const { user } = useAuth();
  const [registrations, setRegistrations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [timeFilter, setTimeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortOrder, setSortOrder] = useState('newest');

    useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    attendeeApi.getMyExpoRegistrations()
      .then(({ data }) => {
        const responseData = data?.data || data;
        const expos = Array.isArray(responseData)
          ? responseData
          : responseData?.Expos || responseData?.expos;
        if (!Array.isArray(expos)) {
          throw new Error('The attendee registrations response did not contain an expo list.');
        }
        const list = expos.map(item => ({
          id: item.expoId,
          eventTitle: item.title,
          eventDate: item.startDate?.slice(0, 10),
          eventLocation: item.location,
          bookedAt: item.registeredAt,
          registrationStatus: 'Confirmed',
          paymentStatus: 'Free registration',
          ticketType: 'Expo pass',
          quantity: 1
        }));
        if (active) setRegistrations(list);
      })
      .catch(err => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [user?.id]);

  const visibleRegistrations = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return registrations
      .filter(registration => !query || registration.eventTitle.toLocaleLowerCase().includes(query))
      .filter(registration => (
        timeFilter === 'all'
        || (timeFilter === 'past') === isRegistrationPast(registration)
      ))
      .filter(registration => statusFilter === 'all' || registration.registrationStatus === statusFilter)
      .sort((left, right) => {
        const leftDate = Date.parse(left.bookedAt || '') || 0;
        const rightDate = Date.parse(right.bookedAt || '') || 0;
        return sortOrder === 'newest' ? rightDate - leftDate : leftDate - rightDate;
      });
  }, [registrations, search, statusFilter, timeFilter, sortOrder]);

  return (
    <div className="landing-page">
      <PublicNav />
      <main className="account-page registrations-page">
        <header className="account-heading">
          <span className="eyebrow">Your EventSphere account</span>
          <h1>My Registrations</h1>
          <p>All your event sign-ups and booking details, together in one place.</p>
        </header>
        <AccountNavigation active="registrations" />

        <section className="registration-controls" aria-label="Search and filter registrations">
          <label className="registration-search">
            <FiSearch aria-hidden="true" />
            <span className="sr-only">Search by event name</span>
            <input
              type="search"
              aria-label="Search by event name"
              placeholder="Search by event name"
              value={search}
              onChange={event => setSearch(event.target.value)}
            />
          </label>
          <label>
            <span className="sr-only">Filter registrations by event date</span>
            <select aria-label="Filter registrations by event date" value={timeFilter} onChange={event => setTimeFilter(event.target.value)}>
              <option value="all">All events</option>
              <option value="upcoming">Upcoming events</option>
              <option value="past">Past events</option>
            </select>
          </label>
          <label>
            <span className="sr-only">Filter registrations by status</span>
            <select aria-label="Filter registrations by status" value={statusFilter} onChange={event => setStatusFilter(event.target.value)}>
              <option value="all">All statuses</option>
              <option value="Confirmed">Confirmed</option>
              <option value="Pending Payment">Pending Payment</option>
              <option value="Cancelled">Cancelled</option>
              <option value="Unverified legacy booking">Unverified</option>
            </select>
          </label>
          <label>
            <span className="sr-only">Sort registrations</span>
            <select aria-label="Sort registrations" value={sortOrder} onChange={event => setSortOrder(event.target.value)}>
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
            </select>
          </label>
        </section>

        <section className="registration-results" aria-live="polite">
          {loading && <p className="account-state" role="status">Loading your registrations…</p>}
          {!loading && error && (
            <div className="account-empty" role="alert">
              <h2>Registrations unavailable</h2>
              <p>{error}</p>
            </div>
          )}
          {!loading && !error && registrations.length === 0 && (
            <div className="account-empty">
              <span className="account-empty-icon"><FiCalendar /></span>
              <h2>You haven't registered for any events yet!</h2>
              <p>Find an event that inspires you and your registrations will be listed here.</p>
              <Link className="btn btn-dark" to="/events">Explore Events <FiArrowRight /></Link>
            </div>
          )}
          {!loading && !error && registrations.length > 0 && visibleRegistrations.length === 0 && (
            <div className="account-empty">
              <span className="account-empty-icon"><FiSearch /></span>
              <h2>No matching registrations</h2>
              <p>Try changing your search or filters to see your registrations.</p>
              <button
                type="button"
                className="btn btn-outline-dark"
                onClick={() => { setSearch(''); setTimeFilter('all'); setStatusFilter('all'); }}
              >
                Clear filters
              </button>
            </div>
          )}
          {!loading && !error && visibleRegistrations.length > 0 && (
            <>
              {registrations.some(registration => registration.isMockPreview) && (
                <p className="registration-demo-note">Sample preview data only. No booking or payment was created.</p>
              )}
              <div className="registration-card-grid">
                {visibleRegistrations.map(registration => (
                  <article className="registration-card" key={registration.id}>
                    {registration.eventImage
                      ? <img className="registration-card-image" src={registration.eventImage} alt={registration.eventTitle} />
                      : <div className="registration-card-placeholder" aria-hidden="true"><FiCalendar /></div>}
                    <div className="registration-card-content">
                      <div className="registration-card-heading">
                        <span className={`registration-status registration-status--${statusClass(registration.registrationStatus)}`}>
                          {registration.registrationStatus}
                        </span>
                        <span className="registration-payment">{registration.paymentStatus || 'Payment not recorded'}</span>
                      </div>
                      {registration.isMockPreview && <span className="registration-sample-label">Sample</span>}
                      <h2>{registration.eventTitle}</h2>
                      <p className="registration-card-detail"><FiCalendar /> {formatRegistrationDate(registration.eventDate)} · {registration.eventTime || 'Time to be announced'}</p>
                      <p className="registration-card-detail"><FiMapPin /> {registration.eventLocation || 'Location to be announced'}</p>
                      <dl className="registration-card-meta">
                        <div><dt>Registered</dt><dd>{formatRegistrationDate(registration.bookedAt)}</dd></div>
                        <div><dt>Ticket</dt><dd>{registration.ticketType || 'Not specified'} · {registration.quantity || 1}</dd></div>
                        <div><dt>Booking reference</dt><dd>{registration.bookingReference || 'Not issued'}</dd></div>
                      </dl>
                      <Link className="btn btn-outline-dark registration-details-link" to={`/events/${registration.id}`}>
                        View Details <FiArrowRight />
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            </>
          )}
        </section>
      </main>
      <PublicFooter />
    </div>
  );
}
