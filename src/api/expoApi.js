import { authRequest, send } from './apiClient';
import { createService } from './serviceFactory';

const BASE = '/organizer';
const toUiStatus = { draft: 'Planning', published: 'Published', completed: 'Completed', cancelled: 'Cancelled' };
const toApiStatus = { Planning: 'draft', Published: 'published', Completed: 'completed', Cancelled: 'cancelled' };
const idFrom = value => {
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  const id = value?.toHexString?.()
    || value?.$oid
    || value?._id
    || value?.id
    || value?.expoId
    || value?.ExpoId
    || value?.ExpoID
    || value?.expoID
    || value?.userId
    || value?.UserId;
  return id == null || id === value ? '' : idFrom(id);
};

const pad = n => String(n).padStart(2, '0');
const splitDate = iso => {
  if (!iso) return { date: '', time: '' };
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return { date: '', time: '' };
  return {
    date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
    time: `${pad(d.getHours())}:${pad(d.getMinutes())}`
  };
};
const toIso = (date, time) => new Date(`${date}T${time}`).toISOString();

const toExpo = (expo, extra = {}) => {
  const source = expo || {};
  const start = splitDate(source.startDate || source.StartDate);
  const end = splitDate(source.endDate || source.EndDate);
  const rawStatus = source.status ?? source.Status;
  const imageUrl = source.imageUrl || source.imageURL || source.coverImageUrl
    || source.coverImage || source.bannerImage || source.bannerUrl
    || (typeof source.image === 'string' ? source.image : source.image?.url)
    || '';
  return {
    ...source,
    id: idFrom(source._id || source.id || source.expoId || source.ExpoId || source.ExpoID || source.expoID),
    organizerId: idFrom(
      source.organizerId
      || source.organizerID
      || source.OrganizerId
      || source.OrganizerID
      || source.organizer
      || source.Organizer
      || source.createdBy
      || source.CreatedBy
      || source.ownerId
      || source.OwnerId
      || source.userId
      || source.UserId
    ),
    status: toUiStatus[String(rawStatus || '').toLowerCase()] || rawStatus || 'Planning',
    imageUrl: source.imageUrl || source.imageURL || source.coverImageUrl || source.bannerUrl || source.image?.url || source.Image?.url || '',
    date: start.date,
    startTime: start.time,
    endDate: end.date,
    endTime: end.time,
    imageUrl,
    exhibitors: source.exhibitors ?? source.Exhibitors ?? 0,
    attendees: source.attendees ?? source.Attendees ?? 0,
    ...extra
  };
};

// The backend schema is strict: send only the fields it knows.
const toBody = form => {
  const body = {};
  ['title', 'theme', 'location', 'description'].forEach(key => {
    if (form[key] !== undefined) body[key] = form[key];
  });
  [
    'ticketPrice',
    'ticketCapacity',
    'standardTicketPrice',
    'standardTicketCapacity',
    'vipTicketPrice',
    'vipTicketCapacity',
    'premiumTicketPrice',
    'premiumTicketCapacity',
    'currency',
    'ticketTypes'
  ].forEach(key => {
    if (form[key] !== undefined) body[key] = form[key];
  });
  if (form.date) body.startDate = toIso(form.date, form.startTime || '09:00');
  if (form.endDate) body.endDate = toIso(form.endDate, form.endTime || '18:00');
  return body;
};

const toRequestBody = (form, extraFields = {}) => {
  const body = { ...toBody(form), ...extraFields };
  if (!form.imageFile) return body;
  if (typeof File === 'undefined' || !(form.imageFile instanceof File)) {
    throw new Error('Choose a valid expo image file.');
  }

  const formData = new FormData();
  Object.entries(body).forEach(([key, value]) => {
    formData.append(key, key === 'ticketTypes' ? JSON.stringify(value) : String(value));
  });
  formData.append('image', form.imageFile);
  return formData;
};

