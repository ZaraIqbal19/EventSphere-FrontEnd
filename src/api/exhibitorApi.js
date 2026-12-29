import { authRequest } from './apiClient';
import { mockApi } from './mockApi';

const BASE = '/organizer';
const COMPANY_PROFILE_PATH = '/exhibitor/company-profile';
const toUiStatus = { pending: 'Pending', approved: 'Approved', rejected: 'Rejected' };
const isOrganizerSession = () => {
  const role = JSON.parse(localStorage.getItem('eventsphere_user') || 'null')?.role?.toLowerCase();
  return ['organizer', 'admin'].includes(role);
};
const toId = value => {
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  return value?.toHexString?.() || value?.$oid || value?._id || value?.id || '';
};
const responseData = response => response?.data || response;
const listFrom = (response, fields, message) => {
  const data = responseData(response);
  const items = Array.isArray(data)
    ? data
    : fields.map(field => data?.[field]).find(Array.isArray);
  if (!Array.isArray(items)) throw new Error(message);
  return items;
};

const getCompanyDetails = () => authRequest('GET', COMPANY_PROFILE_PATH);
const updateCompanyDetails = details => authRequest('PUT', '/exhibitor/company-profile-update', details);
const addCompanyDetails = details => authRequest('POST', '/exhibitor/company-details', details);
const uploadCompanyLogo = file => {
  if (typeof File === 'undefined' || !(file instanceof File)) throw new Error('Choose a company logo file.');
  const form = new FormData();
  form.append('logo', file);
  return authRequest('POST', '/exhibitor/add-company-logo', form);
};
const deleteCompanyLogo = () => authRequest('DELETE', '/exhibitor/delete-company-logo');

const getMyApplication = async () => {
  const { data } = await authRequest('GET', '/auth/auth-status');
  if (data?.Authenticated !== true || typeof data.Role !== 'string') {
    throw new Error('The authentication status response was invalid.');
  }
  return { data: { status: data.Role.toLowerCase() === 'exhibitor' ? 'Approved' : 'Pending' } };
};

const toApplication = app => {
  const status = String(app.status || app.Status || app.applicationStatus || app.ApplicationStatus || '').toLowerCase();
  const id = toId(
    app._id || app.id || app.requestId || app.RequestId || app.applicationId || app.ApplicationId
  );
  const userId = toId(
    app.userId || app.UserId || app.exhibitorId || app.ExhibitorId
  );
  const productImages = app.productImageUrls || app.ProductImageUrls || app.productImages || app.ProductImages || [];
  const productImageUrls = Array.isArray(productImages)
    ? productImages.map(image => typeof image === 'string' ? image : image?.url || image?.Url || '').filter(Boolean)
    : [];
  return {
    ...app,
    id,
    userId,
    company: app.companyName || app.CompanyName || app.company || 'Unnamed company',
    contact: app.name || app.Name || app.contact || 'Unknown',
    email: app.email || app.Email || '',
    category: app.category || app.Category || 'General',
    businessCategory: app.businessCategory || app.BusinessCategory || '',
    businessDescription: app.businessDescription || app.BusinessDescription || '',
    businessAddress: app.businessAddress || app.BusinessAddress || '',
    phoneNumber: app.phoneNumber || app.PhoneNumber || '',
    website: app.website || app.Website || app.companyWebsite || app.CompanyWebsite || '',
    productsServices: app.productsServices || app.ProductsServices || app.productDetails || app.ProductDetails || '',
    preferredBoothType: app.preferredBoothType || app.PreferredBoothType || '',
    exhibitorReason: app.exhibitorReason || app.ExhibitorReason || app.reason || app.Reason || '',
    companyLogoUrl: app.companyLogoUrl || app.CompanyLogoUrl || app.logoUrl || app.LogoUrl || '',
    productImageUrls,
    status: toUiStatus[status] || app.status || app.Status || 'Pending'
  };
};

const toExhibitor = (exhibitor, statusOverride) => {
  const user = exhibitor?.Exhibitor || exhibitor?.User || exhibitor?.user || exhibitor;
  const userId = toId(user._id || user.id || user.userId || user.UserId);
  const suspended = Boolean(user.isSuspended || user.IsSuspended);
  return {
    ...user,
    id: userId,
    userId,
    company: user.companyName || user.CompanyName || user.company || 'Unnamed company',
    contact: user.name || user.Name || user.contact || 'Unknown',
    email: user.email || user.Email || '',
    category: user.category || user.Category || 'General',
    walletBalance: user.walletBalance ?? user.WalletBalance ?? null,
    status: statusOverride || (suspended ? 'Suspended' : 'Active'),
    suspensionReason: user.suspensionReason || user.SuspensionReason || ''
  };
};

