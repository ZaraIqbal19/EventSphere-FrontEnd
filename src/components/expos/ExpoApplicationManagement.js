import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FiCheck, FiEye, FiFileText, FiRefreshCw, FiSearch, FiX } from 'react-icons/fi';
import { expoApi } from '../../api/expoApi';
import ConfirmDialog from '../common/ConfirmDialog';
import './expoApplicationManagement.css';

const views = [
  ['applications', 'All applications', expoApi.getExpoApplications],
  ['approved', 'Approved', expoApi.getApprovedExpoApplications],
  ['rejected', 'Rejected', expoApi.getRejectedExpoApplications]
];

const valueFrom = (item, keys) => {
  for (const key of keys) {
    const value = item?.[key];
    if (value !== null && value !== undefined && value !== '') return value;
  }
  return '';
};

const getApplicationId = item => valueFrom(item, ['applicationId', 'ApplicationId', 'id', '_id']);
const getExpoId = item => valueFrom(item, ['expoId', 'ExpoId', 'expoID', 'ExpoID']);
const statusClass = value => String(value || 'pending').toLowerCase().replace(/\s+/g, '-');

export default function ExpoApplicationManagement({ notify }) {
  const [view, setView] = useState('applications');
  const [items, setItems] = useState([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [documents, setDocuments] = useState([]);
  const [documentsLoading, setDocumentsLoading] = useState(false);
  const [documentError, setDocumentError] = useState('');
  const [documentLink, setDocumentLink] = useState(null);
  const [confirmReject, setConfirmReject] = useState(null);
  const [workingId, setWorkingId] = useState('');
  const requestId = useRef(0);

  const load = useCallback(async (selectedView = view) => {
    const currentRequest = ++requestId.current;
    const loader = views.find(([key]) => key === selectedView)?.[2];
    if (!loader) throw new Error('The selected expo application view is not supported.');
    setLoading(true);
    setError('');
    try {
      const response = await loader();
      if (!Array.isArray(response?.data)) {
        throw new Error('The expo applications response did not contain an application list.');
      }
      if (currentRequest === requestId.current) setItems(response.data);
    } catch (loadError) {
      if (currentRequest === requestId.current) {
        setItems([]);
        setError(loadError?.message || 'Expo applications could not be loaded.');
      }
    } finally {
      if (currentRequest === requestId.current) setLoading(false);
    }
  }, [view]);

  useEffect(() => {
    load(view);
  }, [load, view]);

  const filtered = useMemo(() => items.filter(item => (
    `${item.title || ''} ${item.organizerName || ''} ${item.name || ''} ${item.email || ''} ${item.status || ''} ${item.id || ''}`
      .toLowerCase()
      .includes(query.trim().toLowerCase())
  )), [items, query]);

  const openDetails = async item => {
    setSelected(item);
    setDetailLoading(true);
    setDocuments([]);
    setDocumentError('');
    setDocumentLink(null);
    const expoId = getExpoId(item);
    const applicationId = getApplicationId(item);
    if (!expoId || !applicationId) {
      setDetailLoading(false);
      notify('This application does not include both an application ID and expo ID.');
      return;
    }
    try {
      const response = await expoApi.getExpoApplication(expoId);
      setSelected(current => current?.id === item.id ? { ...current, ...response.data } : current);
    } catch (detailError) {
      notify(detailError?.message || 'Expo application details could not be loaded.');
    } finally {
      setDetailLoading(false);
    }
    setDocumentsLoading(true);
    try {
      const response = await expoApi.getExpoApplicationDocuments(applicationId);
      setDocuments(response.data);
    } catch (loadError) {
      setDocumentError(loadError?.message || 'Application documents could not be loaded.');
    } finally {
      setDocumentsLoading(false);
    }
  };

  const review = async (item, status) => {
    const applicationId = getApplicationId(item);
    if (!applicationId) {
      notify('This application does not include a valid application ID.');
      return;
    }
    setWorkingId(String(applicationId));
    try {
      if (status === 'approved') await expoApi.approveExpoApplication(applicationId);
      else await expoApi.rejectExpoApplication(applicationId);
      notify(`Expo application ${status}.`);
      setConfirmReject(null);
      await load(view);
    } catch (reviewError) {
      notify(reviewError?.message || `Expo application could not be ${status}.`);
    } finally {
      setWorkingId('');
    }
  };

  const getDocumentLink = async document => {
    const applicationId = getApplicationId(selected);
    if (!applicationId || !document.id) {
      setDocumentError('This document does not include a valid application or document ID.');
      return;
    }
    setDocumentError('');
    setDocumentLink(null);
    setWorkingId(`document:${document.id}`);
    try {
      const response = await expoApi.getExpoApplicationDocumentUrl(applicationId, document.id);
      setDocumentLink({ name: document.name, url: response.data.url });
    } catch (loadError) {
      setDocumentError(loadError?.message || 'The document link could not be loaded.');
    } finally {
      setWorkingId('');
    }
  };

  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">Organizer review</span>
          <h1>Expo application management</h1>
          <p>Review submitted expos, inspect applicant details, and open supporting documents.</p>
        </div>
      </div>

      <div className="table-panel panel">
        <div className="table-toolbar expo-application-toolbar">
          <div className="table-search">
            <FiSearch />
            <input
              aria-label="Search expo applications"
              value={query}
              onChange={event => setQuery(event.target.value)}
              placeholder="Search expo, organizer or email"
            />
          </div>
          <label className="expo-application-filter">
            <span className="visually-hidden">Expo application status</span>
            <select aria-label="Expo application status" value={view} onChange={event => setView(event.target.value)}>
              {views.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
          </label>
          <button type="button" className="btn btn-light" disabled={loading} onClick={() => load(view)}>
            <FiRefreshCw /> Refresh
          </button>
        </div>

        {error && (
          <p className="events-status events-error" role="alert">
            {error}
            <button type="button" className="btn btn-light" onClick={() => load(view)}>Retry</button>
          </p>
        )}
        {loading ? (
          <p className="empty-table" role="status">Loading expo applications…</p>
        ) : (
          <div className="table-responsive">
            <table>
              <thead>
                <tr><th>Expo</th><th>Organizer</th><th>Submitted</th><th>Status</th><th>Actions</th></tr>
              </thead>
              <tbody>
                {filtered.map(item => {
                  const applicationId = getApplicationId(item);
                  const pending = !['approved', 'rejected'].includes(String(item.status).toLowerCase());
                  const isWorking = workingId === String(applicationId);
                  return (
                    <tr key={applicationId || item.expoId || item.title}>
                      <td>
                        <b>{item.title || 'Untitled expo'}</b>
                        <small>{item.location || item.theme || item.expoId || '—'}</small>
                      </td>
                      <td>{item.organizerName || item.applicantName || item.name || item.email || '—'}</td>
                      <td>{item.createdAt ? new Date(item.createdAt).toLocaleDateString() : '—'}</td>
                      <td><span className={`status ${statusClass(item.status)}`}>{item.status || 'Pending'}</span></td>
                      <td>
                        <div className="row-actions expo-application-actions">
                          <button type="button" aria-label={`View ${item.title || 'expo'} application`} onClick={() => openDetails(item)}>
                            <FiEye />
                          </button>
                          {pending && (
                            <>
                              <button
                                type="button"
                                className="approve"
                                aria-label={`Approve ${item.title || 'expo'} application`}
                                disabled={isWorking}
                                onClick={() => review(item, 'approved')}
                              >
                                <FiCheck />
                              </button>
                              <button
                                type="button"
                                aria-label={`Reject ${item.title || 'expo'} application`}
                                disabled={isWorking}
                                onClick={() => setConfirmReject(item)}
                              >
                                <FiX />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {filtered.length === 0 && <div className="empty-table">No expo applications match this view.</div>}
          </div>
        )}
      </div>

      {selected && (
        <div className="dialog-backdrop" role="presentation" onMouseDown={event => event.target === event.currentTarget && setSelected(null)}>
          <section className="form-dialog expo-application-dialog" role="dialog" aria-modal="true" aria-labelledby="expo-application-detail-title">
            <div className="dialog-title">
              <h3 id="expo-application-detail-title">{selected.title || 'Expo application'}</h3>
              <button type="button" aria-label="Close expo application details" onClick={() => setSelected(null)}>×</button>
            </div>
            {detailLoading ? <p role="status">Loading application details…</p> : (
              <dl className="expo-application-detail-grid">
                {[
                  ['Organizer', selected.organizerName || selected.applicantName || selected.name],
                  ['Email', selected.email],
                  ['Location', selected.location],
                  ['Theme', selected.theme],
                  ['Status', selected.status],
                  ['Description', selected.description],
                  ['Application ID', getApplicationId(selected)],
                  ['Expo ID', getExpoId(selected)]
                ].filter(([, value]) => value).map(([label, value]) => (
                  <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
                ))}
              </dl>
            )}
            <section className="expo-application-documents" aria-label="Application documents">
              <h4><FiFileText /> Supporting documents</h4>
              {documentsLoading ? <p role="status">Loading documents…</p> : (
                <>
                  {documentError && <p className="events-status events-error" role="alert">{documentError}</p>}
                  {documents.length ? (
                    <ul>
                      {documents.map(document => (
                        <li key={document.id || document.name}>
                          <span>{document.name}</span>
                          <button
                            type="button"
                            className="btn btn-light"
                            disabled={workingId === `document:${document.id}`}
                            onClick={() => getDocumentLink(document)}
                          >
                            {workingId === `document:${document.id}` ? 'Loading…' : 'Get preview link'}
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : !documentError && <p className="expo-documents-empty">No supporting documents were submitted.</p>}
                  {documentLink && (
                    <a className="expo-document-link" href={documentLink.url} target="_blank" rel="noreferrer">
                      Open {documentLink.name}
                    </a>
                  )}
                </>
              )}
            </section>
          </section>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmReject)}
        title="Reject expo application?"
        message={`Reject "${confirmReject?.title || 'this expo'}"? The applicant will see the application status as rejected.`}
        confirmLabel="Reject application"
        confirmDisabled={Boolean(workingId)}
        onCancel={() => !workingId && setConfirmReject(null)}
        onConfirm={() => review(confirmReject, 'rejected')}
      />
    </>
  );
}
