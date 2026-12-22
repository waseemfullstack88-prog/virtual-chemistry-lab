import React from 'react';

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, info) {
    // Log full details to console for debugging
    console.error('Uncaught error in component tree:', error, info);
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback;
      return (
        <div className="p-6 text-center">
          <h3 className="text-lg font-semibold">Something went wrong.</h3>
          <p className="text-sm text-slate-400 mb-4">Please refresh the page.</p>
          <button onClick={() => window.location.reload()} className="px-4 py-2 rounded bg-brand-accent text-black font-semibold">Refresh</button>
        </div>
      );
    }

    return this.props.children;
  }
}

export function CanvasErrorFallback() {
  return (
    <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center">
      <div className="mb-4 text-6xl">🔥</div>
      <h3 className="text-lg font-semibold">3D graphics unavailable</h3>
      <p className="text-sm text-slate-400 mb-4">Your device does not support 3D graphics. Please try restarting the app.</p>
      <button onClick={() => window.location.reload()} className="px-4 py-2 rounded bg-brand-accent text-black font-semibold">Reload</button>
    </div>
  );
}

export default ErrorBoundary;