const getApplications = async () => {
  const all = [];
  let total = 0;
  let page = 1;
  do {
    const { data: response } = await authRequest(
      'GET',
      `${BASE}/exhibitor-applications?page=${page}&limit=50`
    );
    const data = responseData(response);
    const applications = data?.Applications || data?.applications;
    if (!Array.isArray(applications)) {
      throw new Error('The exhibitor applications response did not contain an application list.');
    }
    all.push(...applications);
    total = Number(data.Total ?? data.total ?? all.length);
    if (!applications.length || all.length >= total) break;
    page += 1;
  } while (all.length < total);
  return { data: all.map(toApplication) };
};

const exhibitorItemId = value => {
  if (value == null || !String(value).trim()) throw new Error('A valid item ID is required.');
  return encodeURIComponent(String(value).trim());
};

const toExpo = expo => {
  const id = toId(expo?._id || expo?.id || expo?.expoId || expo?.ExpoId || expo?.ExpoID);
  if (!id) throw new Error('An expo response is missing its ID.');
  return {
    ...expo,
    id,
    title: expo.title || expo.Title || expo.expoTitle || expo.ExpoTitle || 'Untitled expo',
    theme: expo.theme || expo.Theme || '',
    location: expo.location || expo.Location || '',
    description: expo.description || expo.Description || '',
    status: expo.status || expo.Status || 'Unknown',
    startDate: expo.startDate || expo.StartDate || expo.date || expo.Date || '',
    endDate: expo.endDate || expo.EndDate || '',
    imageUrl: expo.imageUrl || expo.imageURL || expo.coverImageUrl || expo.bannerUrl
      || (typeof expo.image === 'string' ? expo.image : expo.image?.url) || ''
  };
};

const getExpoList = async endpoint => {
  const { data } = await authRequest('GET', `/exhibitor/${endpoint}`);
  return {
    data: listFrom(data, ['Expos', 'Data', 'expos', 'data'], `The ${endpoint} response did not contain an expo list.`)
      .map(toExpo)
  };
};

const getExpoDetails = async expoId => {
  const { data } = await authRequest('GET', `/exhibitor/expo-details/${exhibitorItemId(expoId)}`);
  const details = responseData(data)?.Expo
    || responseData(data)?.ExpoDetails
    || responseData(data)?.Data
    || responseData(data)?.expo
    || responseData(data)?.expoDetails
    || responseData(data);
  if (!details || typeof details !== 'object' || Array.isArray(details)) {
    throw new Error('The exhibitor expo details response was invalid.');
  }
  return { data: toExpo({ ...details, id: details._id || details.id || details.expoId || expoId }) };
};

const getAvailableBooths = async expoId => {
  const { data } = await authRequest(
    'GET',
    `/exhibitor/expo-details/${exhibitorItemId(expoId)}/available-booths`
  );
  return {
    data: listFrom(
      data,
      ['AvailableBooths', 'Booths', 'Data', 'availableBooths', 'booths', 'data'],
      'The available booths response did not contain a booth list.'
    ).map(booth => ({
      ...booth,
      id: toId(booth._id || booth.id || booth.boothId || booth.BoothId),
      number: booth.boothNumber || booth.BoothNumber || booth.number || booth.name || booth.Name || '',
      price: booth.price ?? booth.Price ?? null
    }))
  };
};

const toExpoApplication = application => {
  const expo = application.expo || application.Expo || {};
  return {
    ...application,
    id: toId(application._id || application.id || application.applicationId || application.ApplicationId),
    expoId: toId(application.expoId || application.ExpoId || application.expoID || expo._id || expo.id),
    title: application.expoTitle || application.ExpoTitle || expo.title || expo.Title || application.title || application.name || 'Untitled expo',
    status: application.status || application.Status || application.ApplicationStatus || 'Pending',
    message: application.message || application.Message || '',
    boothNumber: application.boothNumber || application.BoothNumber || '',
    submittedAt: application.createdAt || application.CreatedAt || ''
  };
};

