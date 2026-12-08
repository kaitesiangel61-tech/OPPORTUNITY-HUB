import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Application ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F4F9F5] text-[#14402A] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-[#14402A]/15 rounded-2xl p-6 shadow-sm">
            <h1 className="text-2xl font-bold mb-2">Something went wrong</h1>
            <p className="text-sm text-[#14402A]/80 mb-4">
              We ran into an unexpected problem loading this page. Please refresh or return to the home directory.
            </p>
            <details className="text-xs bg-[#F4F9F5] p-3 rounded-lg mb-4 border border-[#14402A]/10 break-words">
              <summary className="cursor-pointer font-semibold">Technical details</summary>
              <pre className="mt-2 whitespace-pre-wrap">{this.state.message}</pre>
            </details>
            <button
              type="button"
              onClick={() => {
                window.location.href = '/';
              }}
              className="min-h-[44px] px-5 py-2.5 rounded-lg bg-[#2E7D4F] text-white font-semibold hover:bg-[#14402A] transition-colors"
            >
              Return Home
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
