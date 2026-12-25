import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { boothApi } from '../../api/boothApi';
import { downloadDemoPaymentReceipt } from '../../utils/demoPaymentReceipt';
import ExhibitorPaymentHistory from './ExhibitorPaymentHistory';

jest.mock('../../api/boothApi', () => ({
  boothApi: {
    getDemoPaymentHistory: jest.fn(),
    cancelDemoBooking: jest.fn()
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
  paymentMethod: 'Credit Card (Demo)',
  status: 'Pending',
  createdAt: '2026-09-01T10:00:00.000Z',
  currency: 'USD'
};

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
  expect(within(row).getByText('$1,200.00')).toBeInTheDocument();
  expect(within(row).getByText('Pending')).toBeInTheDocument();

  fireEvent.click(within(row).getByRole('button', { name: 'Download receipt for DEMO-TXN-1' }));
  expect(downloadDemoPaymentReceipt).toHaveBeenCalledWith(pendingPayment);
  fireEvent.click(within(row).getByRole('button', { name: 'Cancel pending' }));

  await waitFor(() => expect(within(row).getByText('Failed')).toBeInTheDocument());
  expect(boothApi.cancelDemoBooking).toHaveBeenCalledWith('booking-1');
});
