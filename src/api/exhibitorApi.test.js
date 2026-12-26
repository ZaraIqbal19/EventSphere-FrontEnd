import { exhibitorApi } from './exhibitorApi';

afterEach(() => {
  jest.restoreAllMocks();
  localStorage.removeItem('eventsphere_token');
});

test('loads the company profile from the authenticated exhibitor API', async () => {
  localStorage.setItem('eventsphere_token', 'live-token');
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => ({ companyName: 'Northstar Events' })
  });

  const response = await exhibitorApi.getCompanyDetails();

  expect(fetchMock).toHaveBeenCalledWith(
    'https://event-sphere-backend-mauve.vercel.app/exhibitor/company-profile',
    expect.objectContaining({
      method: 'GET',
      headers: { Authorization: 'Bearer live-token' }
    })
  );
  expect(response.data).toEqual({ companyName: 'Northstar Events' });
});

test('updates company details through the deployed company profile endpoint', async () => {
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
    'https://event-sphere-backend-mauve.vercel.app/exhibitor/company-profile-update',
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

test('approves and rejects exhibitor applications with the deployed PUT routes', async () => {
  localStorage.setItem('eventsphere_token', 'live-token');
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => ({ Message: 'Application reviewed' })
  });

  await exhibitorApi.approveApplication('request-1');
  await exhibitorApi.rejectApplication('request-2');

  expect(fetchMock.mock.calls.map(([url, options]) => [url, options.method])).toEqual([
    ['https://event-sphere-backend-mauve.vercel.app/organizer/approve-exhibitor/request-1', 'PUT'],
    ['https://event-sphere-backend-mauve.vercel.app/organizer/reject-exhibitor/request-2', 'PUT']
  ]);
});

test('loads and manages products and booth staff through deployed exhibitor endpoints', async () => {
  localStorage.setItem('eventsphere_token', 'live-token');
  const fetchMock = jest.spyOn(global, 'fetch').mockImplementation(async url => ({
    ok: true,
    json: async () => url.endsWith('/exhibitor/get-products')
      ? { Products: [{ _id: 'product-1', name: 'Lighting', type: 'service' }] }
      : url.endsWith('/exhibitor/get-staff')
        ? { Staff: [{ _id: 'staff-1', name: 'Alex' }] }
        : { Message: 'ok' }
  }));

  const products = await exhibitorApi.getProducts();
  const staff = await exhibitorApi.getStaff();
  await exhibitorApi.addProduct({ name: 'Lighting', type: 'service' });
  await exhibitorApi.updateProduct('product-1', { name: 'Event lighting' });
  await exhibitorApi.deleteProduct('product-1');
  await exhibitorApi.addStaff({ name: 'Alex' });
  await exhibitorApi.updateStaff('staff-1', { name: 'Alex Carter' });
  await exhibitorApi.deleteStaff('staff-1');

  expect(products.data[0]).toMatchObject({ id: 'product-1', name: 'Lighting' });
  expect(staff.data[0]).toMatchObject({ id: 'staff-1', name: 'Alex' });
  expect(fetchMock.mock.calls.map(([url, options]) => [url, options.method])).toEqual([
    ['https://event-sphere-backend-mauve.vercel.app/exhibitor/get-products', 'GET'],
    ['https://event-sphere-backend-mauve.vercel.app/exhibitor/get-staff', 'GET'],
    ['https://event-sphere-backend-mauve.vercel.app/exhibitor/add-products', 'POST'],
    ['https://event-sphere-backend-mauve.vercel.app/exhibitor/update-products/product-1', 'PUT'],
    ['https://event-sphere-backend-mauve.vercel.app/exhibitor/delete-product/product-1', 'DELETE'],
    ['https://event-sphere-backend-mauve.vercel.app/exhibitor/add-staff', 'POST'],
    ['https://event-sphere-backend-mauve.vercel.app/exhibitor/update-staff/staff-1', 'PUT'],
    ['https://event-sphere-backend-mauve.vercel.app/exhibitor/delete-staff/staff-1', 'DELETE']
  ]);
});

test('creates a company profile and uploads a logo using multipart form data', async () => {
  localStorage.setItem('eventsphere_token', 'live-token');
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => ({ Message: 'ok', Logo: { url: 'https://images.example/logo.png' } })
  });
  const profile = {
    description: 'Company description longer than ten characters.',
    category: 'Technology',
    contactEmail: 'contact@example.com',
    contactPhone: '+1 555 123 4567',
    address: '100 Market Street'
  };
  const file = new File(['logo'], 'logo.png', { type: 'image/png' });

  await exhibitorApi.addCompanyDetails(profile);
  await exhibitorApi.uploadCompanyLogo(file);

  expect(fetchMock.mock.calls[0][0]).toBe('https://event-sphere-backend-mauve.vercel.app/exhibitor/company-details');
  expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual(profile);
  expect(fetchMock.mock.calls[1][0]).toBe('https://event-sphere-backend-mauve.vercel.app/exhibitor/add-company-logo');
  expect(fetchMock.mock.calls[1][1].method).toBe('POST');
  expect(fetchMock.mock.calls[1][1].body.get('logo').name).toBe('logo.png');
});
