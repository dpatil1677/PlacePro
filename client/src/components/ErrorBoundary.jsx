import { Component } from 'react';
import { useLocation } from 'react-router-dom';

class Boundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('Page crashed:', error, info?.componentStack);
  }

  componentDidUpdate(prevProps) {
    // Moving to another page clears the error.
    if (this.state.error && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ error: null });
    }
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div role="alert" style={{ minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <div style={{ maxWidth: 420, textAlign: 'center' }}>
          <h2 style={{ fontSize: 20, fontWeight: 800, color: '#0B1224', marginBottom: 8 }}>Something went wrong on this page</h2>
          <p style={{ fontSize: 14, color: '#6b7280', marginBottom: 20 }}>
            Your data is safe. Try again, or go back to the previous page.
          </p>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
            <button className="btn btn-primary" onClick={() => this.setState({ error: null })}>Try again</button>
            <button className="btn btn-secondary" onClick={() => window.history.back()}>Go back</button>
          </div>
        </div>
      </div>
    );
  }
}

// One error shows a message for that page instead of blanking the whole app.
export default function ErrorBoundary({ children }) {
  const { pathname } = useLocation();
  return <Boundary resetKey={pathname}>{children}</Boundary>;
}
