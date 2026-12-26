import { send } from './apiClient';

afterEach(() => {
  jest.restoreAllMocks();
});

test('opens a bearer-authenticated event stream without parsing it as JSON', async () => {
  const stream = { getReader: jest.fn() };
  const headers = { get: jest.fn() };
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
    ok: true,
    body: stream,
    headers
  });

  await expect(send('GET', '/notifications/stream', undefined, 'user-token', 'stream'))
    .resolves.toEqual({ data: stream, headers });
  expect(fetchMock).toHaveBeenCalledWith(
    `${process.env.REACT_APP_API_URL}/notifications/stream`,
    expect.objectContaining({
      method: 'GET',
      headers: {
        Accept: 'text/event-stream',
        Authorization: 'Bearer user-token'
      },
      credentials: 'include'
    })
  );
});

test('reports a successful stream response without a readable body', async () => {
  jest.spyOn(global, 'fetch').mockResolvedValue({
    ok: true,
    body: null,
    headers: {}
  });

  await expect(send('GET', '/notifications/stream', undefined, 'user-token', 'stream'))
    .rejects.toThrow('The response did not contain a readable stream.');
});