const listManagedFrom = async endpoint => {
  const all = [];
  let total = 0;
  let page = 1;
  do {
    const { data: response } = await authRequest('GET', `${BASE}${endpoint}?page=${page}&limit=50`);
    const data = response?.data || response;
    const expos = Array.isArray(data) ? data : data?.Expos || data?.expos;
    if (!Array.isArray(expos)) throw new Error('The organizer expos response did not contain an expo list.');
    all.push(...expos);
    total = Number(data?.Total ?? data?.total ?? all.length);
    if (!expos.length || all.length >= total) break;
    page += 1;
  } while (Number.isFinite(total) && all.length < total);
  return { data: all.map(expo => toExpo(expo)) };
};

const listManaged = () => listManagedFrom('/expos');
const listDraft = () => listManagedFrom('/draft-expos');
const listPublishedManaged = () => listManagedFrom('/published-expos');

const getExpoFromResponse = response => {
  const data = response?.data || response;
  if (data?.Expo) return data.Expo;
  if (data?.expo) return data.expo;
  if (data?.Data?.Expo) return data.Data.Expo;
  if (data?.Data?.expo) return data.Data.expo;
  if (data?.Data && typeof data.Data === 'object' && !Array.isArray(data.Data)) return data.Data;
  if (data?.data?.Expo) return data.data.Expo;
  if (data?.data?.expo) return data.data.expo;
  if (data?.data && typeof data.data === 'object' && !Array.isArray(data.data)) return data.data;
  return data;
};

const getManaged = async id => {
  const { data } = await authRequest('GET', `${BASE}/expos/${id}`);
  const response = data?.data || data;
  return { data: toExpo(getExpoFromResponse(response), { exhibitors: response.BoothsAssigned }) };
};

const createManaged = async form => {
<<<<<<< HEAD
  const { data } = await authRequest('POST', `${BASE}/create-expos`, toRequestBody(form));
=======
  const body = toBody(form);
  if (form.imageFile) {
    const multipart = new FormData();
    Object.entries(body).forEach(([key, value]) => {
      if (key === 'ticketTypes') multipart.append(key, JSON.stringify(value));
      else if (value !== undefined) multipart.append(key, typeof value === 'object' ? JSON.stringify(value) : String(value));
    });
    multipart.append('image', form.imageFile);
    const { data } = await authRequest('POST', `${BASE}/create-expos`, multipart);
    const created = getExpoFromResponse(data);
    return { data: toExpo(created) };
  }
  const { data } = await authRequest('POST', `${BASE}/create-expos`, body);
>>>>>>> 96202f8ed36338c89d2f9391e15e9dce508950cd
  const created = getExpoFromResponse(data);
  return { data: toExpo(created) };
};

const putExpo = async (id, body) => {
  const { data } = await authRequest('PUT', `${BASE}/update-expo/${id}`, body);
  const expo = getExpoFromResponse(data);
  return { data: expo?.startDate || expo?.endDate ? toExpo(expo) : expo };
};

<<<<<<< HEAD
const updateManaged = (id, form) => putExpo(
  id,
  toRequestBody(form, toApiStatus[form.status] ? { status: toApiStatus[form.status] } : {})
);
=======
const updateManaged = (id, form) => {
  const body = {
    ...toBody(form),
    ...(toApiStatus[form.status] && { status: toApiStatus[form.status] })
  };
  if (form.imageFile) {
    const multipart = new FormData();
    Object.entries(body).forEach(([key, value]) => {
      if (key === 'ticketTypes') multipart.append(key, JSON.stringify(value));
      else if (value !== undefined) multipart.append(key, typeof value === 'object' ? JSON.stringify(value) : String(value));
    });
    multipart.append('image', form.imageFile);
    return putExpo(id, multipart);
  }
  return putExpo(id, body);
};
>>>>>>> 96202f8ed36338c89d2f9391e15e9dce508950cd

const archiveManaged = async id => {
  const { data } = await authRequest('DELETE', `${BASE}/delete-expo/${id}`);
  const response = data?.data || data;
  return { data: { archived: response.Action !== 'deleted' } };
};

const publishManaged = id => authRequest('PUT', `${BASE}/publish-expo/${id}/`);

const getCurrentRole = () =>
  JSON.parse(localStorage.getItem('eventsphere_user') || 'null')?.role?.toLowerCase();

const isAttendee = () => getCurrentRole() === 'attendee';