const getMyExpoApplications = async () => {
  const applications = [];
  let page = 1;
  let total = 0;
  do {
    const { data: response } = await authRequest(
      'GET',
      `/exhibitor/my-expos?page=${page}&limit=100`
    );
    const data = responseData(response);
    const currentPage = listFrom(
      data,
      ['Applications', 'ExpoApplications', 'MyExpos', 'Expos', 'Data', 'applications', 'myExpos', 'expos', 'data'],
      'The expo applications response did not contain an application list.'
    );
    applications.push(...currentPage);
    total = Number(data.Total ?? data.total ?? applications.length);
    if (!currentPage.length || applications.length >= total) break;
    page += 1;
  } while (applications.length < total);
  return { data: applications.map(toExpoApplication) };
};

const getApplicationStatusList = endpoint => async () => {
  const { data } = await authRequest('GET', `/exhibitor/${endpoint}`);
  return {
    data: listFrom(
      data,
      ['Applications', 'Data', 'applications', 'data'],
      'The application response did not contain an application list.'
    ).map(toExpoApplication)
  };
};

const getApplicationDetails = async applicationId => {
  const { data } = await authRequest(
    'GET',
    `/exhibitor/my-expo-details/${exhibitorItemId(applicationId)}`
  );
  const payload = responseData(data);
  const application = payload?.Application || payload?.application;
  const expo = payload?.Expo || payload?.expo;
  if (!application || typeof application !== 'object') {
    throw new Error('The application details response did not contain an application.');
  }
  return {
    data: {
      application: toExpoApplication({
        ...application,
        expoId: application.expoId || expo?._id || expo?.id,
        expoTitle: application.expoTitle || expo?.title || expo?.Title
      }),
      expo: expo && typeof expo === 'object'
        ? toExpo({ ...expo, id: expo._id || expo.id || application.expoId })
        : null
    }
  };
};

const getApplicationDocuments = async applicationId => {
  const { data } = await authRequest(
    'GET',
    `/exhibitor/get-submitted-documents/${exhibitorItemId(applicationId)}`
  );
  return {
    data: listFrom(
      data,
      ['Documents', 'Data', 'documents', 'data'],
      'The application documents response did not contain a document list.'
    ).map(document => ({
      ...document,
      id: toId(document.id || document._id),
      originalName: document.originalName || document.name || 'Application document',
      url: document.cloudinaryUrl || document.url || document.Url || '',
      mime: document.mime || document.Mime || '',
      size: document.size ?? document.Size ?? 0,
      uploadedAt: document.uploadedAt || document.UploadedAt || ''
    }))
  };
};

const uploadApplicationDocument = (applicationId, file) => {
  if (typeof File === 'undefined' || !(file instanceof File)) {
    throw new Error('Choose a PDF, PNG or JPG document.');
  }
  if (!['application/pdf', 'image/png', 'image/jpeg'].includes(file.type)) {
    throw new Error('Only PDF, PNG and JPG documents are allowed.');
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Application documents must be 5 MB or smaller.');
  }
  const form = new FormData();
  form.append('file', file);
  return authRequest(
    'POST',
    `/exhibitor/submit-documents/${exhibitorItemId(applicationId)}`,
    form
  );
};

const getYourPasses = async () => {
  const { data } = await authRequest('GET', '/exhibitor/mypass');
  return {
    data: listFrom(data, ['Passes', 'Data', 'passes', 'data'], 'The passes response did not contain a pass list.')
      .map(pass => ({
        ...pass,
        id: toId(pass._id || pass.id || pass.applicationId || pass.ApplicationId),
        applicationId: toId(pass._id || pass.id || pass.applicationId || pass.ApplicationId),
        expoTitle: pass.expoTitle || pass.ExpoTitle || 'Expo pass',
        companyName: pass.companyName || pass.CompanyName || '',
        boothNumber: pass.boothNumber || pass.BoothNumber || '',
        startDate: pass.startDate || pass.StartDate || '',
        endDate: pass.endDate || pass.EndDate || '',
        location: pass.location || pass.Location || ''
      }))
  };
};

