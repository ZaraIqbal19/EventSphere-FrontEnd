import { walletLedger } from './walletLedger';

const attendee = { id: 'attendee-1', name: 'Attendee', role: 'attendee', walletBalance: 10000 };
const organizer = { id: 'organizer-1', name: 'Organizer', role: 'organizer', walletBalance: 0 };
const exhibitor = { id: 'exhibitor-1', name: 'Exhibitor', role: 'exhibitor', walletBalance: 10000 };

beforeEach(() => localStorage.clear());

test('reserves a split ticket charge, blocks overspending, then settles both credits once', () => {
  const transaction = walletLedger.reserveTransfer({
    reference: 'ticket:booking-1',
    type: 'ticket-purchase',
    description: 'Event ticket',
    debits: [{ account: attendee, amount: 1000 }],
    credits: [
      { account: organizer, amount: 100 },
      { account: exhibitor, amount: 900 }
    ],
    metadata: { eventName: 'Tech Expo' }
  });

  expect(walletLedger.snapshot(attendee).availableCents).toBe(900000);
  expect(() => walletLedger.reserveTransfer({
    reference: 'ticket:booking-2',
    type: 'ticket-purchase',
    debits: [{ account: attendee, amount: 9100 }],
    credits: [{ account: organizer, amount: 9100 }]
  })).toThrow('Insufficient wallet balance.');

  walletLedger.commitTransfer(transaction.id);
  expect(walletLedger.snapshot(attendee).balanceCents).toBe(900000);
  expect(walletLedger.snapshot(organizer).balanceCents).toBe(10000);
  expect(walletLedger.snapshot(exhibitor).balanceCents).toBe(1090000);
  expect(walletLedger.commitTransfer(transaction.id).id).toBe(transaction.id);
  expect(walletLedger.snapshot(exhibitor).balanceCents).toBe(1090000);
});

test('returns only the exhibitor share to the attendee when a ticket is cancelled', () => {
  const purchase = walletLedger.reserveTransfer({
    reference: 'ticket:booking-2',
    type: 'ticket-purchase',
    debits: [{ account: attendee, amount: 1000 }],
    credits: [
      { account: organizer, amount: 100 },
      { account: exhibitor, amount: 900 }
    ]
  });
  walletLedger.commitTransfer(purchase.id);

  const refund = walletLedger.reserveRefund({
    reference: 'ticket-refund:booking-2',
    originalReference: 'ticket:booking-2',
    type: 'ticket-refund',
    source: exhibitor,
    destination: attendee,
    amount: 900,
    description: 'Cancelled ticket'
  });
  walletLedger.commitTransfer(refund.id);

  expect(walletLedger.snapshot(attendee).balanceCents).toBe(990000);
  expect(walletLedger.snapshot(organizer).balanceCents).toBe(10000);
  expect(walletLedger.snapshot(exhibitor).balanceCents).toBe(1000000);
  expect(walletLedger.reserveRefund({
    reference: 'ticket-refund:booking-2',
    originalReference: 'ticket:booking-2',
    type: 'ticket-refund',
    source: exhibitor,
    destination: attendee,
    amount: 900
  }).id).toBe(refund.id);
});

test('releases an unsuccessful reservation without changing balances', () => {
  const transaction = walletLedger.reserveTransfer({
    reference: 'booth:booking-1',
    type: 'booth-purchase',
    debits: [{ account: exhibitor, amount: 2500 }],
    credits: [{ account: organizer, amount: 2500 }]
  });

  walletLedger.releaseTransfer(transaction.id, 'Failed');

  expect(walletLedger.snapshot(exhibitor).balanceCents).toBe(1000000);
  expect(walletLedger.snapshot(organizer).balanceCents).toBe(0);
  expect(walletLedger.getTransaction(transaction.id).status).toBe('Failed');
});
