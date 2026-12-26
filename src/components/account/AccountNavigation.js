import { Link } from 'react-router-dom';

const accountLinks = [
  { section: 'profile', label: 'My Profile' },
  { section: 'bookings', label: 'My Bookings' },
  { section: 'registrations', label: 'My Registrations' },
  { section: 'tickets', label: 'My Tickets' },
  { section: 'wallet', label: 'My Wallet' }
];

export default function AccountNavigation({ active }) {
  return (
    <nav className="account-tabs" aria-label="Account pages">
      {accountLinks.map(({ section, label }) => (
        <Link
          key={section}
          className={active === section ? 'active' : ''}
          aria-current={active === section ? 'page' : undefined}
          to={section === 'registrations' ? '/account/registrations' : `/account/${section}`}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
