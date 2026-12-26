import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { bookingApi } from '../api/bookingApi';
import EventDetailsPage from './EventDetailsPage';
import { expoApi } from '../api/expoApi';
import { useAuth } from '../context/AuthContext';

jest.mock('../api/expoApi', () => ({
  expoApi: {
    get: jest.fn(),
    register: jest.fn(),
    unregister: jest.fn()
  }
}));

jest.mock('../api/bookingApi', () => ({
  bookingApi: { getAvailability: jest.fn() }
}));

jest.mock('../context/AuthContext', () => ({ useAuth: jest.fn() }));
jest.mock('../components/common/PublicNav', () => () => <nav>EventSphere</nav>);
jest.mock('../components/common/PublicFooter', () => () => <footer>Footer</footer>);

const eventId = '65f0123456789abcdef01234';

beforeEach(() => {
  useAuth.mockReturnValue({ user: { role: 'attendee' } });
  bookingApi.getAvailability.mockResolvedValue({
    data: [{
      ticketTypeId: 'general-admission',
      name: 'General',
      price: 1000,
      capacity: 100,
      available: 83
    }]
  });
  expoApi.get.mockResolvedValue({
    data: {
      id: eventId,
      title: 'Technology Expo',
      description: 'A technology expo.',
      theme: 'Technology',
      date: '2099-03-15',
      endDate: '2099-03-15',
      status: 'Published',
      location: 'Karachi',
      registered: false,
      ticketTypes: [{ id: 'general-admission', name: 'General', price: 1000, capacity: 100 }]
    }
  });
  expoApi.register.mockResolvedValue({ data: {} });
});

afterEach(() => jest.clearAllMocks());

test('attendees can start paid ticket registration and keep expo RSVP separate', async () => {
  render(
    <MemoryRouter
      initialEntries={[`/events/${eventId}`]}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <Routes>
        <Route path="/events/:eventId" element={<EventDetailsPage />} />
      </Routes>
    </MemoryRouter>
  );

  expect(await screen.findByRole('link', { name: /Register Now/ })).toHaveAttribute(
    'href',
    `/events/${eventId}/book`
  );
  expect(await screen.findByText('83 available')).toBeInTheDocument();
  expect(bookingApi.getAvailability).toHaveBeenCalledWith(eventId);
  fireEvent.click(screen.getByRole('button', { name: 'Register for expo' }));
  await waitFor(() => expect(expoApi.register).toHaveBeenCalledWith(eventId));
  expect(await screen.findByRole('button', { name: 'Cancel expo registration' })).toBeInTheDocument();
});
