import { useEffect, useRef, useState } from 'react';
import { FiCalendar, FiUsers } from 'react-icons/fi';

const statTargets = {
  attendees: 2800,
  exhibitors: 48,
  booked: 92
};

const chartHeights = [25, 42, 36, 68, 55, 78, 92];
const compactNumberFormatter = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });
const attendeeCount = new Intl.NumberFormat('en-US').format(2840);

function prefersReducedMotion() {
  return typeof window !== 'undefined'
    && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function formatCompactNumber(value) {
  return compactNumberFormatter.format(value);
}

export default function EventOverview() {
  const visualRef = useRef(null);
  const [isVisible, setIsVisible] = useState(false);
  const [stats, setStats] = useState(() => prefersReducedMotion()
    ? statTargets
    : { attendees: 0, exhibitors: 0, booked: 0 });

  useEffect(() => {
    const visual = visualRef.current;
    if (!visual) return undefined;
    if (prefersReducedMotion() || !('IntersectionObserver' in window)) {
      setIsVisible(true);
      return undefined;
    }

    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        setIsVisible(true);
        observer.disconnect();
      }
    }, { threshold: 0.2 });
    observer.observe(visual);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!isVisible) return undefined;
    if (prefersReducedMotion()) {
      setStats(statTargets);
      return undefined;
    }

    const startTime = performance.now();
    const duration = 1150;
    let frameId;
    const countUp = now => {
      let isAnimating = false;
      const nextStats = {};
      Object.entries(statTargets).forEach(([key, target], index) => {
        const progress = Math.max(0, Math.min(1, (now - startTime - index * 150) / duration));
        const easedProgress = 1 - ((1 - progress) ** 3);
        nextStats[key] = Math.round(target * easedProgress);
        if (progress < 1) isAnimating = true;
      });
      setStats(nextStats);
      if (isAnimating) frameId = window.requestAnimationFrame(countUp);
    };

    frameId = window.requestAnimationFrame(countUp);
    return () => window.cancelAnimationFrame(frameId);
  }, [isVisible]);

  const statItems = [
    { key: 'attendees', label: 'Attendees', display: formatCompactNumber(stats.attendees), accessibleValue: '2,800' },
    { key: 'exhibitors', label: 'Exhibitors', display: stats.exhibitors, accessibleValue: '48' },
    { key: 'booked', label: 'Booked', display: `${stats.booked}%`, accessibleValue: '92 percent' }
  ];

  return (
    <div ref={visualRef} className={`hero-visual${isVisible ? ' is-visible' : ''}`} aria-label="Event management preview">
      <div className="hero-orbit orbit-one" aria-hidden="true" />
      <div className="hero-orbit orbit-two" aria-hidden="true" />
      <div className="hero-card main-preview">
        <div className="preview-head">
          <span className="preview-logo">ES</span>
          <div><b>Event overview</b><small>Tech Expo 2026</small></div>
        </div>
        <div className="preview-stats" aria-label="Event statistics">
          {statItems.map((stat, index) => (
            <div
              className={`preview-stat${stats[stat.key] === statTargets[stat.key] ? ' is-complete' : ''}`}
              key={stat.key}
              style={{ '--stat-delay': `${index * 110}ms` }}
              role="group"
              aria-label={`${stat.accessibleValue} ${stat.label.toLowerCase()}`}
            >
              <span className="preview-stat-value" aria-hidden="true">{stat.display}</span>
              <small>{stat.label}</small>
            </div>
          ))}
        </div>
        <div className="preview-chart" role="img" aria-label="Illustrative event booking trend">
          {chartHeights.map((height, index) => (
            <span
              key={index}
              aria-hidden="true"
              style={{ '--bar-height': `${height}%`, '--bar-delay': `${420 + index * 100}ms` }}
            />
          ))}
        </div>
      </div>
      <div className="floating-card booking-card">
        <span className="icon-box"><FiCalendar aria-hidden="true" /></span>
        <div><small>Next session</small><b>Opening keynote</b></div>
      </div>
      <div className="floating-card people-card" role="group" aria-label="2,840 attendees">
        <FiUsers aria-hidden="true" />
        <b aria-hidden="true">{attendeeCount}</b>
        <small>attendees</small>
      </div>
    </div>
  );
}
