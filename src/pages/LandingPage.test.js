import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { expoApi } from '../api/expoApi';
import LandingPage from './LandingPage';

jest.mock('../api/expoApi', () => ({
  expoApi: { list: jest.fn() }
}));

jest.mock('../context/AuthContext', () => ({
  useAuth: () => ({ user: null })
}));

jest.mock('../components/common/PublicNav', () => () => null);
jest.mock('../components/common/PublicFooter', () => () => null);
jest.mock('../components/landing/EventOverview', () => () => null);

afterEach(() => {
  jest.clearAllMocks();
});

test('shows upcoming published organizer expos instead of static sample events', async () => {
  expoApi.list.mockResolvedValue({
    data: [
      {
        id: 'organizer-expo-1',
        title: 'Organizer Expo 2099',
        theme: 'Innovation',
        date: '2099-06-10',
        endDate: '2099-06-12',
        location: 'Karachi',
        status: 'Published',
        bannerUrl: 'https://cdn.example.com/organizer-expo.jpg',
        description: 'A new event created by an organizer.'
      },
      {
        id: 'past-expo',
        title: 'Past Expo',
        date: '2020-01-01',
        endDate: '2020-01-02',
        status: 'Published'
      },
      {
        id: 'draft-expo',
        title: 'Unpublished Expo',
        date: '2099-07-01',
        endDate: '2099-07-02',
        status: 'Planning'
      }
    ]
  });

  const { container } = render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <LandingPage />
    </MemoryRouter>
  );

  expect(await screen.findByRole('heading', { name: 'Organizer Expo 2099' })).toBeInTheDocument();
  expect(screen.getByText('Karachi')).toBeInTheDocument();
  expect(container.querySelector('.landing-event-cover img')).toHaveAttribute(
    'src',
    'https://cdn.example.com/organizer-expo.jpg'
  );
  expect(screen.queryByRole('heading', { name: 'Past Expo' })).not.toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Unpublished Expo' })).not.toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Tech Expo 2026' })).not.toBeInTheDocument();
  expect(expoApi.list).toHaveBeenCalledTimes(1);
});

test('shows a retry action when organizer expos fail to load', async () => {
  expoApi.list.mockRejectedValueOnce(new Error('Events are temporarily unavailable.'))
    .mockResolvedValueOnce({ data: [] });

  render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <LandingPage />
    </MemoryRouter>
  );

  expect(await screen.findByRole('alert')).toHaveTextContent('Events are temporarily unavailable.');
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

  await waitFor(() => expect(expoApi.list).toHaveBeenCalledTimes(2));
  expect(await screen.findByRole('heading', { name: 'New experiences are on the way' })).toBeInTheDocument();
});
