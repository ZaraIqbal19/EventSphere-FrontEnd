import { useCallback, useEffect, useMemo, useState } from 'react';
import { FiMail, FiRefreshCw, FiSearch } from 'react-icons/fi';
import { organizerOperationsApi } from '../../api/organizerOperationsApi';

const formatDate = value => {
  if (!value) return 'Date not recorded';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Date not recorded' : date.toLocaleString();
};

export default function OrganizerInbox() {
  const [messages, setMessages] = useState([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await organizerOperationsApi.getInbox();
      if (!Array.isArray(response?.data)) throw new Error('The organizer inbox response was invalid.');
      setMessages(response.data);
    } catch (loadError) {
      setError(loadError?.message || 'Organizer inbox could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = useMemo(() => messages.filter(message => (
    `${message.sender} ${message.email} ${message.subject} ${message.message}`
      .toLowerCase()
      .includes(query.trim().toLowerCase())
  )), [messages, query]);

  return (
    <section className="organizer-inbox-page">
      <div className="page-heading">
        <div>
          <span className="eyebrow">Organizer communication</span>
          <h1>Inbox</h1>
          <p>Messages and inquiries received by your organizer team.</p>
        </div>
        <button type="button" className="btn btn-light" disabled={loading} onClick={load}><FiRefreshCw /> Refresh</button>
      </div>
      <div className="organizer-inbox-toolbar panel">
        <label className="table-search">
          <FiSearch />
          <input aria-label="Search inbox" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search sender, subject or message" />
        </label>
        <span>{filtered.length} {filtered.length === 1 ? 'message' : 'messages'}</span>
      </div>
      {error && <p className="events-status events-error" role="alert">{error}<button type="button" className="btn btn-light" onClick={load}>Retry</button></p>}
      {loading ? <p role="status" className="empty-table">Loading inbox…</p> : (
        <div className="organizer-inbox-list">
          {filtered.map((message, index) => (
            <article className="organizer-inbox-card panel" key={message.id || `${message.email}-${index}`}>
              <span className="organizer-inbox-icon"><FiMail /></span>
              <div className="organizer-inbox-content">
                <div className="organizer-inbox-heading">
                  <div><h2>{message.subject}</h2><span>{message.sender}{message.email ? ` · ${message.email}` : ''}</span></div>
                  <time>{formatDate(message.createdAt)}</time>
                </div>
                <p>{message.message || 'No message content was provided.'}</p>
              </div>
            </article>
          ))}
          {!filtered.length && <div className="empty-state panel">{messages.length ? 'No messages match your search.' : 'Your organizer inbox is clear.'}</div>}
        </div>
      )}
    </section>
  );
}
