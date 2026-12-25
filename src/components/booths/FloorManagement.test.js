import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { expoApi } from '../../api/expoApi';
import { floorApi } from '../../api/floorApi';
import { BoothFloorProvider } from '../../context/BoothFloorContext';
import FloorManagement from './FloorManagement';

jest.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ user: { role: 'organizer' } })
}));
jest.mock('../../api/expoApi', () => ({
  expoApi: { listManaged: jest.fn() }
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
  expoApi.listManaged.mockResolvedValue({
    data: [{ id: 'e1', title: 'Spring Expo' }]
  });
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
    data: { id: 'floor-new', name: 'Upper Hall', number: 2, maxBooths: 30 }
  });
  floorApi.update.mockResolvedValue({
    data: { id: 'floor-ground', name: 'Ground Floor', number: 0, maxBooths: 20 }
  });
  floorApi.remove.mockResolvedValue({ data: { Message: 'Deleted' } });
});

test('creates a floor through the shared floor context', async () => {
  renderPage();

  fireEvent.click(screen.getByRole('button', { name: 'Create floor' }));
  fireEvent.change(screen.getByLabelText('Floor name'), { target: { value: 'Upper Hall' } });
  fireEvent.change(screen.getByLabelText('Floor number'), { target: { value: '3' } });
  await screen.findByRole('option', { name: 'Spring Expo' });
  fireEvent.change(screen.getByLabelText(/Expo/), { target: { value: 'e1' } });
  fireEvent.change(screen.getByLabelText(/Description/), { target: { value: 'New exhibition area' } });
  const dialog = screen.getByRole('dialog', { name: 'Create floor' });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Create floor' }));

  await waitFor(() => expect(floorApi.create).toHaveBeenCalledWith({
    name: 'Upper Hall',
    number: 3,
    description: 'New exhibition area',
    expoId: 'e1',
    maxBooths: 30
  }));
  expect(await screen.findByText('Upper Hall')).toBeInTheDocument();
  expect(notify).toHaveBeenCalledWith('Floor created successfully.');
});

test('rejects a duplicate floor number for the same expo', async () => {
  renderPage();

  fireEvent.click(screen.getByRole('button', { name: 'Create floor' }));
  await screen.findByRole('option', { name: 'Spring Expo' });
  fireEvent.change(screen.getByLabelText('Floor name'), { target: { value: 'Duplicate Floor' } });
  fireEvent.change(screen.getByLabelText('Floor number'), { target: { value: '0' } });
  fireEvent.change(screen.getByLabelText(/Expo/), { target: { value: 'e1' } });
  const dialog = screen.getByRole('dialog', { name: 'Create floor' });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Create floor' }));

  expect(notify).toHaveBeenCalledWith('This floor number is already in use for the selected expo.');
  expect(floorApi.create).not.toHaveBeenCalled();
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
