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

  static getDerivedStateFromError(err: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: err?.message || 'Unexpected rendering error',
    };
  }

  private handleResetAndReload = () => {
    try {
      localStorage.removeItem('every_last_grain_multilevel_v1');
    } catch {
      // ignore storage errors
    }
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-[100dvh] items-center justify-center bg-stone-950 p-6 text-center text-stone-100">
          <div className="max-w-md rounded-2xl border border-rose-500/40 bg-stone-900 p-6 shadow-2xl">
            <h1 className="text-lg font-black text-rose-300">Something Went Wrong</h1>
            <p className="mt-2 text-xs text-stone-300">{this.state.message}</p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-stone-950 hover:bg-amber-400"
              >
                Reload Game
              </button>
              <button
                type="button"
                onClick={this.handleResetAndReload}
                className="rounded-xl border border-stone-700 bg-stone-800 px-4 py-2 text-xs font-bold text-stone-200 hover:bg-stone-700"
              >
                Reset Save &amp; Reload
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
