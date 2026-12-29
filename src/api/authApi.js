import { send, authRequest } from './apiClient';

const post = (path, body) => send('POST', path, body);
const authPost = (path, body) => authRequest('POST', path, body);
const tokenPost = (path, token) => send('POST', path, undefined, token);

const toUser = user => ({ ...user, id: user._id, role: user.role?.toLowerCase() });

const getProfile = async () => {
  const { data } = await authRequest('GET', '/auth/myprofile');
  return { data: toUser(data) };
};

const getAuthStatus = async () => {
  const { data } = await authRequest('GET', '/auth/auth-status');
  if (
    data?.Authenticated !== true ||
    typeof data.UserId !== 'string' ||
    typeof data.Role !== 'string'
  ) {
    throw new Error(data?.Message || 'The authentication status response was invalid.');
  }
  return {
    data: {
      authenticated: true,
      userId: data.UserId,
      role: data.Role.toLowerCase()
    }
  };
};

const changePassword = async ({ currentPassword, newPassword }) => {
  if (typeof currentPassword !== 'string' || !currentPassword) {
    throw new Error('Enter your current password.');
  }
  if (typeof newPassword !== 'string' || !newPassword) {
    throw new Error('Enter a new password.');
  }
  const { data } = await authRequest('PUT', '/auth/change-password', {
    currentPassword,
    newPassword
  });
  const message = data?.Message || data?.message;
  if (typeof message !== 'string' || !message.trim()) {
    throw new Error('The password change response was invalid.');
  }
  return { data: { message: message.trim() } };
};

const deleteProfile = async ({ password }) => {
  if (typeof password !== 'string' || !password) {
    throw new Error('Enter your password to delete your account.');
  }
  const { data } = await authRequest('DELETE', '/auth/delete-profile', { password });
  const message = data?.Message || data?.message;
  if (typeof message !== 'string' || !message.trim()) {
    throw new Error('The account deletion response was invalid.');
  }
  return { data: { message: message.trim() } };
};

const registerUser = ({ company, role, ...rest }) =>
  post('/auth/register', {
    ...rest,
    role: role === 'exhibitor' ? 'Exhibitor' : 'Attendee',
    ...(company && { companyName: company })
  });

const loginUser = async credentials => {
  const { data } = await post('/auth/login', credentials);
  const { data: user } = await send('GET', '/auth/myprofile', undefined, data.Token);
  return { data: { user: toUser(user), token: data.Token } };
};

const updateProfile = async payload => {
  const { data } = await authRequest('PUT', '/auth/update-profile', payload);
  return {
    data: {
      message: data.Message,
      emailVerificationRequired: data.EmailVerificationRequired,
      user: toUser(data.User)
    }
  };
};

const requestEmailChange = async ({ newEmail }) => {
  let data;
  try {
    ({ data } = await authPost('/auth/change-email', { newEmail }));
  } catch (error) {
    if (error?.status !== 404 || error.message !== 'Route not found') throw error;
    const legacyResponse = await updateProfile({ email: newEmail });
    return {
      data: {
        ...legacyResponse.data,
        pendingEmail: legacyResponse.data.user?.pendingEmail || newEmail
      }
    };
  }

  return {
    data: {
      message: data.Message,
      emailVerificationRequired: data.EmailVerificationRequired,
      pendingEmail: data.PendingEmail
    }
  };
};

const applyExhibitor = async payload => {
  const {
    company, companyName, businessCategory, businessDescription, businessAddress,
    phoneNumber, website, productsServices, preferredBoothType, exhibitorReason,
    logoFile, productFiles
  } = payload || {};
  const body = {
    companyName: companyName || company,
    businessCategory,
    businessDescription,
    businessAddress,
    phoneNumber,
    website,
    productsServices,
    preferredBoothType,
    exhibitorReason
  };
  const hasFiles = logoFile || (Array.isArray(productFiles) && productFiles.length);
  let requestBody = body;
  if (hasFiles) {
    const formData = new FormData();
    Object.entries(body).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') formData.append(key, String(value));
    });
    if (logoFile) formData.append('companyLogo', logoFile);
    (productFiles || []).forEach(file => formData.append('productImages', file));
    requestBody = formData;
  }
  const { data: application } = await authRequest('POST', '/auth/apply-exhibitor', requestBody);
  return {
    data: {
      applicationStatus: application.Status?.toLowerCase(),
      message: application.Message
    }
  };
};

const getExhibitorStatus = async () => {
  const { data } = await authRequest('GET', '/auth/exhibitor-status');
  const applicationStatus = typeof data?.Status === 'string' ? data.Status.toLowerCase() : '';
  if (!['none', 'pending', 'approved', 'rejected'].includes(applicationStatus)) {
    throw new Error(data?.Message || 'The exhibitor status response was invalid.');
  }
  return { data: { applicationStatus } };
};

const normalizeReactivationMessage = (data, errorMessage) => {
  const message = data?.Message || data?.message;
  if (typeof message !== 'string' || !message.trim()) {
    throw new Error(errorMessage);
  }
  return { data: { message: message.trim() } };
};

const normalizeReactivationEmail = email => {
  if (typeof email !== 'string' || !email.trim()) {
    throw new Error('Enter the email address for the account you want to reactivate.');
  }
  return email.trim();
};

const reactivateAccount = async ({ email }) => {
  const { data } = await post('/auth/reactivate-account', { email: normalizeReactivationEmail(email) });
  return normalizeReactivationMessage(data, 'The account reactivation response was invalid.');
};

const resendReactivationOtp = async ({ email }) => {
  const { data } = await post('/auth/resend-reactivation-otp', { email: normalizeReactivationEmail(email) });
  return normalizeReactivationMessage(data, 'The reactivation code response was invalid.');
};

const verifyReactivationOtp = async ({ email, otp }) => {
  if (typeof otp !== 'string' || !otp.trim()) {
    throw new Error('Enter the reactivation code sent to your email.');
  }
  const { data } = await post('/auth/verify-reactivation-otp', {
    email: normalizeReactivationEmail(email),
    otp: otp.trim()
  });
  return normalizeReactivationMessage(data, 'The reactivation verification response was invalid.');
};

const deactivateAccount = async () => {
  const { data } = await authRequest('PUT', '/auth/deactivate-account');
  if (typeof data?.Message !== 'string' || !data.Message.trim()) {
    throw new Error('The account deactivation response was invalid.');
  }
  return { data: { message: data.Message } };
};

export const authApi = {
  register: registerUser,
  verifyOtp: payload => post('/auth/verify-otp', payload),
  resendOtp: payload => post('/auth/resend-otp', payload),
  login: loginUser,
  logout: token => tokenPost('/auth/logout', token),
  logoutAll: token => tokenPost('/auth/logout-all', token),
  getAuthStatus,
  changePassword,
  deleteProfile,
  forgotPassword: payload => post('/auth/forgot-password', payload),
  resetPassword: payload => post('/auth/reset-password', payload),
  myProfile: getProfile,
  updateProfile,
  changeEmail: requestEmailChange,
  verifyEmailChange: payload => authPost('/auth/verify-email-change', payload),
  resendEmailChangeOtp: payload => authPost('/auth/resend-email-change-otp', payload),
  applyExhibitor,
  getExhibitorStatus,
  reactivateAccount,
  resendReactivationOtp,
  verifyReactivationOtp,
  deactivateAccount
};