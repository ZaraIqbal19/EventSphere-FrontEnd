import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { BoothFloorProvider } from '../../context/BoothFloorContext';
import { useAuth } from '../../context/AuthContext';
import { boothApi } from '../../api/boothApi';
import { exhibitorApi } from '../../api/exhibitorApi';
import { floorApi } from '../../api/floorApi';
import { walletLedger } from '../../api/walletLedger';
import BoothManagement from './BoothManagement';

jest.mock('../../context/AuthContext', () => ({ useAuth: jest.fn() }));
jest.mock('../../utils/demoPaymentReceipt', () => ({
  downloadDemoPaymentReceipt: jest.fn()
}));
jest.mock('../../api/boothApi', () => ({
  boothApi: {
    getAll: jest.fn().mockResolvedValue({ data: [] }),
    getForFloor: jest.fn().mockResolvedValue({ data: null }),
    getBoothFromFloor: jest.fn().mockResolvedValue({ data: null }),
    updateBooth: jest.fn().mockResolvedValue({ data: { id: 'booth-created' } }),
    deleteBooth: jest.fn().mockResolvedValue({ data: { deleted: true } }),
    createInFloor: jest.fn().mockResolvedValue({ data: { id: 'booth-created' } }),
    createMultipleInFloor: jest.fn().mockImplementation((_floorId, booths) => Promise.resolve({
      data: booths.map((booth, index) => ({ ...booth, id: `bulk-${index}` }))
    })),
    allocate: jest.fn().mockResolvedValue({ data: { Message: 'Booth allocated.' } }),
    allocateMultiple: jest.fn().mockResolvedValue({ data: { Message: 'Booths allocated.' } }),
    beginDemoBooking: jest.fn(),
    payDemoBooking: jest.fn(),
    cancelDemoBooking: jest.fn()
  }
}));

jest.mock('../../api/exhibitorApi', () => ({
  exhibitorApi: {
    getRegistered: jest.fn().mockResolvedValue({
      data: [{ id: 'x1', company: 'Nova Exhibitions', status: 'Approved' }]
    }),
    getMyApplication: jest.fn().mockResolvedValue({
      data: { id: 'x1', company: 'Nova Exhibitions', status: 'Approved' }
    }),
    getPublishedExpos: jest.fn().mockResolvedValue({ data: [] }),
    getMyExpoApplications: jest.fn().mockResolvedValue({ data: [] }),
    getAvailableExhibitorBooths: jest.fn().mockResolvedValue({
      data: { expo: null, floorPlan: null, booths: [] }
    }),
    getMyAssignedBooths: jest.fn().mockResolvedValue({ data: [] }),
    selectExhibitorBooth: jest.fn().mockResolvedValue({ data: { Message: 'Booth reserved' } }),
    updateExhibitorBooth: jest.fn().mockResolvedValue({ data: { Message: 'Updated' } })
  }
}));

jest.mock('../../api/floorApi', () => ({
  floorApi: {
    list: jest.fn(),
    get: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    remove: jest.fn()
  }
}));

beforeEach(() => {
<<<<<<< HEAD
  exhibitorApi.getPublishedExpos.mockResolvedValue({ data: [] });
  exhibitorApi.getMyExpoApplications.mockResolvedValue({ data: [] });
  exhibitorApi.getAvailableExhibitorBooths.mockResolvedValue({
    data: { expo: null, floorPlan: null, booths: [] }
  });
  exhibitorApi.getMyAssignedBooths.mockResolvedValue({ data: [] });
  exhibitorApi.selectExhibitorBooth.mockResolvedValue({ data: { Message: 'Booth reserved' } });
  exhibitorApi.updateExhibitorBooth.mockResolvedValue({ data: { Message: 'Updated' } });
});

function renderBoothManagement(role, notify = jest.fn(), exhibitorStatus = 'Approved', exhibitorView = 'demo') {
=======
  localStorage.removeItem('eventsphere_wallet_ledger_v1');
});

const exhibitorUser = {
  id: 'u2',
  name: 'Demo Contact',
  company: 'Nova Exhibitions',
  role: 'exhibitor',
  walletBalance: 10000
};

