import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import EventBookingPage from './EventBookingPage';
import { bookingApi } from '../api/bookingApi';
import { expoApi } from '../api/expoApi';
import { attendeeApi } from '../api/attendeeApi';

jest.mock('../api/attendeeApi', () => ({
  attendeeApi: { getExpoExhibitors: jest.fn() }
}));
jest.mock('../api/bookingApi', () => ({
  bookingApi: {
    get: jest.fn(),
    getAvailability: jest.fn(),
    create: jest.fn(),
    createDemoPayment: jest.fn(),
    cancel: jest.fn()
  }
}));

jest.mock('../api/expoApi', () => ({
  expoApi: { get: jest.fn() }
}));

const mockAttendeeUser = {
  id: 'attendee-1',
  name: 'Jamie Rivera',
  email: 'jamie@example.com',
  role: 'attendee',
  walletBalance: 10000
};

jest.mock('../context/AuthContext', () => ({
  useAuth: () => ({ user: mockAttendeeUser })
}));

jest.mock('../components/common/PublicNav', () => () => <nav>EventSphere</nav>);
jest.mock('../components/common/PublicFooter', () => () => <footer>Footer</footer>);
jest.mock('../components/tickets/TicketPassTools', () => () => <div>Ticket pass tools</div>);

const eventId = '65f0123456789abcdef01234';
const confirmedBooking = {
  id: 'booking-1',
  status: 'Confirmed',
  paymentStatus: 'Paid',
  isDemoPayment: true,
  eventTitle: 'Technology Expo',
  eventDate: '2027-03-15',
  eventLocation: 'Karachi',
  fullName: 'Jamie Rivera',
  ticketType: 'Standard',
  quantity: 2,
  totalAmount: 4000,
  currency: 'PKR',
  paymentMethod: 'EasyPaisa (Demo)',
  transactionId: 'ESD-DEMO-1',
  bookingReference: 'ESB-DEMO-1',
  tickets: [{ ticketId: 'ES-DEMO-1', verificationToken: 'a'.repeat(64) }]
};

beforeEach(() => {
  localStorage.removeItem('eventsphere_wallet_ledger_v1');
  const date = new Date();
  date.setDate(date.getDate() + 2);
  const dateValue = date.toISOString().slice(0, 10);
  expoApi.get.mockResolvedValue({
    data: {
      id: eventId,
      organizerId: 'organizer-1',
      organizerName: 'Event Organizer',
      organizerWalletBalance: 0,
      title: 'Technology Expo',
      status: 'Published',
      date: dateValue,
      startTime: '09:00',
      location: 'Karachi',
      currency: 'PKR',
      ticketTypes: [
        { id: 'general-admission', name: 'General', price: 1000, capacity: 100 },
        { id: 'standard', name: 'Standard', price: 2000, capacity: 100 },
        { id: 'vip', name: 'VIP', price: 5000, capacity: 50 },
        { id: 'premium', name: 'Premium', price: 8000, capacity: 20 }
      ]
    }
  });
  bookingApi.getAvailability.mockResolvedValue({
    data: [
      { ticketTypeId: 'general-admission', available: 100 },
      { ticketTypeId: 'standard', available: 100 },
      { ticketTypeId: 'vip', available: 50 },
      { ticketTypeId: 'premium', available: 20 }
    ]
  });
  attendeeApi.getExpoExhibitors.mockResolvedValue({
    data: [{
      userId: 'exhibitor-1',
      company: 'Nova Exhibitions',
      walletBalance: 10000,
      booths: [{ id: 'booth-a01', number: 'A01', floorName: 'Ground Floor' }]
    }]
  });
  bookingApi.create.mockResolvedValue({
    data: { ...confirmedBooking, status: 'Pending Payment', paymentStatus: 'Pending', tickets: [] }
  });
  bookingApi.createDemoPayment.mockResolvedValue({ data: confirmedBooking });
  bookingApi.get.mockResolvedValue({ data: confirmedBooking });
});

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

test('completes PKR registration with a two-second simulated payment and tickets', async () => {
  render(
    <MemoryRouter
      initialEntries={[`/events/${eventId}/book`]}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <Routes>
        <Route path="/events/:eventId/book" element={<EventBookingPage />} />
      </Routes>
    </MemoryRouter>
  );

  expect(await screen.findByDisplayValue('Technology Expo')).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Phone number'), { target: { value: '+92 300 1234567' } });
  fireEvent.change(screen.getByLabelText('Ticket type'), { target: { value: 'standard' } });
  fireEvent.change(await screen.findByLabelText(/Exhibitor booth for the 90% revenue share/), { target: { value: 'exhibitor-1:booth-a01' } });
  fireEvent.change(screen.getByLabelText(/Number of tickets/), { target: { value: '2' } });
  expect(screen.getByText(/10% of the ticket total goes to the organizer/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /Review order/ }));

  await waitFor(() => expect(bookingApi.create).toHaveBeenCalledWith(expect.objectContaining({
    eventId,
    fullName: 'Jamie Rivera',
    email: 'jamie@example.com',
    phone: '+92 300 1234567',
    ticketTypeId: 'standard',
    quantity: 2
  })));
  expect(await screen.findByText(/Standard × 2/)).toBeInTheDocument();
  expect(screen.getAllByText(/4,000/).length).toBeGreaterThan(0);
  expect(screen.queryByLabelText(/card number|PIN|OTP/i)).not.toBeInTheDocument();

  jest.useFakeTimers();
  fireEvent.click(screen.getByRole('button', { name: /Pay with wallet/ }));
  expect(screen.getByRole('status')).toHaveTextContent('Processing demo payment');
  await act(async () => {
    jest.advanceTimersByTime(2000);
  });

  expect(bookingApi.createDemoPayment).toHaveBeenCalledWith('booking-1', { method: 'jazzcash' });
  expect(await screen.findByRole('heading', { name: 'Your digital passes are ready.' })).toBeInTheDocument();
  expect(screen.getByText('ESD-DEMO-1')).toBeInTheDocument();
  expect(screen.getByText('ES-DEMO-1')).toBeInTheDocument();
});
