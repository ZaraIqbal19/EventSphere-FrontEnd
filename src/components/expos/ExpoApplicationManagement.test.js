import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import ExpoApplicationManagement from './ExpoApplicationManagement';
import { expoApi } from '../../api/expoApi';

jest.mock('../../api/expoApi', () => ({
  expoApi: {
    getExpoApplications: jest.fn(),
    getApprovedExpoApplications: jest.fn(),
    getRejectedExpoApplications: jest.fn(),
    getExpoApplication: jest.fn(),
    approveExpoApplication: jest.fn(),
    rejectExpoApplication: jest.fn(),
    getExpoApplicationDocuments: jest.fn(),
    getExpoApplicationDocumentUrl: jest.fn()
  }
}));

const application = {
  id: 'application-1',
  expoId: 'expo-1',
  title: 'Technology Expo',
  organizerName: 'Alex Carter',
  email: 'alex@example.com',
  status: 'Pending'
};

beforeEach(() => {
  jest.clearAllMocks();
  expoApi.getExpoApplications.mockResolvedValue({ data: [application] });
  expoApi.getApprovedExpoApplications.mockResolvedValue({ data: [] });
  expoApi.getRejectedExpoApplications.mockResolvedValue({ data: [] });
  expoApi.getExpoApplication.mockResolvedValue({
    data: { ...application, description: 'A technology event' }
  });
  expoApi.getExpoApplicationDocuments.mockResolvedValue({
    data: [{ id: 'doc-1', name: 'proposal.pdf' }]
  });
  expoApi.getExpoApplicationDocumentUrl.mockResolvedValue({
    data: { url: 'https://files.example.com/proposal.pdf' }
  });
  expoApi.approveExpoApplication.mockResolvedValue({ data: {} });
  expoApi.rejectExpoApplication.mockResolvedValue({ data: {} });
});

test('loads application details and a JSON document URL for preview', async () => {
  render(<ExpoApplicationManagement notify={jest.fn()} />);

  fireEvent.click(await screen.findByRole('button', { name: 'View Technology Expo application' }));
  expect(await screen.findByText('A technology event')).toBeInTheDocument();
  expect(expoApi.getExpoApplication).toHaveBeenCalledWith('expo-1');
  expect(expoApi.getExpoApplicationDocuments).toHaveBeenCalledWith('application-1');

  fireEvent.click(await screen.findByRole('button', { name: 'Get preview link' }));
  const link = await screen.findByRole('link', { name: 'Open proposal.pdf' });
  expect(link).toHaveAttribute('href', 'https://files.example.com/proposal.pdf');
  expect(expoApi.getExpoApplicationDocumentUrl).toHaveBeenCalledWith('application-1', 'doc-1');
});

test('approves and confirms rejection of expo applications', async () => {
  const notify = jest.fn();
  render(<ExpoApplicationManagement notify={notify} />);

  fireEvent.click(await screen.findByRole('button', { name: 'Approve Technology Expo application' }));
  await waitFor(() => expect(expoApi.approveExpoApplication).toHaveBeenCalledWith('application-1'));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Reject Technology Expo application' })).toBeEnabled());
  expect(notify).toHaveBeenCalledWith('Expo application approved.');

  fireEvent.click(screen.getByRole('button', { name: 'Reject Technology Expo application' }));
  fireEvent.click(screen.getByRole('button', { name: 'Reject application' }));
  await waitFor(() => expect(expoApi.rejectExpoApplication).toHaveBeenCalledWith('application-1'));
  expect(notify).toHaveBeenCalledWith('Expo application rejected.');
});
