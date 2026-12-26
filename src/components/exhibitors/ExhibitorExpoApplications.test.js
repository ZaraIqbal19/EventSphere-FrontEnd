import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { exhibitorApi } from '../../api/exhibitorApi';
import ExhibitorExpoApplications from './ExhibitorExpoApplications';

const expo = {
  id: 'expo-1',
  title: 'Design Week',
  status: 'Published',
  startDate: '2026-10-12',
  location: 'Lahore'
};

beforeEach(() => {
  jest.spyOn(exhibitorApi, 'getPublishedExpos').mockResolvedValue({ data: [expo] });
  jest.spyOn(exhibitorApi, 'getExpos').mockResolvedValue({ data: [expo] });
  jest.spyOn(exhibitorApi, 'getDraftExpos').mockResolvedValue({ data: [] });
  jest.spyOn(exhibitorApi, 'getExpoDetails').mockResolvedValue({
    data: { ...expo, description: 'A design trade expo.' }
  });
  jest.spyOn(exhibitorApi, 'getAvailableBooths').mockResolvedValue({
    data: [{ id: 'booth-1', number: 'A12', price: 2500 }]
  });
  jest.spyOn(exhibitorApi, 'getMyExpoApplications').mockResolvedValue({ data: [] });
  jest.spyOn(exhibitorApi, 'getMyApprovedApplications').mockResolvedValue({ data: [] });
  jest.spyOn(exhibitorApi, 'getMyRejectedApplications').mockResolvedValue({ data: [] });
  jest.spyOn(exhibitorApi, 'getMyWithdrawnApplications').mockResolvedValue({ data: [] });
  jest.spyOn(exhibitorApi, 'getApplicationDetails').mockResolvedValue({
    data: {
      application: { id: 'application-1', expoId: 'expo-1', title: 'Design Week', status: 'pending' },
      expo: { id: 'expo-1', title: 'Design Week' }
    }
  });
  jest.spyOn(exhibitorApi, 'getApplicationDocuments').mockResolvedValue({
    data: [{ id: 'doc-1', originalName: 'requirements.pdf', url: 'https://files.example/requirements.pdf' }]
  });
  jest.spyOn(exhibitorApi, 'uploadApplicationDocument').mockResolvedValue({ data: { Message: 'Uploaded' } });
  jest.spyOn(exhibitorApi, 'withdrawApplication').mockResolvedValue({ data: { Message: 'Withdrawn' } });
  jest.spyOn(exhibitorApi, 'getYourPasses').mockResolvedValue({ data: [] });
  jest.spyOn(exhibitorApi, 'downloadPass').mockResolvedValue({ data: new Blob(['pass']) });
  jest.spyOn(exhibitorApi, 'applyForExpo').mockResolvedValue({ data: { Message: 'Application submitted.' } });
});

afterEach(() => {
  jest.restoreAllMocks();
});

test('loads exhibitor expo details and the available booths', async () => {
  render(<ExhibitorExpoApplications notify={jest.fn()} />);

  expect(await screen.findByRole('heading', { name: 'Design Week' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Expo details & booths' }));

  const dialog = await screen.findByRole('dialog', { name: 'Design Week' });
  expect(await within(dialog).findByText('A design trade expo.')).toBeInTheDocument();
  expect(within(dialog).getByText('A12')).toBeInTheDocument();
  expect(exhibitorApi.getExpoDetails).toHaveBeenCalledWith('expo-1');
  expect(exhibitorApi.getAvailableBooths).toHaveBeenCalledWith('expo-1');
});

test('submits an expo application and updates its status in the list', async () => {
  let submitted = false;
  exhibitorApi.getMyExpoApplications.mockImplementation(async () => ({
    data: submitted
      ? [{ id: 'application-1', expoId: 'expo-1', title: 'Design Week', status: 'Pending' }]
      : []
  }));
  exhibitorApi.applyForExpo.mockImplementation(async () => {
    submitted = true;
    return { data: { Message: 'Application submitted.' } };
  });
  const notify = jest.fn();
  render(<ExhibitorExpoApplications notify={notify} />);

  fireEvent.click(await screen.findByRole('button', { name: 'Apply to exhibit' }));
  fireEvent.change(await screen.findByRole('combobox', { name: 'Available booth' }), {
    target: { value: 'booth-1' }
  });
  fireEvent.change(screen.getByLabelText('Message (optional)'), {
    target: { value: 'We need an A12 booth.' }
  });
  fireEvent.click(screen.getByRole('button', { name: 'Submit application' }));

  await waitFor(() => expect(exhibitorApi.applyForExpo).toHaveBeenCalledWith({
    expoId: 'expo-1',
    boothId: 'booth-1',
    message: 'We need an A12 booth.'
  }));
  expect(notify).toHaveBeenCalledWith('Expo application submitted.');
  expect(await screen.findByRole('button', { name: 'Application submitted' })).toBeInTheDocument();
});

test('requires an available booth before submitting an expo application', async () => {
  exhibitorApi.getAvailableBooths.mockResolvedValue({ data: [] });
  render(<ExhibitorExpoApplications notify={jest.fn()} />);

  fireEvent.click(await screen.findByRole('button', { name: 'Apply to exhibit' }));

  expect(await screen.findByText('No available booths are listed for this expo.')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Submit application' })).toBeDisabled();
  expect(exhibitorApi.applyForExpo).not.toHaveBeenCalled();
});

test('shows application details and submitted documents', async () => {
  exhibitorApi.getMyExpoApplications.mockResolvedValue({
    data: [{ id: 'application-1', expoId: 'expo-1', title: 'Design Week', status: 'approved' }]
  });
  render(<ExhibitorExpoApplications notify={jest.fn()} />);

  fireEvent.click(screen.getByRole('button', { name: 'My applications' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Application details & documents' }));

  const dialog = await screen.findByRole('dialog', { name: 'Design Week' });
  expect(await within(dialog).findByRole('link', { name: 'requirements.pdf' })).toHaveAttribute(
    'href',
    'https://files.example/requirements.pdf'
  );
  expect(exhibitorApi.getApplicationDetails).toHaveBeenCalledWith('application-1');
  expect(exhibitorApi.getApplicationDocuments).toHaveBeenCalledWith('application-1');
});

test('withdraws pending applications and refreshes their status', async () => {
  let withdrawn = false;
  exhibitorApi.getMyExpoApplications.mockImplementation(async () => ({
    data: [{
      id: 'application-1',
      expoId: 'expo-1',
      title: 'Design Week',
      status: withdrawn ? 'withdrawn' : 'pending'
    }]
  }));
  exhibitorApi.withdrawApplication.mockImplementation(async () => {
    withdrawn = true;
    return { data: { Message: 'Withdrawn' } };
  });
  const notify = jest.fn();
  render(<ExhibitorExpoApplications notify={notify} />);

  fireEvent.click(screen.getByRole('button', { name: 'My applications' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Withdraw' }));
  fireEvent.click(screen.getByRole('button', { name: 'Withdraw application' }));

  await waitFor(() => expect(exhibitorApi.withdrawApplication).toHaveBeenCalledWith('application-1'));
  expect(notify).toHaveBeenCalledWith('Expo application withdrawn.');
  expect(await screen.findByText('withdrawn')).toBeInTheDocument();
});
