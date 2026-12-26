import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { exhibitorApi } from '../../api/exhibitorApi';
import { organizerOperationsApi } from '../../api/organizerOperationsApi';
import ExhibitorManagement from './ExhibitorManagement';

jest.mock('../../api/exhibitorApi', () => ({
  exhibitorApi: {
    getApplications: jest.fn(),
    getPendingRequests: jest.fn(),
    getApprovedRequests: jest.fn(),
    getRejectedRequests: jest.fn(),
    getRegistered: jest.fn(),
    getRegisteredById: jest.fn(),
    getAttendeesForPromotion: jest.fn(),
    approveApplication: jest.fn(),
    rejectApplication: jest.fn(),
    exhibitorToAttendee: jest.fn(),
    attendeeToExhibitor: jest.fn(),
    deleteExhibitor: jest.fn(),
    suspend: jest.fn(),
    getSuspended: jest.fn(),
    reactivate: jest.fn(),
    getReactivated: jest.fn()
  }
}));

jest.mock('../../api/organizerOperationsApi', () => ({
  organizerOperationsApi: { updateWalletBalance: jest.fn() }
}));

const application = {
  id: 'application-1',
  userId: 'user-1',
  company: 'Northstar Events',
  contact: 'Alex Carter',
  email: 'alex@example.com',
  category: 'General',
  status: 'Pending'
};
const notify = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  exhibitorApi.getApplications.mockResolvedValue({ data: [application] });
  exhibitorApi.getPendingRequests.mockResolvedValue({ data: [application] });
  exhibitorApi.getApprovedRequests.mockResolvedValue({
    data: [{ ...application, status: 'Approved' }]
  });
  exhibitorApi.getRejectedRequests.mockResolvedValue({
    data: [{ ...application, status: 'Rejected' }]
  });
  exhibitorApi.getRegistered.mockResolvedValue({
    data: [{ ...application, id: 'user-1', status: 'Active' }]
  });
  exhibitorApi.getRegisteredById.mockResolvedValue({
    data: { ...application, id: 'user-1', status: 'Active', products: 'Lighting' }
  });
  exhibitorApi.getAttendeesForPromotion.mockResolvedValue({
    data: [{ id: 'attendee-1', name: 'Taylor Reed', email: 'taylor@example.com' }]
  });
  exhibitorApi.approveApplication.mockResolvedValue({ data: {} });
  exhibitorApi.rejectApplication.mockResolvedValue({ data: {} });
  exhibitorApi.attendeeToExhibitor.mockResolvedValue({ data: {} });
  exhibitorApi.exhibitorToAttendee.mockResolvedValue({ data: {} });
  exhibitorApi.deleteExhibitor.mockResolvedValue({ data: {} });
  exhibitorApi.suspend.mockResolvedValue({ data: {} });
  exhibitorApi.getSuspended.mockResolvedValue({
    data: [{ ...application, id: 'user-1', status: 'Suspended', isSuspended: true }]
  });
  exhibitorApi.reactivate.mockResolvedValue({ data: {} });
  exhibitorApi.getReactivated.mockResolvedValue({
    data: [{ ...application, id: 'user-1', status: 'Reactivated' }]
  });
  organizerOperationsApi.updateWalletBalance.mockResolvedValue({ data: { Message: 'Wallet updated' } });
});

test('reviews applications and reactivates suspended exhibitors from their filtered views', async () => {
  render(<ExhibitorManagement notify={notify} />);

  expect(await screen.findByRole('heading', { name: 'Northstar Events' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Approve Northstar Events' }));
  await waitFor(() => expect(exhibitorApi.approveApplication).toHaveBeenCalledWith('application-1'));

  fireEvent.change(screen.getByLabelText('Filter exhibitor management view'), {
    target: { value: 'suspended' }
  });
  expect(await screen.findByText('Suspended')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Reactivate Northstar Events' }));
  const confirmation = await screen.findByRole('dialog', { name: 'Reactivate exhibitor account' });
  fireEvent.click(within(confirmation).getByRole('button', { name: 'Reactivate' }));

  await waitFor(() => expect(exhibitorApi.reactivate).toHaveBeenCalledWith('user-1'));
  expect(notify).toHaveBeenCalledWith('Exhibitor account reactivated.');
});

test('shows account actions only for registered exhibitors, not approved applications', async () => {
  exhibitorApi.getApplications.mockResolvedValue({
    data: [{ ...application, status: 'Approved' }]
  });
  render(<ExhibitorManagement notify={notify} />);

  expect(await screen.findByRole('heading', { name: 'Northstar Events' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Delete Northstar Events' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Suspend Northstar Events' })).not.toBeInTheDocument();
  expect(exhibitorApi.getRegisteredById).not.toHaveBeenCalled();

  fireEvent.change(screen.getByLabelText('Filter exhibitor management view'), {
    target: { value: 'active' }
  });
  expect(await screen.findByRole('button', { name: 'Delete Northstar Events' })).toBeInTheDocument();
});

test('deducts exhibitor wallet funds and displays the updated balance', async () => {
  exhibitorApi.getRegisteredById.mockResolvedValue({
    data: { ...application, id: 'user-1', status: 'Active', walletBalance: 2000 }
  });
  render(<ExhibitorManagement notify={notify} />);

  fireEvent.change(screen.getByLabelText('Filter exhibitor management view'), {
    target: { value: 'active' }
  });
  fireEvent.click(await screen.findByRole('button', { name: 'View details for Northstar Events' }));
  expect(await screen.findByText(/PKR/)).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Adjustment amount (PKR)'), { target: { value: '500' } });
  fireEvent.change(screen.getByLabelText('Action'), { target: { value: 'subtract' } });
  fireEvent.click(screen.getByRole('button', { name: 'Deduct funds' }));

  await waitFor(() => expect(organizerOperationsApi.updateWalletBalance).toHaveBeenCalledWith('user-1', 1500));
  expect(await screen.findByText(/PKR\s*1,500\.00/)).toBeInTheDocument();
});

test('converts a selected attendee and captures a reason when suspending an exhibitor', async () => {
  render(<ExhibitorManagement notify={notify} />);

  fireEvent.click(await screen.findByRole('button', { name: 'Add attendee as exhibitor' }));
  const promotion = await screen.findByRole('dialog', { name: 'Add attendee as exhibitor' });
  fireEvent.change(within(promotion).getByLabelText('Attendee'), {
    target: { value: 'attendee-1' }
  });
  fireEvent.change(within(promotion).getByLabelText('Company name'), {
    target: { value: 'Taylor Productions' }
  });
  fireEvent.click(within(promotion).getByRole('button', { name: 'Add exhibitor' }));

  await waitFor(() => expect(exhibitorApi.attendeeToExhibitor).toHaveBeenCalledWith(
    'attendee-1',
    { companyName: 'Taylor Productions' }
  ));
  const exhibitor = await screen.findByRole('heading', { name: 'Northstar Events' });
  expect(exhibitor).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Suspend Northstar Events' }));
  const suspension = await screen.findByRole('dialog', { name: 'Suspend Northstar Events' });
  fireEvent.change(within(suspension).getByLabelText('Suspension reason'), {
    target: { value: 'Policy review' }
  });
  fireEvent.click(within(suspension).getByRole('button', { name: 'Suspend account' }));

  await waitFor(() => expect(exhibitorApi.suspend).toHaveBeenCalledWith('user-1', 'Policy review'));
  expect(notify).toHaveBeenCalledWith('Exhibitor account suspended.');
});
