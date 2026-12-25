import { useState } from 'react';
import { FiMail, FiPhone } from 'react-icons/fi';
import PublicFooter from '../components/common/PublicFooter';
import PublicNav from '../components/common/PublicNav';

const mapEmbedUrl = 'https://www.openstreetmap.org/export/embed.html?bbox=66.92%2C24.78%2C67.10%2C24.93&layer=mapnik&marker=24.8607%2C67.0011';
const mapPageUrl = 'https://www.openstreetmap.org/?mlat=24.8607&mlon=67.0011#map=12/24.8607/67.0011';

const faqs = [
  {
    question: 'How do I create an account?',
    answer: 'Choose Get started and complete the registration form. New accounts are attendee accounts by default.'
  },
  {
    question: 'How can my company become an exhibitor?',
    answer: 'Create an attendee account, then choose Become an Exhibitor from your dashboard and add your company details.'
  },
  {
    question: 'How do I reset my password?',
    answer: 'On the sign-in page, choose Forgot password and follow the instructions to reset your password.'
  },
  {
    question: 'Where can I get help with an event?',
    answer: 'Contact the EventSphere team by email or phone. Include the event name and a short description of what you need.'
  }
];

export default function ContactPage() {
  const [submitted, setSubmitted] = useState(false);

  const submitForm = event => {
    event.preventDefault();
    setSubmitted(true);
  };

  return (
    <div className="landing-page">
      <PublicNav />
      <main className="content-section contact-content">
        <header className="section-heading">
          <span className="eyebrow">We're here to help</span>
          <h1>Help &amp; Support</h1>
          <p>Browse common questions or contact the EventSphere support team.</p>
        </header>
        <div className="contact-grid">
          <section className="contact-form-card" aria-labelledby="contact-form-heading">
            <h2 id="contact-form-heading">Send us a message</h2>
            <p className="contact-form-note">Demo form: messages are not sent or stored.</p>
            <form className="contact-form" onSubmit={submitForm} onChange={() => setSubmitted(false)}>
              <label htmlFor="contact-name">Name
                <input id="contact-name" name="name" autoComplete="name" required />
              </label>
              <label htmlFor="contact-email">Email address
                <input id="contact-email" name="email" type="email" autoComplete="email" required />
              </label>
              <label htmlFor="contact-subject">Subject
                <input id="contact-subject" name="subject" required />
              </label>
              <label htmlFor="contact-message">Message
                <textarea id="contact-message" name="message" rows="5" required />
              </label>
              <button className="btn btn-dark" type="submit">Submit message</button>
            </form>
            {submitted && <p className="contact-form-status" role="status">Form validated. This demo did not send your message.</p>}
          </section>
          <div className="contact-sidebar">
            <section className="contact-location-card" aria-labelledby="contact-location-heading">
              <h2 id="contact-location-heading">Our location</h2>
              <p>Karachi, Pakistan <span className="contact-demo-tag">Demo location</span></p>
              <iframe
                className="contact-map"
                title="Map showing Karachi, Pakistan"
                src={mapEmbedUrl}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
              <a className="contact-map-link" href={mapPageUrl} target="_blank" rel="noreferrer">View larger map</a>
            </section>
            <aside className="contact-support-card">
              <h2>Still need help?</h2>
              <p>Contact our team using these demo details.</p>
              <a href="mailto:hello@eventsphere.com"><FiMail /> hello@eventsphere.com</a>
              <a href="tel:+923000000000"><FiPhone /> +92 300 000 0000</a>
            </aside>
          </div>
        </div>
        <section className="contact-faqs" aria-labelledby="faq-heading">
          <h2 id="faq-heading">Frequently asked questions</h2>
          {faqs.map(({ question, answer }) => (
            <details className="contact-faq-item" key={question}>
              <summary>{question}</summary>
              <p>{answer}</p>
            </details>
          ))}
        </section>
      </main>
      <PublicFooter />
    </div>
  );
}
