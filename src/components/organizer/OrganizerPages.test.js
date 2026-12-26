import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import OrganizerAnalytics from './OrganizerAnalytics';
import OrganizerInbox from './OrganizerInbox';
import SupportRequestManagement from './SupportRequestManagement';
import { analyticsApi } from '../../api/analyticsApi';
import { expoApi } from '../../api/expoApi';
import { organizerOperationsApi } from '../../api/organizerOperationsApi';

jest.mock('../../api/analyticsApi', () => ({
  analyticsApi: {
    getDashboardSummary: jest.fn(),
    getExpoAnalytics: jest.fn(),
    getAttendeeAnalytics: jest.fn(),
    getBoothAnalytics: jest.fn(),
    getSessionAnalytics: jest.fn(),
    getReports: jest.fn()
  }
}));

jest.mock('../../api/expoApi', () => ({
  expoApi: { listManaged: jest.fn() }
}));

jest.mock('../../api/organizerOperationsApi', () => ({
  organizerOperationsApi: {
    getInbox: jest.fn(),
    getSupportRequests: jest.fn(),
    updateSupportRequestStatus: jest.fn()
  }
}));

beforeEach(() => {
  jest.clearAllMocks();
  analyticsApi.getDashboardSummary.mockResolvedValue({ data: { Expos: { published: 2 } } });
  analyticsApi.getExpoAnalytics.mockResolvedValue({ data: { Registrations: 12 } });
  analyticsApi.getAttendeeAnalytics.mockResolvedValue({ data: { Attendees: 15 } });
  analyticsApi.getBoothAnalytics.mockResolvedValue({ data: { Booths: 8 } });
  analyticsApi.getSessionAnalytics.mockResolvedValue({ data: { Sessions: 3 } });
  analyticsApi.getReports.mockResolvedValue({ data: [{ title: 'Attendance report', total: 15 }] });
  expoApi.listManaged.mockResolvedValue({ data: [{ id: 'expo-1', title: 'Spring Expo' }] });
});

test('loads organizer summary, expo analytics, operational analytics and reports', async () => {
  render(<OrganizerAnalytics />);

  expect(await screen.findByText('Analytics & reporting')).toBeInTheDocument();
  expect(await screen.findByText('Expo analytics')).toBeInTheDocument();
  await waitFor(() => {
    expect(analyticsApi.getExpoAnalytics).toHaveBeenCalledWith('expo-1');
    expect(analyticsApi.getAttendeeAnalytics).toHaveBeenCalled();
    expect(analyticsApi.getBoothAnalytics).toHaveBeenCalled();
    expect(analyticsApi.getSessionAnalytics).toHaveBeenCalled();
    expect(analyticsApi.getReports).toHaveBeenCalled();
  });
  expect(screen.getByText('Spring Expo')).toBeInTheDocument();
  expect(screen.getByText('Attendance report')).toBeInTheDocument();
});

test('searches inbox messages', async () => {
  organizerOperationsApi.getInbox.mockResolvedValue({
    data: [{
      id: 'message-1',
      sender: 'Amina',
      email: 'amina@example.com',
      subject: 'Expo schedule',
      message: 'When does the event open?',
      createdAt: '2027-01-10T10:00:00.000Z'
    }]
  });
  render(<OrganizerInbox />);

  expect(await screen.findByText('Expo schedule')).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Search inbox'), { target: { value: 'unmatched' } });
  expect(screen.getByText('No messages match your search.')).toBeInTheDocument();
});

test('updates a support request status from its organizer control', async () => {
  const notify = jest.fn();
  organizerOperationsApi.getSupportRequests.mockResolvedValue({
    data: [{
      id: 'support-1',
      name: 'Sara',
      email: 'sara@example.com',
      subject: 'Ticket issue',
      message: 'The ticket email did not arrive.',
      status: 'Open',
      createdAt: '2027-01-10T10:00:00.000Z'
    }]
  });
  organizerOperationsApi.updateSupportRequestStatus.mockResolvedValue({ data: { Message: 'Updated' } });
  render(<SupportRequestManagement notify={notify} />);

  const status = await screen.findByLabelText('Status for Ticket issue');
  fireEvent.change(status, { target: { value: 'In Progress' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save status' }));

  await waitFor(() => expect(organizerOperationsApi.updateSupportRequestStatus).toHaveBeenCalledWith('support-1', 'In Progress'));
  expect(notify).toHaveBeenCalledWith('Support request marked in progress.');
});
