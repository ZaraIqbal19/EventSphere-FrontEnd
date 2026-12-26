import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import AttendeeAccountManagement from './AttendeeAccountManagement';
import { attendeeApi } from '../../api/attendeeApi';
import { organizerOperationsApi } from '../../api/organizerOperationsApi';

jest.mock('../../api/attendeeApi', () => ({
  attendeeApi: {
    getOrganizerPendingAttendees: jest.fn(),
    getOrganizerAttendees: jest.fn(),
    getOrganizerSuspendedAttendees: jest.fn(),
    getOrganizerReactivatedAttendees: jest.fn(),
    getOrganizerActiveAccounts: jest.fn(),
    getOrganizerDeactivatedAccounts: jest.fn(),
    getOrganizerAttendee: jest.fn(),
    getOrganizerSuspendedAttendee: jest.fn(),
    getOrganizerReactivatedAttendee: jest.fn(),
    updateOrganizerAttendee: jest.fn(),
    deleteOrganizerAttendee: jest.fn(),
    suspendOrganizerAttendee: jest.fn(),
    reactivateOrganizerAttendee: jest.fn(),
    getOrganizerAttendeeSummary: jest.fn()
  }
}));

jest.mock('../../api/organizerOperationsApi', () => ({
  organizerOperationsApi: { updateWalletBalance: jest.fn() }
}));

const attendee = {
  id: 'attendee-1',
  name: 'Alex Carter',
  email: 'alex@example.com',
  phone: '+92 300 1234567',
  city: 'Karachi',
  address: 'Main Street',
  bio: 'Event attendee',
  status: 'Pending'
};

beforeEach(() => {
  jest.clearAllMocks();
  attendeeApi.getOrganizerPendingAttendees.mockResolvedValue({ data: [attendee] });
  attendeeApi.getOrganizerAttendees.mockResolvedValue({ data: [{ ...attendee, status: 'Active' }] });
  attendeeApi.getOrganizerSuspendedAttendees.mockResolvedValue({ data: [] });
  attendeeApi.getOrganizerReactivatedAttendees.mockResolvedValue({ data: [] });
  attendeeApi.getOrganizerActiveAccounts.mockResolvedValue({ data: [] });
  attendeeApi.getOrganizerDeactivatedAccounts.mockResolvedValue({ data: [] });
  attendeeApi.getOrganizerAttendeeSummary.mockResolvedValue({
    data: { TotalAttendees: 10, PendingAttendees: 2, ActiveAttendees: 7, SuspendedAttendees: 1 }
  });
  attendeeApi.getOrganizerAttendee.mockResolvedValue({ data: attendee });
  attendeeApi.updateOrganizerAttendee.mockResolvedValue({ data: {} });
  attendeeApi.suspendOrganizerAttendee.mockResolvedValue({ data: {} });
  organizerOperationsApi.updateWalletBalance.mockResolvedValue({ data: { Message: 'Wallet updated' } });
});

test('loads summary and attendee details from organizer account APIs', async () => {
  render(<AttendeeAccountManagement notify={jest.fn()} />);

  expect(await screen.findByText('Alex Carter')).toBeInTheDocument();
  expect(screen.getByText('10')).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Attendee account view'), { target: { value: 'active' } });
  expect(await screen.findByRole('button', { name: 'View Alex Carter details' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'View Alex Carter details' }));

  expect(await screen.findByText('Main Street')).toBeInTheDocument();
  expect(attendeeApi.getOrganizerAttendee).toHaveBeenCalledWith('attendee-1');
});

test('adds funds to an attendee wallet and shows the resulting PKR balance', async () => {
  attendeeApi.getOrganizerAttendee.mockResolvedValue({
    data: { ...attendee, status: 'Active', walletBalance: 1250 }
  });
  render(<AttendeeAccountManagement notify={jest.fn()} />);

  fireEvent.change(screen.getByLabelText('Attendee account view'), { target: { value: 'active' } });
  fireEvent.click(await screen.findByRole('button', { name: 'View Alex Carter details' }));
  expect(await screen.findByText(/PKR/, { selector: 'strong' })).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Adjustment amount (PKR)'), { target: { value: '250' } });
  fireEvent.click(screen.getByRole('button', { name: 'Add funds' }));

  await waitFor(() => expect(organizerOperationsApi.updateWalletBalance).toHaveBeenCalledWith('attendee-1', 1500));
  await waitFor(() => expect(screen.getByLabelText('Wallet balance')).toHaveTextContent('1,500.00'));
});

test('updates profile fields and an optional image using multipart form data', async () => {
  const notify = jest.fn();
  render(<AttendeeAccountManagement notify={notify} />);

  fireEvent.click(await screen.findByRole('button', { name: 'Edit Alex Carter' }));
  fireEvent.change(screen.getByLabelText('City'), { target: { value: 'Lahore' } });
  const file = new File(['image bytes'], 'profile.png', { type: 'image/png' });
  fireEvent.change(screen.getByLabelText('Profile image'), { target: { files: [file] } });
  fireEvent.click(screen.getByRole('button', { name: 'Save profile' }));

  await waitFor(() => expect(attendeeApi.updateOrganizerAttendee).toHaveBeenCalled());
  const [id, formData] = attendeeApi.updateOrganizerAttendee.mock.calls[0];
  expect(id).toBe('attendee-1');
  expect(formData.get('city')).toBe('Lahore');
  expect(formData.get('profilePicture')).toBe(file);
  expect(notify).toHaveBeenCalledWith('Attendee profile updated.');
});

test('requires a suspension reason and uses the organizer suspend endpoint', async () => {
  const notify = jest.fn();
  render(<AttendeeAccountManagement notify={notify} />);

  fireEvent.click(await screen.findByRole('button', { name: 'Suspend Alex Carter' }));
  fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Policy violation' } });
  fireEvent.click(screen.getByRole('button', { name: 'Suspend account' }));

  await waitFor(() => {
    expect(attendeeApi.suspendOrganizerAttendee).toHaveBeenCalledWith('attendee-1', 'Policy violation');
  });
  expect(notify).toHaveBeenCalledWith('Attendee account suspended.');
});