const fromAttendee = expo => {
  const id = idFrom(expo?._id ?? expo?.id ?? expo?.expoId ?? expo?.ExpoId ?? expo?.ExpoID ?? expo?.expoID);
  if (!id.trim()) {
    throw new Error('The attendee expo response did not contain a valid expo ID.');
  }
  return toExpo(expo, { id: id.trim() });
};

const listAttendeeExpos = async endpoint => {
  const { data: response } = await authRequest('GET', endpoint);
  const data = response?.data?.data || response?.Data?.Expos || response?.data || response;
  const expos = Array.isArray(data)
    ? data
    : data?.Expos || data?.expos || data?.UpcomingExpos || data?.upcomingExpos
      || response?.Expos || response?.expos || response?.UpcomingExpos || response?.upcomingExpos;
  if (!Array.isArray(expos)) {
    throw new Error('The attendee expos response did not contain an expo list.');
  }
  return { data: expos.map(fromAttendee) };
};

const listEvents = async () => {
  const role = JSON.parse(localStorage.getItem('eventsphere_user') || 'null')?.role?.toLowerCase();
  if (role === 'organizer') return listManaged();
  if (role === 'attendee') return listAttendeeExpos('/attendee/expos');
  return listPublicExpos();
};

const listUpcomingEvents = () => listAttendeeExpos('/attendee/upcoming-expos');

const listPublicExpos = async () => {
  const { data: response } = await send('GET', '/public/expos');
  const data = response?.data || response;
  const expos = Array.isArray(data) ? data : data?.Expos || data?.expos;
  if (!Array.isArray(expos)) {
    throw new Error('The public expos response did not contain an expo list.');
  }
  return { data: expos.map(fromAttendee) };
};

const toExpoApplication = application => ({
  ...application,
  id: application.applicationId || application.ApplicationId || application.expoApplicationId || application.ExpoApplicationId || application._id || application.id || '',
  expoId: application.expoId || application.ExpoId || application.expoID || application.ExpoID || application.expo?._id || application.Expo?._id || '',
  title: application.expoTitle || application.ExpoTitle || application.title || application.Title || application.name || application.expo?.title || application.Expo?.Title || 'Untitled expo',
  organizerName: application.organizerName || application.OrganizerName || application.applicantName || application.ApplicantName || application.organizer?.name || application.Organizer?.Name || '',
  email: application.email || application.Email || application.organizer?.email || application.Organizer?.Email || '',
  status: application.status || application.Status || 'Pending'
});

const expoApplicationList = async endpoint => {
  const { data: response } = await authRequest('GET', `${BASE}/${endpoint}`);
  const data = response?.data || response;
  const applications = Array.isArray(data)
    ? data
    : ['Applications', 'ExpoApplications', 'ApprovedApplications', 'RejectedApplications', 'Data', 'applications', 'expoApplications', 'data']
      .map(key => data?.[key])
      .find(Array.isArray);
  if (!Array.isArray(applications)) {
    throw new Error('The expo applications response did not contain an application list.');
  }
  return { data: applications.map(toExpoApplication) };
};

const getExpoApplications = () => expoApplicationList('expo-applications');
const getApprovedExpoApplications = () => expoApplicationList('approved-expo-applications');
const getRejectedExpoApplications = () => expoApplicationList('rejected-expo-applications');

const getExpoApplication = async expoId => {
  if (expoId == null || !String(expoId).trim()) throw new Error('A valid expo ID is required.');
  const { data: response } = await authRequest(
    'GET',
    `${BASE}/expo-applications/${encodeURIComponent(String(expoId).trim())}`
  );
  const data = response?.data || response;
  const application = data?.Application || data?.ExpoApplication || data?.application || data?.Data || data;
  if (!application || typeof application !== 'object') {
    throw new Error('The expo application details response was invalid.');
  }
  return { data: toExpoApplication(application) };
};

const reviewExpoApplication = (applicationId, status) => {
  if (applicationId == null || !String(applicationId).trim()) {
    throw new Error('A valid expo application ID is required.');
  }
  const endpoint = status === 'approved' ? 'approve-expo-application' : 'reject-expo-application';
  return authRequest(
    'PUT',
    `${BASE}/${endpoint}/${encodeURIComponent(String(applicationId).trim())}`,
    { status }
  );
};

