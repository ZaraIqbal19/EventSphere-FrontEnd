import { useEffect, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { FiArrowRight, FiCalendar, FiMapPin, FiUser } from 'react-icons/fi';
import { bookingApi } from '../../api/bookingApi';
import ChangeEmailDialog from '../../components/account/ChangeEmailDialog';
import AccountActions from '../../components/account/AccountActions';
import AccountNavigation from '../../components/account/AccountNavigation';
import TicketPassTools from '../../components/tickets/TicketPassTools';
import PublicFooter from '../../components/common/PublicFooter';
import PublicNav from '../../components/common/PublicNav';
import { useAuth } from '../../context/AuthContext';
import { attendeeApi } from '../../api/attendeeApi';
import { formatMoney } from '../../utils/eventTickets';
import WalletPage from '../../components/wallet/WalletPage';

const sections = ['profile', 'bookings', 'tickets', 'wallet'];

function formatDate(value) {
  if (!value) return 'Date to be announced';
  const date = new Date(value.length === 10 ? `${value}T12:00:00` : value);
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat('en', { month: 'long', day: 'numeric', year: 'numeric' }).format(date);
}

export default function AttendeeAccountPage() {
  const { section } = useParams();
  const { user, updateProfile, refreshProfile, updateUser } = useAuth();
  const activeSection = sections.includes(section) ? section : 'profile';
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [name, setName] = useState(user?.name || '');
  const [profileMessage, setProfileMessage] = useState('');
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profilePictureLoading, setProfilePictureLoading] = useState(false);
  const [activity, setActivity] = useState(null);
  const [activityLoading, setActivityLoading] = useState(false);
  const [activityError, setActivityError] = useState('');
  const [changeEmailOpen, setChangeEmailOpen] = useState(false);

  useEffect(() => {
    setName(user?.name || '');
  }, [user?.name]);

  useEffect(() => {
    if (activeSection !== 'profile') return undefined;
    let active = true;
    setProfileLoading(true);
    setProfileError('');
    refreshProfile()
      .catch(loadError => {
        if (active) setProfileError(loadError?.message || 'Your profile could not be refreshed.');
      })
      .finally(() => {
        if (active) setProfileLoading(false);
      });

    return () => {
      active = false;
    };
  }, [activeSection, refreshProfile]);

  useEffect(() => {
    if (activeSection !== 'profile') return undefined;
    let active = true;
    setActivityLoading(true);
    setActivityError('');
    attendeeApi.getActivitySummary()
      .then(response => {
        if (active) setActivity(response.data?.data || response.data);
      })
      .catch(loadError => {
        if (active) setActivityError(loadError?.message || 'Your activity summary could not be loaded.');
      })
      .finally(() => {
        if (active) setActivityLoading(false);
      });
    return () => { active = false; };
  }, [activeSection]);

  useEffect(() => {
    if (!['bookings', 'tickets'].includes(activeSection)) return undefined;
    let active = true;
    setLoading(true);
    setError('');

    bookingApi.list()
      .then(response => {
        if (!Array.isArray(response.data)) throw new Error('Your bookings could not be loaded.');
        if (active) setBookings(response.data);
      })
      .catch(loadError => {
        if (active) setError(loadError?.message || 'Your bookings could not be loaded.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [activeSection, user?.id]);

  if (!sections.includes(section)) return <Navigate to="/account/profile" replace />;

  const saveProfile = async event => {
    event.preventDefault();
    const updatedName = name.trim();
    if (!updatedName) {
      setProfileMessage('Please enter your name.');
      return;
    }
    setProfileError('');
    setSavingProfile(true);
    try {
      await updateProfile({ name: updatedName });
      setProfileMessage('Your profile has been updated.');
    } catch (saveError) {
      setProfileError(saveError?.message || 'Your profile could not be updated.');
    } finally {
      setSavingProfile(false);
    }
  };

  const saveProfilePicture = async event => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setProfileError('Choose a PNG, JPG or WebP profile picture.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setProfileError('The profile picture must be 2 MB or smaller.');
      return;
    }
    setProfileError('');
    setProfilePictureLoading(true);
    try {
      const response = user?.profilePicture
        ? await attendeeApi.updateProfilePicture(file)
        : await attendeeApi.uploadProfilePicture(file);
      const data = response.data?.data || response.data;
      updateUser({ profilePicture: data?.profilePicture || data?.url || data });
      setProfileMessage('Your profile picture has been updated.');
    } catch (saveError) {
      setProfileError(saveError?.message || 'Your profile picture could not be updated.');
    } finally {
      setProfilePictureLoading(false);
    }
  };

  const deleteProfilePicture = async () => {
    setProfilePictureLoading(true);
    setProfileError('');
    try {
      await attendeeApi.deleteProfilePicture();
      updateUser({ profilePicture: '' });
      setProfileMessage('Your profile picture has been removed.');
    } catch (saveError) {
      setProfileError(saveError?.message || 'Your profile picture could not be removed.');
    } finally {
      setProfilePictureLoading(false);
    }
  };

  const visibleBookings = activeSection === 'tickets'
    ? bookings.filter(booking => booking.status === 'Confirmed' && booking.paymentStatus !== 'Pending' && booking.tickets?.length)
    : bookings;

  return (
    <div className="landing-page">
      <PublicNav />
      <main className="account-page">
        <header className="account-heading">
          <span className="eyebrow">Your EventSphere account</span>
          <h1>{activeSection === 'profile' ? 'My Profile' : activeSection === 'bookings' ? 'My Bookings' : activeSection === 'tickets' ? 'My Tickets' : 'My Wallet'}</h1>
          <p>{activeSection === 'wallet' ? 'Review your PKR balance, payments, refunds, and bills.' : 'Keep your event plans and account details close at hand.'}</p>
        </header>

        <AccountNavigation active={activeSection} />

        {activeSection === 'wallet' && <WalletPage />}

        {activeSection === 'profile' && (
          <>
          <AccountActions />
          <section className="account-profile-card" aria-labelledby="account-profile-title">
            <div className="account-profile-avatar" aria-hidden="true">
              {user?.profilePicture ? <img src={user.profilePicture} alt="" /> : <FiUser />}
            </div>
            <div className="account-profile-copy">
              {profileLoading && <p className="account-state" role="status">Refreshing your profile…</p>}
              {profileError && <p className="account-state account-error" role="alert">{profileError} Showing saved account details.</p>}
              <span className="eyebrow">Attendee account</span>
              <h2 id="account-profile-title">{user?.name}</h2>
              <p>{user?.email}</p>
              <div className="account-profile-picture-actions">
                <label className="btn btn-outline-dark" htmlFor="profile-picture">
                  {profilePictureLoading ? 'Uploading…' : user?.profilePicture ? 'Replace picture' : 'Upload picture'}
                </label>
                <input
                  id="profile-picture"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={saveProfilePicture}
                  hidden
                />
                {user?.profilePicture && (
                  <button type="button" className="btn btn-light" onClick={deleteProfilePicture} disabled={profilePictureLoading}>
                    Remove
                  </button>
                )}
              </div>
              <form className="account-profile-form" onSubmit={saveProfile}>
                <label htmlFor="account-name">Full name</label>
                <input id="account-name" value={name} onChange={event => setName(event.target.value)} />
                <label htmlFor="account-email">Email address</label>
                <input id="account-email" type="email" value={user?.email || ''} readOnly />
                <button type="button" className="btn btn-outline-dark" onClick={() => setChangeEmailOpen(true)}>
                  Change Email
                </button>
                <div className="account-profile-footer">
                  <span>{profileMessage || 'Your email is used to identify your bookings.'}</span>
                  <button className="btn btn-dark" type="submit" disabled={savingProfile}>{savingProfile ? 'Saving…' : 'Save changes'}</button>
                </div>
              </form>
              {changeEmailOpen && (
                <ChangeEmailDialog
                  currentEmail={user?.email || ''}
                  onClose={() => setChangeEmailOpen(false)}
                />
              )}
              <div className="account-activity-summary" aria-live="polite">
                <h3>Activity summary</h3>
                {activityLoading && <p>Loading activity…</p>}
                {activityError && <p className="account-error" role="alert">{activityError}</p>}
                {activity && (
                  <dl>
                    {Object.entries(activity).slice(0, 8).map(([key, value]) => (
                      <div key={key}>
                        <dt>{key.replace(/([A-Z])/g, ' $1').replace(/^./, character => character.toUpperCase())}</dt>
                        <dd>{typeof value === 'object' ? JSON.stringify(value) : String(value)}</dd>
                      </div>
                    ))}
                  </dl>
                )}
              </div>
            </div>
          </section>
          </>
        )}

        {(activeSection === 'bookings' || activeSection === 'tickets') && (
          <section className="account-bookings" aria-live="polite">
            {loading && <p className="account-state" role="status">Loading your {activeSection}…</p>}
            {!loading && error && <p className="account-state account-error" role="alert">{error}</p>}
            {!loading && !error && visibleBookings.length === 0 && (
              <div className="account-empty">
                <span className="account-empty-icon"><FiCalendar /></span>
                <h2>{activeSection === 'tickets' ? 'Your tickets will be here' : 'No bookings yet'}</h2>
                <p>Explore upcoming events and reserve a place to start planning your next experience.</p>
                <Link className="btn btn-dark" to="/events">Explore events <FiArrowRight /></Link>
              </div>
            )}
            {!loading && !error && visibleBookings.map(booking => {
              const hasIssuedTickets = booking.status === 'Confirmed'
                && booking.paymentStatus !== 'Pending'
                && booking.tickets?.length;
              const displayStatus = booking.status === 'Confirmed' && !hasIssuedTickets
                ? 'Unverified legacy booking'
                : booking.status || 'Unknown';

              return (
                <article className={`account-booking-card ${activeSection === 'tickets' ? 'ticket-card' : ''}`} key={booking.id}>
                  <div className="account-booking-main">
                    <div className="account-booking-icon"><FiCalendar /></div>
                    <div>
                      <span className="account-booking-label">{activeSection === 'tickets' ? 'Event ticket' : booking.ticketType || 'Event booking'}</span>
                      <h2>{booking.eventTitle}</h2>
                      <p><FiCalendar /> {formatDate(booking.eventDate)} · {booking.eventTime || 'Time to be announced'}</p>
                      <p><FiMapPin /> {booking.eventLocation || 'Location to be announced'}</p>
                      <p>{booking.ticketType || 'Ticket'} · {booking.quantity || 1} {Number(booking.quantity) === 1 ? 'ticket' : 'tickets'}</p>
                      {activeSection === 'tickets' && <p>Total paid: {formatMoney(booking.totalAmount, 'PKR')}</p>}
                    </div>
                  </div>
                  <div className="account-booking-meta">
                    {booking.bookingReference && <strong className="ticket-code">{booking.bookingReference}</strong>}
                    <span className={`account-booking-status ${displayStatus.toLowerCase().includes('cancelled') ? 'cancelled' : ''}`}>{displayStatus}</span>
                    <small>Payment: {booking.paymentStatus || 'Not recorded'}</small>
                    {activeSection === 'tickets' && booking.paymentMethod && <small>Payment method: {booking.paymentMethod}</small>}
                    {activeSection === 'tickets' && booking.transactionId && <small>Transaction ID: {booking.transactionId}</small>}
                    <small>Booked {formatDate(booking.bookedAt)}</small>
                    {activeSection === 'bookings' && booking.status === 'Pending Payment' && (
                      <Link className="btn btn-outline-dark" to={`/events/${booking.eventId}/book?bookingId=${encodeURIComponent(booking.id)}`}>Continue checkout</Link>
                    )}
                  </div>
                  {activeSection === 'tickets' && (
                    <div className="ticket-pass-list account-ticket-passes">
                      {booking.tickets.map(ticket => (
                        <article className="ticket-pass-card" key={ticket.ticketId}>
                          <div><span className="eyebrow">Digital pass</span><strong>{ticket.ticketId}</strong></div>
                          <TicketPassTools booking={booking} ticket={ticket} imageUrl={booking.eventImage} />
                          {ticket.checkedInAt && <span className="account-booking-status">Checked in</span>}
                        </article>
                      ))}
                      {booking.isDemoPayment && <p className="ticket-demo-warning">Demo pass — no real payment and not valid for real-world entry.</p>}
                    </div>
                  )}
                </article>
              );
            })}
          </section>
        )}
      </main>
      <PublicFooter />
    </div>
  );
}
