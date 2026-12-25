import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import EventBookingPage from './EventBookingPage';
import { bookingApi } from '../api/bookingApi';
import { expoApi } from '../api/expoApi';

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

jest.mock('../context/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'attendee-1', name: 'Jamie Rivera', email: 'jamie@example.com' } })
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
  const date = new Date();
  date.setDate(date.getDate() + 2);
  const dateValue = date.toISOString().slice(0, 10);
  expoApi.get.mockResolvedValue({
    data: {
      id: eventId,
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
  fireEvent.change(screen.getByLabelText(/Number of tickets/), { target: { value: '2' } });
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
  expect(screen.getByRole('radio', { name: /JazzCash/ })).toBeInTheDocument();
  expect(screen.getByRole('radio', { name: /EasyPaisa/ })).toBeInTheDocument();
  expect(screen.getByRole('radio', { name: /Debit\/Credit Card/ })).toBeInTheDocument();
  expect(screen.getByRole('radio', { name: /Bank Transfer/ })).toBeInTheDocument();
  expect(screen.queryByLabelText(/card number|PIN|OTP/i)).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole('radio', { name: /EasyPaisa/ }));
  jest.useFakeTimers();
  fireEvent.click(screen.getByRole('button', { name: /Pay now/ }));
  expect(screen.getByRole('status')).toHaveTextContent('Processing demo payment');
  await act(async () => {
    jest.advanceTimersByTime(2000);
  });

  expect(bookingApi.createDemoPayment).toHaveBeenCalledWith('booking-1', { method: 'easypaisa' });
  expect(await screen.findByRole('heading', { name: 'Your digital passes are ready.' })).toBeInTheDocument();
  expect(screen.getByText('ESD-DEMO-1')).toBeInTheDocument();
  expect(screen.getByText('ES-DEMO-1')).toBeInTheDocument();
});