function renderBoothManagement(role, notify = jest.fn(), exhibitorStatus = 'Approved') {
>>>>>>> 8f26f625b7f1d3d289ccce9e3c38ee86ff7801c4
  useAuth.mockReturnValue({
    user: exhibitorUser
  });
  if (role === 'exhibitor') {
    exhibitorApi.getMyApplication.mockResolvedValue({
      data: { id: 'x1', company: 'Nova Exhibitions', status: exhibitorStatus }
    });
  }
  render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <BoothFloorProvider>
        <BoothManagement role={role} notify={notify} />
      </BoothFloorProvider>
    </MemoryRouter>
  );
  if (role === 'exhibitor' && exhibitorView === 'demo') {
    fireEvent.click(screen.getByRole('tab', { name: 'Demo booking preview' }));
  }
  return notify;
}

test('organizer can add a floor and add a booth to it', async () => {
  const notify = renderBoothManagement('organizer');
  boothApi.createInFloor.mockResolvedValue({ data: { id: 'booth-created' } });
  floorApi.create.mockResolvedValue({
    data: { id: 'floor-created', name: 'Third Floor', number: 0, description: '', expoId: '', maxBooths: 30 }
  });

  fireEvent.click(screen.getByRole('button', { name: 'Add Floor' }));
  const floorDialog = screen.getByRole('dialog', { name: 'Add a floor' });
  fireEvent.change(within(floorDialog).getByLabelText('Floor name'), { target: { value: 'Third Floor' } });
  expect(within(floorDialog).queryByLabelText('Floor number')).not.toBeInTheDocument();
  expect(within(floorDialog).queryByLabelText('Select event / expo')).not.toBeInTheDocument();
  fireEvent.click(within(floorDialog).getByRole('button', { name: 'Add Floor' }));

  expect(await screen.findByRole('tab', { name: /Third Floor/ })).toBeInTheDocument();
  expect(floorApi.create).toHaveBeenCalledWith({ name: 'Third Floor', description: '' });
  fireEvent.click(screen.getByRole('tab', { name: /Third Floor/ }));
  fireEvent.click(within(screen.getByRole('tabpanel')).getByRole('button', { name: 'Add Booth' }));
  const boothDialog = screen.getByRole('dialog', { name: 'Add a booth' });
  fireEvent.change(within(boothDialog).getByLabelText('Booth number'), { target: { value: 'T01' } });
  fireEvent.change(within(boothDialog).getByLabelText('Booth size'), { target: { value: '3m × 3m' } });
  expect(within(boothDialog).queryByLabelText(/price/i)).not.toBeInTheDocument();
  fireEvent.change(within(boothDialog).getByLabelText(/Notes/), { target: { value: '  near entrance  ' } });
  fireEvent.click(within(boothDialog).getByRole('button', { name: 'Add Booth' }));

  await waitFor(() => expect(screen.getByText('T01')).toBeInTheDocument());
  expect(screen.queryByText('$1,500')).not.toBeInTheDocument();
  expect(boothApi.createInFloor).toHaveBeenCalledWith('floor-created', expect.objectContaining({
    number: 'T01',
    status: 'Available',
    exhibitor: '',
    notes: 'near entrance'
  }));
  expect(boothApi.createInFloor.mock.calls[0][1]).not.toHaveProperty('price');
  expect(notify).toHaveBeenCalledWith('Booth T01 added to Third Floor.');
});