const downloadPass = (applicationId, format = 'pdf') => {
  const allowedFormats = ['pdf', 'jpg', 'png', 'qr', 'docx'];
  if (!allowedFormats.includes(String(format).toLowerCase())) {
    throw new Error('Choose PDF, JPG, PNG, QR or DOCX format.');
  }
  return authRequest(
    'GET',
    `/exhibitor/download-pass/${exhibitorItemId(applicationId)}?format=${encodeURIComponent(String(format).toLowerCase())}`,
    undefined,
    'blob'
  );
};

const withdrawApplication = applicationId => authRequest(
  'PUT',
  `/exhibitor/withdraw-expos/${exhibitorItemId(applicationId)}`
);

const toExhibitorBooth = booth => ({
  ...booth,
  id: toId(booth._id || booth.id || booth.boothId),
  expoId: toId(booth.expoId || booth.ExpoId),
  expoTitle: booth.expoTitle || booth.ExpoTitle || '',
  number: booth.boothNumber || booth.BoothNumber || '',
  size: booth.size || booth.Size || '',
  price: booth.price ?? booth.Price ?? null,
  display: booth.display || booth.Display || {}
});

const getAvailableExhibitorBooths = async expoId => {
  const { data } = await authRequest(
    'GET',
    `/exhibitor/expos/available-booths/${exhibitorItemId(expoId)}`
  );
  const payload = responseData(data);
  return {
    data: {
      expo: payload?.Expo || payload?.expo || null,
      floorPlan: payload?.FloorPlan || payload?.floorPlan || null,
      booths: listFrom(
        payload,
        ['Booths', 'AvailableBooths', 'Data', 'booths', 'availableBooths', 'data'],
        'The exhibitor booth response did not contain a booth list.'
      ).map(toExhibitorBooth)
    }
  };
};

const getMyAssignedBooths = async () => {
  const { data } = await authRequest('GET', '/exhibitor/mybooths');
  return {
    data: listFrom(data, ['Booths', 'Data', 'booths', 'data'], 'The assigned booths response did not contain a booth list.')
      .map(toExhibitorBooth)
  };
};

const updateExhibitorBooth = (boothId, updates) => {
  if (!updates || typeof updates !== 'object' || Array.isArray(updates)) {
    throw new Error('Enter at least one booth display field to update.');
  }
  const unsupportedFields = Object.keys(updates).filter(field => (
    !['title', 'description', 'website', 'contactEmail'].includes(field)
  ));
  if (unsupportedFields.length) {
    throw new Error('Only booth title, description, website, and contact email can be updated.');
  }
  const body = {};
  if (updates.title !== undefined) {
    body.title = String(updates.title).trim();
    if (body.title.length < 2 || body.title.length > 100 || /[<>]/.test(body.title)) {
      throw new Error('Booth display title must be 2–100 characters and cannot contain < or >.');
    }
  }
  if (updates.description !== undefined) {
    body.description = String(updates.description).trim();
    if (body.description.length > 1000 || /[<>]/.test(body.description)) {
      throw new Error('Booth display description must be 1000 characters or fewer and cannot contain < or >.');
    }
  }
  if (updates.website !== undefined) {
    body.website = String(updates.website).trim();
    if (body.website.length > 300 || !/^https?:\/\/[^\s<>"']+$/i.test(body.website)) {
      throw new Error('Enter a valid booth website starting with http:// or https://.');
    }
  }
  if (updates.contactEmail !== undefined) {
    body.contactEmail = String(updates.contactEmail).trim().toLowerCase();
    if (body.contactEmail.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.contactEmail)) {
      throw new Error('Enter a valid booth contact email.');
    }
  }
  if (Object.keys(body).length === 0) {
    throw new Error('Enter at least one booth display field to update.');
  }
  return authRequest('PUT', `/exhibitor/update-booth/${exhibitorItemId(boothId)}`, body);
};

const selectExhibitorBooth = boothId => authRequest(
  'POST',
  `/exhibitor/select-booth/${exhibitorItemId(boothId)}`
);

