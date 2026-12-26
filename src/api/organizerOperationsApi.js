import { authRequest } from './apiClient';

const toId = item => item?._id || item?.id || item?.supportId || item?.SupportId || item?.messageId || item?.MessageId || '';

const listFromResponse = (response, fields, message) => {
  const data = response?.data || response;
  const items = Array.isArray(data)
    ? data
    : fields.map(field => data?.[field]).find(Array.isArray);
  if (!Array.isArray(items)) throw new Error(message);
  return items;
};

const getInbox = async () => {
  const { data } = await authRequest('GET', '/organizer/inbox');
  return {
    data: listFromResponse(
      data,
      ['Messages', 'Inbox', 'Data', 'messages', 'inbox', 'data'],
      'The organizer inbox response did not contain a message list.'
    ).map(message => ({
      ...message,
      id: toId(message),
      sender: message.senderName || message.name || message.Name || message.email || message.Email || 'Unknown sender',
      email: message.email || message.Email || '',
      subject: message.subject || message.Subject || message.title || message.Title || 'Message',
      message: message.message || message.Message || message.content || message.Content || '',
      createdAt: message.createdAt || message.CreatedAt || message.date || message.Date || ''
    }))
  };
};

const getSupportRequests = async () => {
  const { data } = await authRequest('GET', '/organizer/support-requests');
  return {
    data: listFromResponse(
      data,
      ['SupportRequests', 'Requests', 'Data', 'supportRequests', 'requests', 'data'],
      'The support requests response did not contain a request list.'
    ).map(request => ({
      ...request,
      id: toId(request),
      name: request.name || request.Name || request.userName || request.UserName || 'Unknown user',
      email: request.email || request.Email || '',
      subject: request.subject || request.Subject || 'Support request',
      message: request.message || request.Message || request.description || request.Description || '',
      status: request.status || request.Status || 'Open',
      createdAt: request.createdAt || request.CreatedAt || request.date || request.Date || ''
    }))
  };
};

const updateSupportRequestStatus = async (supportId, status) => {
  if (supportId == null || !String(supportId).trim()) throw new Error('A valid support request ID is required.');
  if (!['Open', 'In Progress', 'Resolved', 'Closed'].includes(status)) {
    throw new Error('Choose a valid support request status.');
  }
  return authRequest(
    'PUT',
    `/organizer/support-request-status/${encodeURIComponent(String(supportId).trim())}`,
    { status }
  );
};

const updateWalletBalance = async (userId, walletBalance) => {
  if (userId == null || !String(userId).trim()) throw new Error('A valid user ID is required.');
  if (walletBalance == null || walletBalance === '' || !Number.isFinite(Number(walletBalance)) || Number(walletBalance) < 0) {
    throw new Error('Wallet balance must be a valid non-negative amount in PKR.');
  }
  return authRequest(
    'PUT',
    `/organizer/update-wallet/${encodeURIComponent(String(userId).trim())}`,
    { walletBalance: Number(walletBalance) }
  );
};

export const organizerOperationsApi = {
  getInbox,
  getSupportRequests,
  updateSupportRequestStatus,
  updateWalletBalance
};