test('organizer edits booth details through the selected-floor API', async () => {
  const notify = renderBoothManagement('organizer');
  boothApi.getBoothFromFloor.mockResolvedValue({
    data: {
      id: 'booth-a01',
      floorId: 'floor-ground',
      number: 'A01',
      size: '3m × 3m',
      price: 1200,
      status: 'Available',
      notes: ''
    }
  });
  boothApi.updateBooth.mockResolvedValue({
    data: {
      id: 'booth-a01',
      floorId: 'floor-ground',
      number: 'A01',
      size: '3m × 3m',
      price: 1500,
      status: 'Available',
      notes: 'Updated note'
    }
  });

  fireEvent.click(screen.getByRole('button', { name: 'View booth A01' }));
  const details = await screen.findByRole('dialog', { name: 'Booth A01' });
  expect(within(details).queryByRole('button', { name: 'Assign booth' })).not.toBeInTheDocument();
  fireEvent.click(within(details).getByRole('button', { name: 'Edit booth' }));

  const editDialog = screen.getByRole('dialog', { name: 'Edit booth' });
  expect(within(editDialog).queryByLabelText(/price/i)).not.toBeInTheDocument();
  fireEvent.change(within(editDialog).getByLabelText(/Notes/), { target: { value: ' Updated note ' } });
  fireEvent.click(within(editDialog).getByRole('button', { name: 'Save changes' }));

  await waitFor(() => expect(boothApi.updateBooth).toHaveBeenCalledWith('floor-ground', 'booth-a01', {
    number: 'A01',
    size: '3m × 3m',
    notes: 'Updated note'
  }));
  expect(notify).toHaveBeenCalledWith('Booth A01 updated successfully.');
});

test('opens booth details from the card even if the detail request fails', async () => {
  const notify = renderBoothManagement('organizer');
  boothApi.getBoothFromFloor.mockRejectedValue(new Error('Details could not be loaded.'));

  fireEvent.click(screen.getByRole('button', { name: 'View booth A01' }));

  const details = await screen.findByRole('dialog', { name: 'Booth A01' });
  expect(within(details).getByDisplayValue('Available')).toBeInTheDocument();
  await waitFor(() => expect(notify).toHaveBeenCalledWith('Details could not be loaded.'));
});

