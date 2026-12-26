import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { exhibitorApi } from '../../api/exhibitorApi';
import ExhibitorMessages from './ExhibitorMessages';

beforeEach(() => {
  jest.spyOn(exhibitorApi, 'getMessages').mockImplementation(async ({ box }) => ({
    data: [{
      id: 'message-1',
      subject: 'Booth information',
      body: 'Please confirm the setup time.',
      otherName: box === 'inbox' ? 'EventSphere Admin' : 'Organizer',
      otherRole: 'Admin',
      createdAt: '2026-10-12T10:00:00.000Z',
      readAt: box === 'inbox' ? null : '2026-10-12T10:10:00.000Z'
    }],
    pagination: { box, page: 1, limit: 20, total: 1, unread: box === 'inbox' ? 1 : 0 }
  }));
  jest.spyOn(exhibitorApi, 'sendMessage').mockResolvedValue({ data: { Message: 'Message sent' } });
});

afterEach(() => {
  jest.restoreAllMocks();
});

test('shows inbox and sent folders and sends messages to organizers', async () => {
  const notify = jest.fn();
  render(<ExhibitorMessages notify={notify} />);

  expect(await screen.findByText('Please confirm the setup time.')).toBeInTheDocument();
  expect(screen.getByText('1 unread')).toBeInTheDocument();
  expect(screen.getByText('Unread')).toBeInTheDocument();

  fireEvent.change(screen.getByLabelText('Subject'), { target: { value: 'Booth help' } });
  fireEvent.change(screen.getByLabelText('Message'), { target: { value: 'Please contact me.' } });
  fireEvent.click(screen.getByRole('button', { name: 'Send message' }));

  await waitFor(() => expect(exhibitorApi.sendMessage).toHaveBeenCalledWith({
    subject: 'Booth help',
    body: 'Please contact me.'
  }));
  expect(await screen.findByRole('heading', { name: 'Sent messages' })).toBeInTheDocument();
  expect(await screen.findByText('To Organizer · Admin')).toBeInTheDocument();
  expect(notify).toHaveBeenCalledWith('Message sent to EventSphere organizers.');
  expect(exhibitorApi.getMessages).toHaveBeenLastCalledWith({ box: 'sent', page: 1, limit: 20 });
});
