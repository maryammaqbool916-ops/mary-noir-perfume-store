import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected application error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAF8F4] text-[#1C1F26] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-black/10 p-8 space-y-4">
            <p className="text-xs tracking-[0.18em] uppercase text-[#9E814B]">MARY NOIR</p>
            <h1 className="font-serif text-3xl text-[#101B35]">Something went wrong</h1>
            <p className="text-sm text-[#525866] leading-relaxed">
              We encountered an issue completing this request. Please reload the page or sign in again.
            </p>
            <pre className="text-xs font-mono bg-[#F2EFE9] p-3 overflow-x-auto text-[#1C1F26]">
              {this.state.errorMessage.slice(0, 260)}
            </pre>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 bg-[#101B35] text-[#FAF8F4] text-sm font-medium hover:bg-[#243B63] transition-colors"
            >
              Reload Boutique
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