const getProfileCompletion = async () => {
  const { data } = await authRequest('GET', '/exhibitor/profile-completion-record');
  const payload = responseData(data);
  const record = payload?.ProfileCompletionRecord
    || payload?.profileCompletionRecord
    || payload?.ProfileCompletion
    || responseData(data)?.Completion
    || payload?.Data
    || payload;
  const candidate = typeof record === 'number' || typeof record === 'string'
    ? record
    : record?.CompletionPercentage
    ?? record?.completionPercentage
    ?? record?.ProfileCompletionPercentage
    ?? record?.profileCompletionPercentage
    ?? record?.PercentageCompleted
    ?? record?.percentageCompleted
    ?? record?.CompletionRate
    ?? record?.completionRate
    ?? record?.Percentage
    ?? record?.percentage
    ?? record?.Progress
    ?? record?.progress;
  const parsed = typeof candidate === 'string' ? Number.parseFloat(candidate) : Number(candidate);
  const completedFields = record?.CompletedFields || record?.completedFields;
  const missingFields = record?.MissingFields || record?.missingFields || record?.IncompleteFields || [];
  const completedCount = Number(record?.CompletedFieldsCount ?? record?.completedFieldsCount ?? record?.Completed ?? record?.completed);
  const totalCount = Number(record?.TotalFields ?? record?.totalFields ?? record?.Total ?? record?.total);
  const derivedPercentage = Number.isFinite(completedCount) && Number.isFinite(totalCount) && totalCount > 0
    ? completedCount / totalCount * 100
    : Array.isArray(completedFields) && Array.isArray(missingFields) && completedFields.length + missingFields.length > 0
      ? completedFields.length / (completedFields.length + missingFields.length) * 100
      : null;
  const percentage = Number.isFinite(parsed)
    ? Math.min(100, Math.max(0, parsed))
    : derivedPercentage !== null
      ? Math.min(100, Math.max(0, derivedPercentage))
      : record?.IsComplete === true || record?.isComplete === true || record?.isProfileComplete === true
        ? 100
        : record?.IsComplete === false || record?.isComplete === false || record?.isProfileComplete === false
          ? 0
          : null;
  if (percentage === null) throw new Error('The profile completion response did not contain a completion percentage.');
  return {
    data: {
      ...record,
      percentage,
      missingFields: Array.isArray(missingFields) ? missingFields : []
    }
  };
};

const getProducts = async () => {
  const { data } = await authRequest('GET', '/exhibitor/get-products');
  if (!Array.isArray(data?.Products)) throw new Error('The products response did not contain a product list.');
  return { data: data.Products.map(product => ({ ...product, id: String(product._id) })) };
};

const getStaff = async () => {
  const { data } = await authRequest('GET', '/exhibitor/get-staff');
  if (!Array.isArray(data?.Staff)) throw new Error('The staff response did not contain a staff list.');
  return { data: data.Staff.map(member => ({ ...member, id: String(member._id) })) };
};

const getMessages = async ({ box = 'inbox', page = 1, limit = 20 } = {}) => {
  const normalizedBox = String(box).toLowerCase();
  if (!['inbox', 'sent'].includes(normalizedBox)) {
    throw new Error('Choose inbox or sent messages.');
  }
  if (!Number.isInteger(page) || page < 1) throw new Error('Message page must be a positive whole number.');
  if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
    throw new Error('Message page size must be between 1 and 50.');
  }
  const query = new URLSearchParams({
    box: normalizedBox,
    page: String(page),
    limit: String(limit)
  });
  const { data } = await authRequest('GET', `/exhibitor/messages?${query}`);
  const payload = responseData(data);
  return {
    data: listFrom(payload, ['Messages', 'Data', 'messages', 'data'], 'The messages response did not contain a message list.')
      .map(message => ({
        ...message,
        id: toId(message._id || message.id || message.messageId),
        subject: message.subject || message.Subject || '',
        body: message.body || message.Body || '',
        otherName: message.otherName || message.OtherName || 'EventSphere user',
        otherRole: message.otherRole || message.OtherRole || '',
        createdAt: message.createdAt || message.CreatedAt || '',
        readAt: message.readAt || message.ReadAt || null
      })),
    pagination: {
      box: payload.Box || payload.box || normalizedBox,
      page: Number(payload.Page ?? payload.page ?? page),
      limit: Number(payload.Limit ?? payload.limit ?? limit),
      total: Number(payload.Total ?? payload.total ?? 0),
      unread: Number(payload.Unread ?? payload.unread ?? 0)
    }
  };
};

