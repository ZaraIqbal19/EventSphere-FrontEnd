import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { boothApi } from '../../api/boothApi';
import { walletLedger } from '../../api/walletLedger';
import { useAuth } from '../../context/AuthContext';
import { downloadDemoPaymentReceipt } from '../../utils/demoPaymentReceipt';
import ExhibitorPaymentHistory from './ExhibitorPaymentHistory';

jest.mock('../../context/AuthContext', () => ({
  useAuth: jest.fn()
}));

jest.mock('../../api/boothApi', () => ({
  boothApi: {
    getDemoPaymentHistory: jest.fn(),
    cancelDemoBooking: jest.fn(),
    refundDemoBooking: jest.fn()
  }
}));

jest.mock('../../utils/demoPaymentReceipt', () => ({
  downloadDemoPaymentReceipt: jest.fn()
}));

const pendingPayment = {
  id: 'payment-1',
  bookingId: 'booking-1',
  transactionId: 'DEMO-TXN-1',
  eventName: 'Tech Expo 2026',
  boothNumber: 'A01',
  floorName: 'Ground Floor',
  amount: 1200,
  paymentMethod: 'EventSphere Wallet (Demo)',
  status: 'Pending',
  createdAt: '2026-09-01T10:00:00.000Z',
  currency: 'PKR'
};

const mockUser = {
  id: 'exhibitor-1',
  name: 'Nova Exhibitions',
  role: 'exhibitor',
  walletBalance: 10000
};

beforeEach(() => {
  localStorage.removeItem('eventsphere_wallet_ledger_v1');
  useAuth.mockReturnValue({ user: mockUser });
});

afterEach(() => localStorage.removeItem('eventsphere_wallet_ledger_v1'));

test('shows demo payment records, receipt actions, and cancels pending booth holds', async () => {
  boothApi.getDemoPaymentHistory.mockResolvedValue({ data: [pendingPayment] });
  boothApi.cancelDemoBooking.mockResolvedValue({
    data: {
      payment: { ...pendingPayment, status: 'Failed', updatedAt: '2026-09-01T10:05:00.000Z' },
      booth: { id: 'booth-a01', status: 'Available' }
    }
  });
  render(<ExhibitorPaymentHistory />);

  const row = await screen.findByRole('row', { name: /DEMO-TXN-1.*Tech Expo 2026/ });
  expect(within(row).getByText('A01')).toBeInTheDocument();
  expect(within(row).getByText(/1,200/)).toBeInTheDocument();
  expect(within(row).getByText('Pending')).toBeInTheDocument();

  fireEvent.click(within(row).getByRole('button', { name: 'Download receipt for DEMO-TXN-1' }));
  expect(downloadDemoPaymentReceipt).toHaveBeenCalledWith(pendingPayment);
  fireEvent.click(within(row).getByRole('button', { name: 'Cancel pending' }));

  await waitFor(() => expect(within(row).getByText('Failed')).toBeInTheDocument());
  expect(boothApi.cancelDemoBooking).toHaveBeenCalledWith('booking-1');
});

test('refunds a successful booth payment and shows its bill', async () => {
  const organizer = { id: 'organizer-1', name: 'Organizer', role: 'organizer', walletBalance: 0 };
  const purchase = walletLedger.reserveTransfer({
    reference: 'booth:booking-2',
    type: 'booth-purchase',
    debits: [{ account: mockUser, amount: 1200 }],
    credits: [{ account: organizer, amount: 1200 }]
  });
  walletLedger.commitTransfer(purchase.id);
  const successfulPayment = {
    ...pendingPayment,
    id: 'payment-2',
    bookingId: 'booking-2',
    status: 'Successful'
  };
  boothApi.getDemoPaymentHistory.mockResolvedValue({ data: [successfulPayment] });
  boothApi.refundDemoBooking.mockResolvedValue({
    data: { payment: { ...successfulPayment, status: 'Refunded' } }
  });
  render(<ExhibitorPaymentHistory />);

  const row = await screen.findByRole('row', { name: /DEMO-TXN-1.*Tech Expo 2026/ });
  fireEvent.click(within(row).getByRole('button', { name: 'Cancel & refund' }));
  const dialog = screen.getByRole('dialog', { name: 'Cancel booth booking' });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel booking & refund' }));

  await waitFor(() => expect(within(row).getByText('Refunded')).toBeInTheDocument());
  expect(boothApi.refundDemoBooking).toHaveBeenCalledWith('booking-2', expect.any(String));
  expect(walletLedger.snapshot(mockUser).balanceCents).toBe(1000000);
  expect(walletLedger.snapshot(organizer).balanceCents).toBe(0);
  expect(screen.getByRole('region', { name: 'Wallet bill' })).toHaveTextContent('Completed');
});
