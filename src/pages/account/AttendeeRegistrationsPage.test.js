import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { attendeeApi } from '../../api/attendeeApi';
import AttendeeRegistrationsPage from './AttendeeRegistrationsPage';

jest.mock('../../api/attendeeApi', () => ({
  attendeeApi: { getMyExpoRegistrations: jest.fn() }
}));
jest.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'attendee-1', role: 'attendee' } })
}));
jest.mock('../../components/account/AccountNavigation', () => () => <nav>Account navigation</nav>);
jest.mock('../../components/common/PublicNav', () => () => <nav>Public navigation</nav>);
jest.mock('../../components/common/PublicFooter', () => () => <footer>Public footer</footer>);

beforeEach(() => {
  attendeeApi.getMyExpoRegistrations.mockResolvedValue({
    data: {
      Expos: [
        {
          expoId: 'future-expo',
          title: 'Future Expo',
          startDate: '2099-06-10T10:00:00.000Z',
          endDate: '2099-06-11T18:00:00.000Z',
          location: 'London',
          registeredAt: '2099-02-01T10:00:00.000Z'
        },
        {
          ExpoId: 'past-expo',
          Title: 'Past Expo',
          StartDate: '2000-06-10T10:00:00.000Z',
          EndDate: '2000-06-11T18:00:00.000Z',
          Location: 'Karachi',
          RegisteredAt: '1999-02-01T10:00:00.000Z',
          RegistrationStatus: 'Waitlisted'
        }
      ]
    }
  });
});

afterEach(() => {
  jest.restoreAllMocks();
});

test('maps backend expo registrations without inventing ticket or payment details', async () => {
  render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <AttendeeRegistrationsPage />
    </MemoryRouter>
  );

  expect(await screen.findByRole('heading', { name: 'Future Expo' })).toBeInTheDocument();
  expect(screen.getByText('June 10, 2099 · Time to be announced')).toBeInTheDocument();
  expect(screen.getAllByText('Registration date')).toHaveLength(2);
  expect(screen.getAllByText('Waitlisted')).toHaveLength(2);
  expect(screen.queryByText('Free registration')).not.toBeInTheDocument();
  expect(screen.queryByText(/Booking reference|Expo pass/)).not.toBeInTheDocument();
  expect(screen.getAllByRole('link', { name: 'View event' }).map(link => link.getAttribute('href')))
    .toContain('/events/future-expo');
});

test('uses event end dates for past/upcoming filters and backend registration statuses', async () => {
  render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <AttendeeRegistrationsPage />
    </MemoryRouter>
  );

  await screen.findByRole('heading', { name: 'Future Expo' });
  fireEvent.change(screen.getByLabelText('Filter registrations by event date'), {
    target: { value: 'upcoming' }
  });
  await waitFor(() => expect(screen.getByRole('heading', { name: 'Future Expo' })).toBeInTheDocument());
  expect(screen.queryByRole('heading', { name: 'Past Expo' })).not.toBeInTheDocument();

  fireEvent.change(screen.getByLabelText('Filter registrations by event date'), {
    target: { value: 'past' }
  });
  expect(await screen.findByRole('heading', { name: 'Past Expo' })).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Filter registrations by status'), {
    target: { value: 'Waitlisted' }
  });
  expect(screen.getByRole('heading', { name: 'Past Expo' })).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Future Expo' })).not.toBeInTheDocument();
});

test('shows a backend response error instead of fabricated registrations', async () => {
  attendeeApi.getMyExpoRegistrations.mockResolvedValue({ data: { Expos: [null] } });
  render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <AttendeeRegistrationsPage />
    </MemoryRouter>
  );

  expect(await screen.findByRole('alert')).toHaveTextContent('invalid event registration');
  expect(screen.queryByRole('heading', { name: 'Future Expo' })).not.toBeInTheDocument();
});