const sendMessage = ({ toUserId, subject, body } = {}) => {
  const cleanSubject = String(subject || '').trim();
  const cleanBody = String(body || '').trim();
  if (cleanSubject.length < 2 || cleanSubject.length > 150) {
    throw new Error('Message subject must be between 2 and 150 characters.');
  }
  if (!cleanBody || cleanBody.length > 5000) {
    throw new Error('Message body must be between 1 and 5000 characters.');
  }
  const payload = { subject: cleanSubject, body: cleanBody };
  if (toUserId === null) payload.toUserId = null;
  if (toUserId !== undefined && toUserId !== null) {
    const recipientId = String(toUserId).trim();
    if (!recipientId) throw new Error('Choose a valid message recipient.');
    payload.toUserId = recipientId;
  }
  return authRequest('POST', '/exhibitor/send-message', payload);
};

const getRequestList = endpoint => async () => {
  const { data } = await authRequest('GET', `${BASE}/${endpoint}`);
  return {
    data: listFrom(
      data,
      ['Data', 'Applications', 'data', 'applications'],
      'The exhibitor requests response did not contain a request list.'
    ).map(toApplication)
  };
};

const getRegistered = async () => {
  if (!isOrganizerSession()) return mockApi.request('get', 'exhibitors');
  const { data } = await authRequest('GET', `${BASE}/exhibitors`);
  return {
    data: listFrom(
      data,
      ['Exhibitors', 'Data', 'exhibitors', 'data'],
      'The exhibitors response did not contain an exhibitor list.'
    ).map(exhibitor => toExhibitor(exhibitor))
  };
};

const getRegisteredById = async userId => {
  if (!userId) throw new Error('A valid exhibitor user ID is required.');
  if (!isOrganizerSession()) {
    const app = (await getApplications()).data.find(item => item.userId === userId);
    if (!app) throw new Error('Exhibitor application not found.');
    return { data: app };
  }
  const { data } = await authRequest(
    'GET',
    `${BASE}/exhibitor-profile/${encodeURIComponent(userId)}`
  );
  const profile = responseData(data)?.Exhibitor
    || responseData(data)?.Data
    || responseData(data)?.Profile
    || responseData(data);
  if (!profile || typeof profile !== 'object') {
    throw new Error('The exhibitor profile response was invalid.');
  }
  return { data: toExhibitor(profile) };
};

const getAttendeesForPromotion = async () => {
  const { data } = await authRequest('GET', `${BASE}/attendees`);
  return {
    data: listFrom(data, ['Data', 'Attendees', 'data', 'attendees'], 'The attendees response did not contain an attendee list.')
      .map(attendee => ({
        ...attendee,
        id: toId(attendee._id || attendee.id),
        name: attendee.name || attendee.email || 'Attendee',
        email: attendee.email || ''
      }))
  };
};

const getSuspended = async () => {
  const { data } = await authRequest('GET', `${BASE}/suspended-exhibitors`);
  return {
    data: listFrom(data, ['Data', 'Exhibitors', 'data', 'exhibitors'], 'The suspended exhibitors response did not contain an exhibitor list.')
      .map(exhibitor => toExhibitor(exhibitor, 'Suspended'))
  };
};

const getReactivated = async () => {
  const { data } = await authRequest('GET', `${BASE}/reactivated-exhibitors`);
  return {
    data: listFrom(data, ['Data', 'Exhibitors', 'data', 'exhibitors'], 'The reactivated exhibitors response did not contain an exhibitor list.')
      .map(exhibitor => toExhibitor(exhibitor, 'Reactivated'))
  };
};

