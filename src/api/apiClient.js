const TOKEN_KEY = 'eventsphere_token';

const configuredApiUrl = process.env.REACT_APP_API_URL || '';
const API_URL = /event-sphere-front-end\.vercel\.app/i.test(configuredApiUrl)
  ? 'https://event-sphere-backend-mauve.vercel.app'
  : configuredApiUrl;

export const API_BASE_URL = String(API_URL || 'https://event-sphere-backend-mauve.vercel.app').replace(/\/+$/, '');

export const getToken = () => localStorage.getItem(TOKEN_KEY);

export const send = async (method, path, body, token, responseType = 'json') => {
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  const res = await fetch(`${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`, {
    method,
    headers: {
      ...(responseType === 'stream' && { Accept: 'text/event-stream' }),
      ...(body && !isFormData && { 'Content-Type': 'application/json' }),
      ...(token && { Authorization: `Bearer ${token}` })
    },
    credentials: 'include',
    body: body ? (isFormData ? body : JSON.stringify(body)) : undefined
  });
  const data = res.ok && responseType === 'blob'
    ? await res.blob()
    : res.ok && responseType === 'stream'
      ? res.body
      : await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(data.Errors?.join(', ') || data.Message || 'Request failed');
    error.status = res.status;
    throw error;
  }
  if (responseType === 'stream' && !data) {
    throw new Error('The response did not contain a readable stream.');
  }
  return { data, ...(['blob', 'stream'].includes(responseType) && { headers: res.headers }) };
};

const endSession = () => {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem('eventsphere_user');
  window.location.assign('/login');
};

let refreshing = null;

const refreshToken = failedToken => {
  const run = async () => {
    const current = getToken();
    if (!current) throw new Error('Please log in again');
    if (current !== failedToken) return current; // kisi aur tab ne refresh kar liya
    try {
      const { data } = await send('POST', '/auth/refresh');
      localStorage.setItem(TOKEN_KEY, data.Token);
      return data.Token;
    } catch (error) {
      if (error.status === 401) endSession();
      throw error;
    }
  };

  // Ek waqt mein sirf ek refresh, kyunke backend purana refresh token delete kar deta hai
  refreshing ||= Promise.resolve(
    navigator.locks ? navigator.locks.request('eventsphere-refresh', run) : run()
  ).finally(() => { refreshing = null; });

  return refreshing;
};

export const authRequest = async (method, path, body, responseType = 'json') => {
  const token = getToken();
  try {
    return await send(method, path, body, token, responseType);
  } catch (error) {
    if (error.status !== 401 || !token) throw error;
    return send(method, path, body, await refreshToken(token), responseType);
  }
};