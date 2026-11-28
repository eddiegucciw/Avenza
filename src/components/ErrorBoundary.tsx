import { Component, ErrorInfo, ReactNode } from "react";

interface State { error: Error | null }

/** Shows a readable message instead of a blank page if any screen crashes. */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("AVENZA crashed:", error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="min-h-screen grid place-items-center bg-ivory px-6">
        <div className="max-w-md text-center">
          <p className="font-display text-3xl tracking-[0.25em] mb-6">AVENZA</p>
          <h1 className="text-xl mb-3">Something went wrong</h1>
          <p className="text-stone text-sm mb-6 break-words">{this.state.error.message}</p>
          <button onClick={() => { window.location.href = "/"; }}
            className="bg-gold text-ink font-semibold rounded-full px-6 py-3 text-sm hover:bg-gold-light transition-colors">
            Back to home
          </button>
        </div>
      </div>
    );
  }
}
