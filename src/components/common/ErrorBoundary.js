import React from 'react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() { return { hasError: true }; }
  render() {
    if (this.state.hasError) {
      return (
        <main className="error-page">
          <h1>Something went wrong</h1>
          <p>We could not load this page. Please refresh and try again.</p>
          <button className="btn btn-primary" onClick={() => window.location.assign('/')}>Return home</button>
        </main>
      );
    }
    return this.props.children;
  }
}
