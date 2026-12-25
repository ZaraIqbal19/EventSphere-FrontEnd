import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { floorApi } from '../../api/floorApi';
import { BoothFloorProvider } from '../../context/BoothFloorContext';
import FloorManagement from './FloorManagement';

jest.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ user: { role: 'organizer', name: 'Test Organizer' } })
}));
jest.mock('../../api/floorApi', () => ({
  floorApi: {
    get: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    remove: jest.fn()
  }
}));

const notify = jest.fn();

const renderPage = () => render(
  <BoothFloorProvider>
    <FloorManagement notify={notify} />
  </BoothFloorProvider>
);

beforeEach(() => {
  jest.clearAllMocks();
  floorApi.get.mockResolvedValue({
    data: {
      id: 'floor-ground',
      name: 'Ground Floor',
      number: 0,
      description: 'Main exhibition hall',
      expoId: 'e1',
      maxBooths: 30,
      boothCount: 0
    }
  });
  floorApi.create.mockResolvedValue({
    data: {
      id: 'floor-new',
      name: 'Upper Hall',
      description: 'New exhibition area',
      maxBooths: 30,
      boothCount: 0,
      createdBy: 'organizer-1',
      createdAt: '2026-12-20T08:30:00.000Z',
      updatedAt: '2026-12-21T09:45:00.000Z'
    }
  });
  floorApi.update.mockResolvedValue({
    data: { id: 'floor-ground', name: 'Ground Floor', number: 0, maxBooths: 20 }
  });
  floorApi.remove.mockResolvedValue({ data: { Message: 'Deleted' } });
});

test('creates a floor using only its name and description', async () => {
  renderPage();

  fireEvent.click(screen.getByRole('button', { name: 'Create floor' }));
  fireEvent.change(screen.getByLabelText('Floor name'), { target: { value: 'Upper Hall' } });
  fireEvent.change(screen.getByLabelText(/Description/), { target: { value: 'New exhibition area' } });
  const dialog = screen.getByRole('dialog', { name: 'Create floor' });
  expect(within(dialog).queryByLabelText('Floor number')).not.toBeInTheDocument();
  expect(within(dialog).queryByLabelText(/Expo/)).not.toBeInTheDocument();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Create floor' }));

  await waitFor(() => expect(floorApi.create).toHaveBeenCalledWith({
    name: 'Upper Hall',
    description: 'New exhibition area'
  }));
  const floorRow = await screen.findByRole('row', { name: /Upper Hall/ });
  expect(within(floorRow).getByText('Test Organizer')).toBeInTheDocument();
  expect(within(floorRow).queryByText('organizer-1')).not.toBeInTheDocument();
  expect(within(floorRow).getByText(new Date('2026-12-20T08:30:00.000Z').toLocaleString())).toBeInTheDocument();
  expect(within(floorRow).getByText(new Date('2026-12-21T09:45:00.000Z').toLocaleString())).toBeInTheDocument();
  expect(within(floorRow).getByText('30')).toBeInTheDocument();
  expect(within(floorRow).getByText('0')).toBeInTheDocument();
  expect(screen.getByRole('columnheader', { name: 'Currently Allocated Booth Count' })).toBeInTheDocument();
  expect(notify).toHaveBeenCalledWith('Floor created successfully.');
});

test('loads floor details and saves the edited booth capacity', async () => {
  renderPage();

  fireEvent.click(screen.getByRole('button', { name: 'Edit Ground Floor' }));
  expect(await screen.findByLabelText('Maximum booth capacity')).toHaveValue(30);
  fireEvent.change(screen.getByLabelText('Maximum booth capacity'), { target: { value: '20' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

  await waitFor(() => expect(floorApi.update).toHaveBeenCalledWith(
    'floor-ground',
    expect.objectContaining({
      name: 'Ground Floor',
      number: 0,
      description: 'Main exhibition hall',
      expoId: 'e1',
      maxBooths: 20
    })
  ));
  expect(notify).toHaveBeenCalledWith('Floor updated successfully.');
});

test('shows the backend error when a floor with booths cannot be deleted', async () => {
  floorApi.remove.mockRejectedValue(new Error('Delete booths before deleting this floor.'));
  renderPage();

  fireEvent.click(screen.getByRole('button', { name: 'Delete Ground Floor' }));
  const dialog = screen.getByRole('dialog', { name: 'Delete floor?' });
  expect(within(dialog).getByText(/Floors with booths cannot be deleted/)).toBeInTheDocument();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Delete floor' }));

  await waitFor(() => expect(notify).toHaveBeenCalledWith('Delete booths before deleting this floor.'));
  expect(screen.getByText('Ground Floor')).toBeInTheDocument();
});
