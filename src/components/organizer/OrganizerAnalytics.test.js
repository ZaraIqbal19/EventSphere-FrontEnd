import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import OrganizerAnalytics from './OrganizerAnalytics';
import { analyticsApi } from '../../api/analyticsApi';
import { expoApi } from '../../api/expoApi';

jest.mock('../../api/analyticsApi', () => ({
  analyticsApi: {
    getDashboardSummary: jest.fn(),
    getAttendeeAnalytics: jest.fn(),
    getBoothAnalytics: jest.fn(),
    getSessionAnalytics: jest.fn(),
    getReports: jest.fn(),
    getExpoAnalytics: jest.fn()
  }
}));

jest.mock('../../api/expoApi', () => ({
  expoApi: { listManaged: jest.fn() }
}));

beforeEach(() => {
  jest.clearAllMocks();
  analyticsApi.getDashboardSummary.mockResolvedValue({
    data: {
      data: {
        summary: {
          Expos: { draft: '2', published: 3, completed: 0 },
          ActiveExhibitors: 4,
          PendingExhibitorRequests: 1,
          Booths: { total: 7 },
          UpcomingSessions: 5
        }
      }
    }
  });
  analyticsApi.getAttendeeAnalytics.mockResolvedValue({ data: { totalAttendees: 23 } });
  analyticsApi.getBoothAnalytics.mockResolvedValue({ data: { assigned: 6 } });
  analyticsApi.getSessionAnalytics.mockResolvedValue({ data: { upcoming: 5 } });
  analyticsApi.getReports.mockResolvedValue({ data: [{ title: 'Attendance report', count: 23 }] });
  analyticsApi.getExpoAnalytics.mockImplementation(expoId => Promise.resolve({
    data: { data: { expoId, attendees: expoId === 'expo-1' ? 11 : 19 } }
  }));
  expoApi.listManaged.mockResolvedValue({
    data: [
      { id: 'expo-1', title: 'Spring Expo' },
      { id: 'expo-2', title: 'Autumn Expo' }
    ]
  });
});

test('renders summary calculations, status chart, and live analytics for the selected expo', async () => {
  render(<OrganizerAnalytics />);

  await waitFor(() => expect(screen.getByRole('img', {
    name: 'Expos by status: draft: 2, published: 3, completed: 0'
  })).toBeInTheDocument());

  const stats = document.querySelector('.stat-grid');
  expect(within(stats).getByText('Total events').parentElement.querySelector('strong')).toHaveTextContent('5');
  expect(within(stats).getByText('Total booths').parentElement.querySelector('strong')).toHaveTextContent('7');
  expect(await screen.findByText('Total Attendees')).toBeInTheDocument();
  expect(screen.getByText('Total Attendees').parentElement).toHaveTextContent('23');
  expect(screen.getByText('Attendance report').parentElement).toHaveTextContent('count: 23');
  expect(await screen.findByText('Expo Id')).toBeInTheDocument();
  expect(screen.getByText('Attendees').parentElement).toHaveTextContent('11');

  fireEvent.change(screen.getByRole('combobox', { name: 'Select expo for analytics' }), {
    target: { value: 'expo-2' }
  });

  await waitFor(() => expect(analyticsApi.getExpoAnalytics).toHaveBeenLastCalledWith('expo-2'));
  await waitFor(() => expect(screen.getByText('Attendees').parentElement).toHaveTextContent('19'));
});

test('shows loading and backend errors without substituting analytics values', async () => {
  let rejectSummary;
  analyticsApi.getDashboardSummary.mockReturnValue(new Promise((resolve, reject) => {
    rejectSummary = reject;
  }));
  analyticsApi.getAttendeeAnalytics.mockRejectedValue(new Error('Attendee service unavailable'));
  expoApi.listManaged.mockResolvedValue({ data: [] });

  render(<OrganizerAnalytics />);

  expect(screen.getByText(/Loading dashboard summary/)).toBeInTheDocument();
  expect(screen.getByText(/Loading attendee analytics/)).toBeInTheDocument();

  await act(async () => {
    rejectSummary(new Error('Summary service unavailable'));
  });

  expect(await screen.findByText('Summary service unavailable')).toHaveAttribute('role', 'alert');
  expect(await screen.findByText('Attendee service unavailable')).toHaveAttribute('role', 'alert');
  expect(screen.queryByText('Current organizer totals')).not.toBeInTheDocument();
});

test('keeps analytics for the current expo when an older request finishes later', async () => {
  const pending = {};
  analyticsApi.getExpoAnalytics.mockImplementation(expoId => new Promise(resolve => {
    pending[expoId] = resolve;
  }));

  render(<OrganizerAnalytics />);
  await waitFor(() => expect(analyticsApi.getExpoAnalytics).toHaveBeenCalledWith('expo-1'));

  fireEvent.change(screen.getByRole('combobox', { name: 'Select expo for analytics' }), {
    target: { value: 'expo-2' }
  });
  await waitFor(() => expect(analyticsApi.getExpoAnalytics).toHaveBeenLastCalledWith('expo-2'));

  await act(async () => {
    pending['expo-2']({ data: { data: { attendees: 19 } } });
  });
  expect(screen.getByText('Attendees').parentElement).toHaveTextContent('19');

  await act(async () => {
    pending['expo-1']({ data: { data: { attendees: 11 } } });
  });
  expect(screen.getByText('Attendees').parentElement).toHaveTextContent('19');
});