export const exhibitorApi = {
  list: async () => {
    const role = JSON.parse(localStorage.getItem('eventsphere_user') || 'null')?.role?.toLowerCase();
    if (role !== 'organizer') return mockApi.request('get', 'exhibitors');
    const { data } = await authRequest('GET', `${BASE}/exhibitors`);
    if (!Array.isArray(data?.Exhibitors)) throw new Error('The organizer exhibitors response did not contain an exhibitor list.');
    return {
      data: data.Exhibitors.map(exhibitor => ({
        id: String(exhibitor._id),
        userId: String(exhibitor._id),
        company: exhibitor.companyName || 'Unnamed company',
        contact: exhibitor.name || 'Unknown',
        email: exhibitor.email || '',
        status: 'Approved'
      }))
    };
  },
  getMyApplication,
  getCompanyDetails,
  updateCompanyDetails,
  addCompanyDetails,
  uploadCompanyLogo,
  deleteCompanyLogo,
  getProfileCompletion,
  getExpos: () => getExpoList('expos'),
  getPublishedExpos: () => getExpoList('published-expos'),
  getDraftExpos: () => getExpoList('draft-expos'),
  getExpoDetails,
  getAvailableBooths,
  applyForExpo: ({ expoId, boothId, message }) => {
    const body = { expoId: String(expoId || '').trim() };
    if (!body.expoId) throw new Error('A valid expo ID is required.');
    body.boothId = String(boothId || '').trim();
    if (!body.boothId) throw new Error('A valid booth ID is required.');
    if (message && String(message).trim()) {
      body.message = String(message).trim();
      if (body.message.length > 1000) throw new Error('The expo application message cannot exceed 1000 characters.');
    }
    return authRequest('POST', '/exhibitor/apply-expo', body);
  },
  getMyExpoApplications,
  withdrawApplication,
  getMyRejectedApplications: getApplicationStatusList('my-rejected-expos'),
  getMyApprovedApplications: getApplicationStatusList('my-approved-expos'),
  getMyWithdrawnApplications: getApplicationStatusList('my-withdraw-expos'),
  getApplicationDetails,
  uploadApplicationDocument,
  getApplicationDocuments,
  getYourPasses,
  downloadPass,
  getAvailableExhibitorBooths,
  getMyAssignedBooths,
  selectExhibitorBooth,
  updateExhibitorBooth,
  getApplications,
  getProducts,
  addProduct: product => authRequest('POST', '/exhibitor/add-products', product),
  updateProduct: (id, product) => authRequest('PUT', `/exhibitor/update-products/${exhibitorItemId(id)}`, product),
  deleteProduct: id => authRequest('DELETE', `/exhibitor/delete-product/${exhibitorItemId(id)}`),
  getStaff,
  addStaff: member => authRequest('POST', '/exhibitor/add-staff', member),
  updateStaff: (id, member) => authRequest('PUT', `/exhibitor/update-staff/${exhibitorItemId(id)}`, member),
  deleteStaff: id => authRequest('DELETE', `/exhibitor/delete-staff/${exhibitorItemId(id)}`),
  getMessages,
  sendMessage,
  approveApplication: requestId => authRequest(
    'PUT',
    `${BASE}/approve-exhibitor/${encodeURIComponent(requestId)}`
  ),
  rejectApplication: requestId => authRequest(
    'PUT',
    `${BASE}/reject-exhibitor/${encodeURIComponent(requestId)}`
  ),
  patch: (id, data) => {
    if (data?.status === 'Approved') return exhibitorApi.approveApplication(id);
    if (data?.status === 'Rejected') return exhibitorApi.rejectApplication(id);
    throw new Error('Only pending exhibitor applications can be approved or rejected.');
  },
  getRegistered,
  getRegisteredById,
  getAttendeesForPromotion,
  getPendingRequests: getRequestList('pending-exhibitor-requests'),
  getApprovedRequests: getRequestList('approved-exhibitor-requests'),
  getRejectedRequests: getRequestList('rejected-exhibitor-requests'),
  exhibitorToAttendee: userId => authRequest(
    'PUT',
    `${BASE}/exhibitor-to-attendee/${encodeURIComponent(userId)}`
  ),
  attendeeToExhibitor: (userId, data) => {
    const companyName = String(data?.companyName || data?.company || '').trim();
    if (!companyName) throw new Error('Company name is required to promote an attendee.');
    return authRequest(
      'PUT',
      `${BASE}/attendee-to-exhibitor/${encodeURIComponent(userId)}`,
      { companyName }
    );
  },
  deleteExhibitor: userId => authRequest(
    'DELETE',
    `${BASE}/delete-exhibitor/${encodeURIComponent(userId)}`
  ),
  suspend: (userId, reason) => {
    if (typeof reason !== 'string' || !reason.trim()) {
      throw new Error('A suspension reason is required.');
    }
    return authRequest(
      'PUT',
      `${BASE}/suspend-exhibitor/${encodeURIComponent(userId)}`,
      { reason: reason.trim() }
    );
  },
  getSuspended,
  reactivate: userId => authRequest(
    'PUT',
    `${BASE}/reactivate-exhibitor/${encodeURIComponent(userId)}`
  ),
  getReactivated
};