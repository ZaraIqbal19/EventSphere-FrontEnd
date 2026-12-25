import { exhibitorApi } from './exhibitorApi';

afterEach(() => {
  jest.restoreAllMocks();
  localStorage.removeItem('eventsphere_token');
});

test('loads company details from the authenticated exhibitor API', async () => {
  localStorage.setItem('eventsphere_token', 'live-token');
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => ({ companyName: 'Northstar Events' })
  });

  const response = await exhibitorApi.getCompanyDetails();

  expect(fetchMock).toHaveBeenCalledWith(
    'https://event-sphere-backend-mauve.vercel.app/exhibitor/company-details',
    expect.objectContaining({
      method: 'GET',
      headers: { Authorization: 'Bearer live-token' }
    })
  );
  expect(response.data).toEqual({ companyName: 'Northstar Events' });
});

test('updates company details through the authenticated exhibitor API', async () => {
  localStorage.setItem('eventsphere_token', 'live-token');
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => ({ message: 'Company details updated.' })
  });
  const details = {
    company: 'Northstar Events',
    name: 'Alex Carter',
    description: 'Event production',
    products: 'Stage and lighting'
  };

  await exhibitorApi.updateCompanyDetails(details);

  expect(fetchMock).toHaveBeenCalledWith(
    'https://event-sphere-backend-mauve.vercel.app/exhibitor/company-details',
    expect.objectContaining({
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer live-token'
      },
      body: JSON.stringify(details)
    })
  );
});