const getExpoApplicationDocuments = async applicationId => {
  if (applicationId == null || !String(applicationId).trim()) throw new Error('A valid application ID is required.');
  const { data: response } = await authRequest(
    'GET',
    `${BASE}/expo-applications-documents/${encodeURIComponent(String(applicationId).trim())}`
  );
  const data = response?.data || response;
  const documents = Array.isArray(data)
    ? data
    : ['Documents', 'Data', 'documents', 'data']
      .map(key => data?.[key])
      .find(Array.isArray);
  if (!Array.isArray(documents)) {
    throw new Error('The expo application documents response did not contain a document list.');
  }
  return {
    data: documents.map(document => ({
      ...document,
      id: document.docId || document.DocId || document.DocID || document.documentId || document.DocumentId || document.DocumentID || document._id || document.id || '',
      name: document.name || document.fileName || document.originalName || document.DocumentName || 'Application document'
    }))
  };
};

const getExpoApplicationDocumentUrl = async (applicationId, documentId) => {
  if (applicationId == null || !String(applicationId).trim() || documentId == null || !String(documentId).trim()) {
    throw new Error('A valid application ID and document ID are required.');
  }
  const { data: response } = await authRequest(
    'GET',
    `${BASE}/expo-application/${encodeURIComponent(String(applicationId).trim())}/${encodeURIComponent(String(documentId).trim())}`
  );
  const responseData = response?.data || response;
  const data = responseData?.Data || responseData?.data || responseData;
  const url = data?.url || data?.URL || data?.documentUrl || data?.DocumentUrl || data?.DocumentURL
    || data?.documentURL || data?.downloadUrl || data?.DownloadUrl || data?.fileUrl || data?.FileUrl;
  if (typeof url !== 'string' || !url.trim()) {
    throw new Error('The application document response did not contain a document URL.');
  }
  let parsedUrl;
  try {
    parsedUrl = new URL(url.trim(), process.env.REACT_APP_API_URL);
  } catch {
    throw new Error('The application document response contained an invalid URL.');
  }
  if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
    throw new Error('The application document URL must use HTTP or HTTPS.');
  }
  return { data: { url: parsedUrl.href } };
};

const getEvent = async id => {
  if (id == null || !String(id).trim()) throw new Error('A valid expo ID is required.');
  const expoId = encodeURIComponent(String(id).trim());
  if (isAttendee()) {
    const { data } = await authRequest('GET', `/attendee/expos/${expoId}`);
    const response = data?.data || data;
    const expo = response?.Expo || response?.expo || response;
    return {
      data: {
        ...fromAttendee(expo),
        registered: response?.Registered ?? response?.registered
      }
    };
  }
  if (getCurrentRole() === 'exhibitor') {
    const { data } = await authRequest('GET', `/exhibitor/expo-details/${expoId}`);
    return { data: fromAttendee(getExpoFromResponse(data)) };
  }

  const { data } = await listPublicExpos();
  const expo = data.find(item => item.id === String(id).trim());
  if (!expo) throw new Error('Expo not found.');
  return { data: expo };
};


export const expoApi = {
  ...createService('expos'),
  list: listEvents,
  listUpcoming: listUpcomingEvents,
  get: getEvent,
  register: id => authRequest('POST', `/attendee/register-expo/${encodeURIComponent(id)}`),
  unregister: id => authRequest('DELETE', `/attendee/cancel-expo-registration/${encodeURIComponent(id)}`),
  listManaged,
  listDraft,
  listPublishedManaged,
  getManaged,
  createManaged,
  create: createManaged,
  publishManaged,
  updateManaged,
  archiveManaged,
  getExpoApplications,
  getApprovedExpoApplications,
  getRejectedExpoApplications,
  getExpoApplication,
  approveExpoApplication: applicationId => reviewExpoApplication(applicationId, 'approved'),
  rejectExpoApplication: applicationId => reviewExpoApplication(applicationId, 'rejected'),
  getExpoApplicationDocuments,
  getExpoApplicationDocumentUrl
};