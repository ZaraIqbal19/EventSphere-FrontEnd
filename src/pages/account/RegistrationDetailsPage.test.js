import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import RegistrationDetailsPage from './RegistrationDetailsPage';
import { bookingApi } from '../../api/bookingApi';
import { expoApi } from '../../api/expoApi';
import { walletLedger } from '../../api/walletLedger';

jest.mock('../../api/bookingApi', () => ({
  bookingApi: {
    get: jest.fn(),
    cancel: jest.fn()
  }
}));

jest.mock('../../api/expoApi', () => ({
  expoApi: { list: jest.fn() }
}));

const mockAttendee = {
  id: 'attendee-1',
  name: 'Jamie Rivera',
  email: 'jamie@example.com',
  role: 'attendee',
  walletBalance: 10000
};

jest.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ user: mockAttendee })
}));

jest.mock('../../mock-data/registrationFixtures', () => ({
  getDemoRegistrationFixture: () => null
}));
jest.mock('../../components/account/AccountNavigation', () => () => <nav>Account navigation</nav>);
jest.mock('../../components/common/PublicFooter', () => () => <footer>Footer</footer>);
jest.mock('../../components/common/PublicNav', () => () => <nav>EventSphere</nav>);
jest.mock('../../components/tickets/TicketPassTools', () => () => <div>Ticket tools</div>);

const booking = {
  id: 'booking-1',
  userId: 'attendee-1',
  eventId: 'expo-1',
  status: 'Confirmed',
  paymentStatus: 'Demo payment verified',
  isDemoPayment: true,
  eventTitle: 'Technology Expo',
  eventDate: '2027-03-15',
  eventLocation: 'Karachi',
  fullName: 'Jamie Rivera',
  email: 'jamie@example.com',
  ticketType: 'Standard',
  quantity: 1,
  totalAmount: 1000,
  currency: 'PKR',
  tickets: [{ ticketId: 'ES-DEMO-1', verificationToken: 'a'.repeat(64) }]
};

beforeEach(() => {
  localStorage.removeItem('eventsphere_wallet_ledger_v1');
  bookingApi.get.mockResolvedValue({ data: booking });
  bookingApi.cancel.mockResolvedValue({ data: { ...booking, status: 'Cancelled' } });
  expoApi.list.mockResolvedValue({
    data: [{ id: 'expo-1', title: 'Technology Expo', status: 'Published' }]
  });
  const purchase = walletLedger.reserveTransfer({
    reference: 'ticket:booking-1',
    type: 'ticket-purchase',
    description: 'Technology Expo ticket',
    debits: [{ account: mockAttendee, amount: 1000 }],
    credits: [
      { account: { id: 'organizer-1', name: 'Organizer', role: 'organizer', walletBalance: 0 }, amount: 100 },
      { account: { id: 'exhibitor-1', name: 'Exhibitor', role: 'exhibitor', walletBalance: 10000 }, amount: 900 }
    ]
  });
  walletLedger.commitTransfer(purchase.id);
});

afterEach(() => localStorage.removeItem('eventsphere_wallet_ledger_v1'));

test('cancels a demo ticket and refunds only the exhibitor share', async () => {
  render(
    <MemoryRouter
      initialEntries={['/account/registrations/booking-1']}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <Routes>
        <Route path="/account/registrations/:registrationId" element={<RegistrationDetailsPage />} />
      </Routes>
    </MemoryRouter>
  );

  expect(await screen.findByRole('heading', { name: 'Technology Expo' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Cancel registration' }));
  const dialog = screen.getByRole('dialog', { name: 'Cancel registration' });
  expect(within(dialog).getByText(/organizer’s 10% share is retained/i)).toBeInTheDocument();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel registration' }));

  await waitFor(() => expect(bookingApi.cancel).toHaveBeenCalledWith('booking-1'));
  expect(await screen.findByText(/90% exhibitor share refunded/i)).toBeInTheDocument();
  expect(walletLedger.snapshot(mockAttendee).balanceCents).toBe(990000);
  expect(walletLedger.snapshot({ id: 'organizer-1', role: 'organizer' }).balanceCents).toBe(10000);
  expect(walletLedger.snapshot({ id: 'exhibitor-1', role: 'exhibitor' }).balanceCents).toBe(1000000);
});
