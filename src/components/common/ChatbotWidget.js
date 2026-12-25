import { useEffect, useRef, useState } from 'react';
import { FiArrowUp, FiMessageCircle, FiX } from 'react-icons/fi';
import { useAuth } from '../../context/AuthContext';
import { chatbotApi } from '../../api/chatbotApi';

export default function ChatbotWidget() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState([
    { id: 'greeting', from: 'assistant', text: 'Hi! I’m the EventSphere AI assistant. Ask me about listed events, schedules, booths, exhibitors, accounts or support.' }
  ]);
  const endRef = useRef(null);

  useEffect(() => {
    if (open) endRef.current?.scrollIntoView?.({ behavior: 'smooth' });
  }, [messages, loading, open]);

  const submit = async event => {
    event.preventDefault();
    const question = message.trim();
    if (!question || loading) return;

    setMessages(current => [...current, { id: `${Date.now()}-user`, from: 'user', text: question }]);
    setMessage('');
    setLoading(true);
    try {
      const response = await chatbotApi.ask({ message: question, user });
      setMessages(current => [...current, { id: `${Date.now()}-assistant`, from: 'assistant', text: response.answer }]);
    } catch (error) {
      setMessages(current => [...current, { id: `${Date.now()}-error`, from: 'assistant', text: error.message || 'I couldn’t get that information right now. Please try again.' }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="chatbot-widget">
      {open && (
        <section className="chatbot-panel" aria-label="EventSphere AI assistant">
          <header className="chatbot-header">
            <span className="chatbot-avatar"><FiMessageCircle /></span>
            <div><b>EventSphere AI</b><small>Demo assistant · not a human representative</small></div>
            <button type="button" aria-label="Close assistant" onClick={() => setOpen(false)}><FiX /></button>
          </header>
          <div className="chatbot-messages" aria-live="polite">
            {messages.map(item => (
              <div className={`chatbot-message ${item.from}`} key={item.id}>
                {item.from === 'assistant' && <small>EventSphere AI</small>}
                <p>{item.text}</p>
              </div>
            ))}
            {loading && <div className="chatbot-typing" role="status">Checking event information…</div>}
            <div ref={endRef} />
          </div>
          <form className="chatbot-form" onSubmit={submit}>
            <label className="visually-hidden" htmlFor="chatbot-message">Ask the EventSphere AI assistant</label>
            <input id="chatbot-message" value={message} onChange={event => setMessage(event.target.value)} placeholder="Ask about an event, booth, schedule or account…" disabled={loading} />
            <button type="submit" aria-label="Send message" disabled={!message.trim() || loading}><FiArrowUp /></button>
          </form>
        </section>
      )}
      <button className={`chatbot-launcher ${open ? 'open' : ''}`} type="button" aria-expanded={open} aria-label={open ? 'Close AI assistant' : 'Open AI assistant'} onClick={() => setOpen(value => !value)}>
        {open ? <FiX /> : <><FiMessageCircle /><span>Ask AI</span></>}
      </button>
    </div>
  );
}