test('organizer allocates one booth to an expo with a PKR price', async () => {
  const notify = renderBoothManagement('organizer');

  fireEvent.click(screen.getByRole('button', { name: 'View booth A01' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Allocate to Expo' }));
  const dialog = await screen.findByRole('dialog', { name: 'Allocate booth A01' });
  expect(within(dialog).queryByRole('option', { name: 'Global Business Summit' })).not.toBeInTheDocument();
  fireEvent.change(within(dialog).getByLabelText('Expo'), { target: { value: 'e1' } });
  fireEvent.change(within(dialog).getByLabelText('Price for booth A01 (PKR)'), { target: { value: '25000' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Allocate booth' }));

  await waitFor(() => expect(boothApi.allocate).toHaveBeenCalledWith('e1', 'booth-a01', 25000));
  expect(notify).toHaveBeenCalledWith(expect.stringContaining('PKR'));
});

test('organizer allocates multiple selected booths with per-booth PKR prices', async () => {
  const notify = renderBoothManagement('organizer');

  fireEvent.click(screen.getByRole('button', { name: 'Select booths to allocate' }));
  fireEvent.click(screen.getByLabelText('Select booth A01 for allocation'));
  fireEvent.click(screen.getByLabelText('Select booth A05 for allocation'));
  fireEvent.click(screen.getByRole('button', { name: 'Allocate selected (2)' }));

  const dialog = await screen.findByRole('dialog', { name: 'Allocate 2 booths' });
  fireEvent.change(within(dialog).getByLabelText('Expo'), { target: { value: 'e3' } });
  fireEvent.change(within(dialog).getByLabelText('Price for booth A01 (PKR)'), { target: { value: '25000' } });
  fireEvent.change(within(dialog).getByLabelText('Price for booth A05 (PKR)'), { target: { value: '35000' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Allocate 2 booths' }));

  await waitFor(() => expect(boothApi.allocateMultiple).toHaveBeenCalledWith(
    'e3',
    ['booth-a01', 'booth-a05'],
    [25000, 35000]
  ));
  expect(notify).toHaveBeenCalledWith(expect.stringContaining('PKR'));
});

test('organizer can add multiple sequential booths and duplicate numbers are blocked', async () => {
  const notify = renderBoothManagement('organizer');
  boothApi.createMultipleInFloor.mockClear();
  boothApi.createMultipleInFloor.mockImplementation((_floorId, booths) => Promise.resolve({
    data: booths.map((booth, index) => ({ ...booth, id: `bulk-${index}` }))
  }));

  fireEvent.click(screen.getByRole('button', { name: 'Add Multiple Booths' }));
  const dialog = screen.getByRole('dialog', { name: 'Add multiple booths' });
  expect(within(dialog).queryByLabelText(/price/i)).not.toBeInTheDocument();
  fireEvent.change(within(dialog).getByLabelText('Number of booths'), { target: { value: '2' } });
  fireEvent.change(within(dialog).getByLabelText('Booth prefix'), { target: { value: 'A' } });
  fireEvent.change(within(dialog).getByLabelText('Starting number'), { target: { value: '5' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Add booths' }));

  expect(notify).toHaveBeenCalledWith('One or more generated booth numbers already exist on this floor.');
  expect(boothApi.createMultipleInFloor).not.toHaveBeenCalled();

  fireEvent.change(within(dialog).getByLabelText('Booth prefix'), { target: { value: 'Z' } });
  fireEvent.change(within(dialog).getByLabelText('Starting number'), { target: { value: '7' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Add booths' }));

  expect(await screen.findByText('Z07')).toBeInTheDocument();
  expect(screen.getByText('Z08')).toBeInTheDocument();
  expect(boothApi.createMultipleInFloor).toHaveBeenCalledWith('floor-ground', expect.arrayContaining([
    expect.objectContaining({ number: 'Z07', status: 'Available' }),
    expect.objectContaining({ number: 'Z08', status: 'Available' })
  ]));
  boothApi.createMultipleInFloor.mock.calls[0][1].forEach(booth => {
    expect(booth).not.toHaveProperty('price');
  });
  expect(notify).toHaveBeenCalledWith('2 booths added to Ground Floor.');
});

test('demo booking preview remains available without exposing organizer floor controls', async () => {
  renderBoothManagement('exhibitor');

  await waitFor(() => expect(screen.getByRole('button', { name: /A01, Available/ })).toBeEnabled());
  expect(screen.getByRole('button', { name: /A02, Reserved/ })).toBeDisabled();
  expect(screen.queryByRole('button', { name: 'Add Floor' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Edit .*Floor/ })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Delete .*Floor/ })).not.toBeInTheDocument();
});

test('exhibitor selects a live booth only after an approved application', async () => {
  const notify = jest.fn();
  exhibitorApi.getPublishedExpos.mockResolvedValue({
    data: [{ id: 'expo-1', title: 'Design Week', status: 'Published', location: 'Lahore' }]
  });
  exhibitorApi.getMyExpoApplications.mockResolvedValue({
    data: [{ id: 'application-1', expoId: 'expo-1', title: 'Design Week', status: 'approved' }]
  });
  exhibitorApi.getAvailableExhibitorBooths.mockResolvedValue({
    data: {
      expo: { id: 'expo-1', title: 'Design Week' },
      floorPlan: { width: 500 },
      booths: [{ id: 'booth-1', expoId: 'expo-1', number: 'A12', size: '3m x 3m', price: 2500 }]
    }
  });
  renderBoothManagement('exhibitor', notify, 'Approved', 'live');

  fireEvent.click(await screen.findByRole('button', { name: 'Select booth' }));

  await waitFor(() => expect(exhibitorApi.selectExhibitorBooth).toHaveBeenCalledWith('booth-1'));
  expect(notify).toHaveBeenCalledWith('Booth A12 selected.');
  expect(exhibitorApi.getAvailableExhibitorBooths).toHaveBeenCalledWith('expo-1');
});

test('exhibitor updates only assigned booth display information', async () => {
  exhibitorApi.getPublishedExpos.mockResolvedValue({
    data: [{ id: 'expo-1', title: 'Design Week', status: 'Published' }]
  });
  exhibitorApi.getMyExpoApplications.mockResolvedValue({
    data: [{ id: 'application-1', expoId: 'expo-1', title: 'Design Week', status: 'approved' }]
  });
  exhibitorApi.getMyAssignedBooths.mockResolvedValue({
    data: [{
      id: 'booth-1',
      expoId: 'expo-1',
      expoTitle: 'Design Week',
      number: 'A12',
      size: '3m x 3m',
      price: 2500,
      display: { title: 'Northstar' }
    }]
  });
  renderBoothManagement('exhibitor', jest.fn(), 'Approved', 'live');

  fireEvent.click(await screen.findByRole('button', { name: 'Edit display information' }));
  const dialog = screen.getByRole('dialog', { name: 'Booth A12 display information' });
  fireEvent.change(within(dialog).getByLabelText('Display title'), { target: { value: 'Northstar Events' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Save display information' }));

  await waitFor(() => expect(exhibitorApi.updateExhibitorBooth).toHaveBeenCalledWith('booth-1', {
    title: 'Northstar Events'
  }));
});

test('approved exhibitor can complete a successful demo booth payment', async () => {
  exhibitorApi.getMyApplication.mockResolvedValue({
    data: { id: 'x1', company: 'Nova Exhibitions', status: 'Approved' }
  });
  const notify = renderBoothManagement('exhibitor');
  boothApi.beginDemoBooking.mockResolvedValue({
    data: {
      payment: {
        id: 'payment-1',
        bookingId: 'demo-booking-1',
        transactionId: 'DEMO-TXN-1',
        eventId: 'e1',
        eventName: 'Tech Expo 2026',
        boothId: 'booth-a01',
        boothNumber: 'A01',
        floorName: 'Ground Floor',
        amount: 1200,
        status: 'Pending'
      },
      booth: {
        id: 'booth-a01',
        floorId: 'floor-ground',
        number: 'A01',
        size: '3m × 3m',
        price: 1200,
        status: 'Reserved',
        exhibitor: 'Nova Exhibitions'
      }
    }
  });
  boothApi.payDemoBooking.mockResolvedValue({
    data: {
      payment: {
        id: 'payment-1',
        bookingId: 'demo-booking-1',
        transactionId: 'DEMO-TXN-1',
        eventId: 'e1',
        eventName: 'Tech Expo 2026',
        boothId: 'booth-a01',
        boothNumber: 'A01',
        floorName: 'Ground Floor',
        amount: 1200,
        status: 'Successful',
        paymentMethod: 'EventSphere Wallet (Demo)'
      },
      booth: {
        id: 'booth-a01',
        floorId: 'floor-ground',
        number: 'A01',
        size: '3m × 3m',
        price: 1200,
        status: 'Booked',
        exhibitor: 'Nova Exhibitions'
      }
    }
  });

  await waitFor(() => expect(screen.getByRole('button', { name: /A01, Available/ })).toBeEnabled());
  expect(screen.getByRole('button', { name: /A02, Reserved/ })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: /A01, Available/ }));
  const summary = screen.getByRole('dialog', { name: /Booking summary/ });
  expect(within(summary).getByText('Tech Expo 2026')).toBeInTheDocument();
  expect(within(summary).getAllByText(/1,200/)).toHaveLength(2);
  fireEvent.click(within(summary).getByRole('button', { name: 'Continue with wallet' }));

  const payment = await screen.findByRole('dialog', { name: /EventSphere wallet/ });
  expect(within(payment).getByText(/no real money moves/i)).toBeInTheDocument();
  fireEvent.click(within(payment).getByRole('button', { name: 'Pay from wallet' }));

  expect(await screen.findByText(/demo payment is successful/i)).toBeInTheDocument();
  expect(boothApi.beginDemoBooking).toHaveBeenCalledWith('floor-ground', 'booth-a01');
  expect(boothApi.payDemoBooking).toHaveBeenCalledWith('demo-booking-1', expect.objectContaining({
    paymentMethod: 'EventSphere Wallet (Demo)',
    outcome: 'Successful',
    walletTransactionId: expect.any(String)
  }));
  expect(walletLedger.snapshot({
    id: 'u2',
    role: 'exhibitor',
    walletBalance: 10000
  }).balanceCents).toBe(880000);
  expect(screen.getByRole('button', { name: /A01, Booked/ })).toBeDisabled();
  expect(notify).toHaveBeenCalledWith('Demo payment successful. Booth A01 is booked.');
});

test('unapproved exhibitor cannot start a booth booking', async () => {
  renderBoothManagement('exhibitor', jest.fn(), 'Pending');

  expect(await screen.findByText(/pending organizer approval/i)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /A01, Available/ })).toBeDisabled();
});
