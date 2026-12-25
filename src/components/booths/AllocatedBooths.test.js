import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { boothApi } from '../../api/boothApi';
import AllocatedBooths from './AllocatedBooths';

jest.mock('../../api/boothApi', () => ({
  boothApi: {
    getAllocated: jest.fn(),
    getAllocatedForExpo: jest.fn(),
    getAllocatedBooth: jest.fn(),
    updateAllocatedBooth: jest.fn(),
    deleteAllocatedBooth: jest.fn()
  }
}));

const allocations = [
  {
    id: 'allocation-1',
    expoId: 'expo-1',
    expoTitle: 'Tech Expo',
    boothId: 'booth-1',
    boothNumber: 'A01',
    boothSize: '3m x 3m',
    floorName: 'Ground Floor',
    price: 25000,
    status: 'Available',
    notes: 'Corner booth',
    allocatedAt: '2026-12-20T08:30:00.000Z',
    updatedAt: '2026-12-20T08:30:00.000Z'
  },
  {
    id: 'allocation-2',
    expoId: 'expo-2',
    expoTitle: 'Design Expo',
    boothId: 'booth-2',
    boothNumber: 'B02',
    boothSize: '4m x 4m',
    floorName: 'Upper Floor',
    price: 35000,
    status: 'Available',
    notes: '',
    allocatedAt: '2026-12-21T08:30:00.000Z',
    updatedAt: '2026-12-21T08:30:00.000Z'
  }
];

const notify = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  boothApi.getAllocated.mockResolvedValue({ data: allocations });
  boothApi.getAllocatedForExpo.mockResolvedValue({ data: [allocations[1]] });
  boothApi.getAllocatedBooth.mockResolvedValue({ data: allocations[0] });
  boothApi.updateAllocatedBooth.mockResolvedValue({
    data: { ...allocations[0], notes: 'Updated note' }
  });
  boothApi.deleteAllocatedBooth.mockResolvedValue({ data: { Message: 'Removed' } });
});

test('filters allocations by expo using the organizer expo-specific endpoint', async () => {
  render(<AllocatedBooths notify={notify} />);

  expect(await screen.findByRole('row', { name: /Tech Expo.*A01/ })).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Filter allocated booths by expo'), {
    target: { value: 'expo-2' }
  });

  expect(await screen.findByRole('row', { name: /Design Expo.*B02/ })).toBeInTheDocument();
  expect(boothApi.getAllocatedForExpo).toHaveBeenCalledWith('expo-2');
  expect(screen.queryByRole('row', { name: /Tech Expo.*A01/ })).not.toBeInTheDocument();
});

test('opens allocation details, updates notes, and removes the allocation', async () => {
  render(<AllocatedBooths notify={notify} />);

  fireEvent.click(await screen.findByRole('button', { name: 'View allocation for booth A01' }));
  const details = await screen.findByRole('dialog', { name: 'Booth A01' });
  expect(boothApi.getAllocatedBooth).toHaveBeenCalledWith('expo-1', 'booth-1');
  expect(within(details).getByText('Tech Expo')).toBeInTheDocument();
  expect(within(details).getByText(/PKR\s*25,000/)).toBeInTheDocument();

  await waitFor(() => expect(within(details).getByRole('button', { name: 'Edit notes' })).toBeEnabled());
  fireEvent.click(within(details).getByRole('button', { name: 'Edit notes' }));
  fireEvent.change(within(details).getByLabelText('Allocation notes'), {
    target: { value: 'Updated note' }
  });
  fireEvent.click(within(details).getByRole('button', { name: 'Save notes' }));

  await waitFor(() => expect(boothApi.updateAllocatedBooth).toHaveBeenCalledWith(
    'expo-1',
    'booth-1',
    { notes: 'Updated note' }
  ));
  expect(notify).toHaveBeenCalledWith('Booth allocation notes updated.');

  await waitFor(() => expect(within(details).getByRole('button', { name: 'Remove allocation' })).toBeEnabled());
  fireEvent.click(within(details).getByRole('button', { name: 'Remove allocation' }));
  const confirmation = await screen.findByRole('dialog', { name: 'Remove booth allocation' });
  fireEvent.click(within(confirmation).getByRole('button', { name: 'Remove allocation' }));

  await waitFor(() => expect(boothApi.deleteAllocatedBooth).toHaveBeenCalledWith('expo-1', 'booth-1'));
  await waitFor(() => expect(screen.queryByRole('row', { name: /Tech Expo.*A01/ })).not.toBeInTheDocument());
  expect(screen.getByRole('row', { name: /Design Expo.*B02/ })).toBeInTheDocument();
  expect(notify).toHaveBeenCalledWith(
    'Booth allocation removed. The original booth remains available on its floor.'
  );
});
