import { Component, type ErrorInfo, type ReactNode } from 'react';
import { RotateCcw } from 'lucide-react';

interface State {
  error: Error | null;
}

/**
 * Last line of defence: a render crash must never leave a blank screen. The
 * library itself is safe in IndexedDB, so reloading always recovers the data.
 */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[sitedeck] render error', error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="flex min-h-dvh items-center justify-center p-6">
        <div className="glass-strong w-full max-w-md rounded-3xl p-6 text-center">
          <h1 className="text-display text-lg text-ink">Something went wrong</h1>
          <p className="mt-2 text-[13px] leading-relaxed text-ink-muted">
            SiteDeck hit an unexpected error. Your library is stored on this device and is not
            affected.
          </p>
          <pre className="mt-3 max-h-32 overflow-auto rounded-xl bg-surface-soft p-2.5 text-left text-[11px] text-ink-muted">
            {this.state.error.message}
          </pre>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-4 inline-flex h-11 items-center gap-2 rounded-full bg-accent px-5 text-[14px] font-medium text-accent-contrast"
          >
            <RotateCcw className="size-4" />
            Reload SiteDeck
          </button>
        </div>
      </div>
    );
  }
}
