import { useCallback, useEffect, useMemo, useState } from 'react';
import { FiRefreshCw, FiSearch, FiSave } from 'react-icons/fi';
import { organizerOperationsApi } from '../../api/organizerOperationsApi';

const statuses = ['Open', 'In Progress', 'Resolved', 'Closed'];

const formatDate = value => {
  if (!value) return 'Date not recorded';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Date not recorded' : date.toLocaleString();
};

export default function SupportRequestManagement({ notify }) {
  const [requests, setRequests] = useState([]);
  const [statusChanges, setStatusChanges] = useState({});
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [workingId, setWorkingId] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await organizerOperationsApi.getSupportRequests();
      if (!Array.isArray(response?.data)) throw new Error('The support requests response was invalid.');
      setRequests(response.data);
      setStatusChanges({});
    } catch (loadError) {
      setError(loadError?.message || 'Support requests could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = useMemo(() => requests.filter(request => (
    `${request.name} ${request.email} ${request.subject} ${request.message} ${request.status}`
      .toLowerCase()
      .includes(query.trim().toLowerCase())
  )), [requests, query]);

  const saveStatus = async request => {
    const status = statusChanges[request.id] || request.status;
    if (!request.id || !statuses.includes(status) || status === request.status || workingId) return;
    setWorkingId(request.id);
    try {
      await organizerOperationsApi.updateSupportRequestStatus(request.id, status);
      setRequests(current => current.map(item => item.id === request.id ? { ...item, status } : item));
      setStatusChanges(current => {
        const next = { ...current };
        delete next[request.id];
        return next;
      });
      notify(`Support request marked ${status.toLowerCase()}.`);
    } catch (updateError) {
      notify(updateError?.message || 'Support request status could not be updated.');
    } finally {
      setWorkingId('');
    }
  };

  return (
    <section className="support-request-page">
      <div className="page-heading">
        <div>
          <span className="eyebrow">Guest care</span>
          <h1>Support requests</h1>
          <p>Track requests and keep their resolution status up to date.</p>
        </div>
        <button type="button" className="btn btn-light" disabled={loading} onClick={load}><FiRefreshCw /> Refresh</button>
      </div>
      <div className="support-request-toolbar panel">
        <label className="table-search">
          <FiSearch />
          <input aria-label="Search support requests" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search requester, subject or message" />
        </label>
        <span>{filtered.length} {filtered.length === 1 ? 'request' : 'requests'}</span>
      </div>
      {error && <p className="events-status events-error" role="alert">{error}<button type="button" className="btn btn-light" onClick={load}>Retry</button></p>}
      {loading ? <p role="status" className="empty-table">Loading support requests…</p> : (
        <div className="support-request-list">
          {filtered.map(request => {
            const selectedStatus = statusChanges[request.id] || request.status;
            const isDirty = selectedStatus !== request.status;
            return (
              <article className="support-request-card panel" key={request.id}>
                <div className="support-request-card-main">
                  <div className="support-request-card-heading">
                    <div><span className={`support-request-status status ${String(request.status).toLowerCase().replace(/\s+/g, '-')}`}>{request.status}</span><h2>{request.subject}</h2></div>
                    <time>{formatDate(request.createdAt)}</time>
                  </div>
                  <p>{request.message || 'No request details were provided.'}</p>
                  <small>{request.name}{request.email ? ` · ${request.email}` : ''}</small>
                </div>
                <div className="support-request-controls">
                  <label>
                    <span>Status</span>
                    <select
                      aria-label={`Status for ${request.subject}`}
                      value={selectedStatus}
                      disabled={!request.id || workingId === request.id}
                      onChange={event => setStatusChanges(current => ({ ...current, [request.id]: event.target.value }))}
                    >
                      {statuses.map(status => <option key={status}>{status}</option>)}
                    </select>
                  </label>
                  <button type="button" className="btn btn-dark" disabled={!isDirty || Boolean(workingId)} onClick={() => saveStatus(request)}>
                    <FiSave /> {workingId === request.id ? 'Saving…' : 'Save status'}
                  </button>
                </div>
              </article>
            );
          })}
          {!filtered.length && <div className="empty-state panel">{requests.length ? 'No requests match your search.' : 'There are no support requests.'}</div>}
        </div>
      )}
    </section>
  );
}
