import { useEffect, useState } from 'react';
import { FiRefreshCw, FiSend } from 'react-icons/fi';
import { exhibitorApi } from '../../api/exhibitorApi';
import './exhibitorMessages.css';

const PAGE_SIZE = 20;

const formatDate = value => {
  if (!value) return 'Date unavailable';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? String(value)
    : date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
};

export default function ExhibitorMessages({ notify }) {
  const [box, setBox] = useState('inbox');
  const [page, setPage] = useState(1);
  const [messages, setMessages] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: PAGE_SIZE, total: 0, unread: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    exhibitorApi.getMessages({ box, page, limit: PAGE_SIZE })
      .then(response => {
        if (!active) return;
        setMessages(response.data);
        setPagination(response.pagination);
      })
      .catch(requestError => {
        if (!active) return;
        setMessages([]);
        setError(requestError?.message || 'Messages could not be loaded.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [box, page, refresh]);

  const submitMessage = async event => {
    event.preventDefault();
    if (sending) return;
    setSending(true);
    setError('');
    try {
      await exhibitorApi.sendMessage({ subject, body });
      setSubject('');
      setBody('');
      setBox('sent');
      setPage(1);
      setRefresh(value => value + 1);
      notify('Message sent to EventSphere organizers.');
    } catch (requestError) {
      setError(requestError?.message || 'The message could not be sent.');
    } finally {
      setSending(false);
    }
  };

  const pageCount = Math.max(1, Math.ceil(pagination.total / pagination.limit));

  return (
    <section className="exhibitor-messages">
      <header className="section-heading split">
        <div>
          <span className="eyebrow">Exhibitor workspace</span>
          <h2>Messages</h2>
          <p>Contact EventSphere organizers and review your message history.</p>
        </div>
        <button
          type="button"
          className="btn btn-outline-dark"
          onClick={() => setRefresh(value => value + 1)}
          disabled={loading}
        >
          <FiRefreshCw /> Refresh
        </button>
      </header>

      {error && (
        <p className="events-status events-error" role="alert">
          {error}
          <button type="button" className="btn btn-outline-dark" onClick={() => setRefresh(value => value + 1)}>
            Retry
          </button>
        </p>
      )}

      <form className="panel exhibitor-message-compose" onSubmit={submitMessage}>
        <h3>Send a message to organizers</h3>
        <p>Your message will appear in the organizer inbox.</p>
        <label>
          Subject
          <input
            required
            minLength={2}
            maxLength={150}
            value={subject}
            onChange={event => setSubject(event.target.value)}
          />
        </label>
        <label>
          Message
          <textarea
            required
            maxLength={5000}
            value={body}
            onChange={event => setBody(event.target.value)}
            rows={5}
          />
        </label>
        <div className="exhibitor-message-compose-footer">
          <small>{body.length}/5000 characters</small>
          <button type="submit" className="btn btn-dark" disabled={sending || !subject.trim() || !body.trim()}>
            <FiSend /> {sending ? 'Sending…' : 'Send message'}
          </button>
        </div>
      </form>

      <section className="panel exhibitor-message-list" aria-label="Message history">
        <div className="exhibitor-message-list-heading">
          <div>
            <h3>{box === 'inbox' ? 'Inbox' : 'Sent messages'}</h3>
            <p>{box === 'inbox' ? `${pagination.unread} unread` : `${pagination.total} sent`}</p>
          </div>
          <div className="exhibitor-message-tabs" role="tablist" aria-label="Message folders">
            <button
              type="button"
              role="tab"
              aria-selected={box === 'inbox'}
              className={box === 'inbox' ? 'active' : ''}
              onClick={() => { setBox('inbox'); setPage(1); }}
            >
              Inbox
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={box === 'sent'}
              className={box === 'sent' ? 'active' : ''}
              onClick={() => { setBox('sent'); setPage(1); }}
            >
              Sent
            </button>
          </div>
        </div>

        {loading
          ? <p role="status">Loading messages…</p>
          : messages.length
            ? <div className="exhibitor-message-items">
              {messages.map(message => (
                <article className="exhibitor-message-item" key={message.id}>
                  <div className="exhibitor-message-item-heading">
                    <div>
                      <h4>{message.subject || 'No subject'}</h4>
                      <p>{box === 'inbox' ? 'From' : 'To'} {message.otherName}{message.otherRole ? ` · ${message.otherRole}` : ''}</p>
                    </div>
                    <div className="exhibitor-message-item-meta">
                      {box === 'inbox' && <span className={message.readAt ? 'read' : 'unread'}>{message.readAt ? 'Read' : 'Unread'}</span>}
                      <time>{formatDate(message.createdAt)}</time>
                    </div>
                  </div>
                  <p className="exhibitor-message-body">{message.body}</p>
                </article>
              ))}
            </div>
            : !error && <p className="exhibitor-message-empty">No messages in this folder yet.</p>}

        <div className="exhibitor-message-pagination">
          <span>Page {page} of {pageCount}</span>
          <div>
            <button type="button" className="btn btn-outline-dark" disabled={loading || page <= 1} onClick={() => setPage(value => value - 1)}>
              Previous
            </button>
            <button type="button" className="btn btn-outline-dark" disabled={loading || page >= pageCount} onClick={() => setPage(value => value + 1)}>
              Next
            </button>
          </div>
        </div>
      </section>
    </section>
  );
}
