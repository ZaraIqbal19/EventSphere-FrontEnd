import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import ExpoBoothManagement from './ExpoBoothManagement';
import { boothApi } from '../../api/boothApi';
import { expoApi } from '../../api/expoApi';
import { exhibitorApi } from '../../api/exhibitorApi';

jest.mock('../../api/boothApi', () => ({
  boothApi: {
    getForExpo: jest.fn(),
    updateInExpo: jest.fn(),
    deleteInExpo: jest.fn(),
    assignInExpo: jest.fn()
  }
}));

jest.mock('../../api/expoApi', () => ({
  expoApi: { listManaged: jest.fn() }
}));

jest.mock('../../api/exhibitorApi', () => ({
  exhibitorApi: { getRegistered: jest.fn() }
}));

beforeEach(() => {
  jest.clearAllMocks();
  expoApi.listManaged.mockResolvedValue({ data: [{ id: 'expo-1', title: 'Spring Expo' }] });
  boothApi.getForExpo.mockResolvedValue({
    data: [{ id: 'booth-1', number: 'A01', size: '3m x 3m', price: 25000, status: 'Available' }]
  });
});

test('loads expo booths and edits an individual booth price in PKR', async () => {
  const notify = jest.fn();
  render(<ExpoBoothManagement notify={notify} />);

  expect(await screen.findByText('Spring Expo', { selector: 'strong' })).toBeInTheDocument();
  expect(await screen.findByText(/25,000/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Edit booth A01' }));
  const dialog = screen.getByRole('dialog', { name: 'Edit booth A01' });
  fireEvent.change(within(dialog).getByLabelText('Price (PKR)'), { target: { value: '35000' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Save booth' }));

  await waitFor(() => expect(boothApi.updateInExpo).toHaveBeenCalledWith('expo-1', 'booth-1', {
    number: 'A01',
    size: '3m x 3m',
    price: '35000'
  }));
  expect(notify).toHaveBeenCalledWith('Booth A01 updated.');
});
