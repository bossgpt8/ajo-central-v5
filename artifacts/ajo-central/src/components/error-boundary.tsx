import {
  Component,
  type ComponentType,
  type ErrorInfo,
  type ReactNode,
  useState,
} from 'react';

export interface ErrorFallbackProps {
  error: Error;
  componentStack: string;
  resetError: () => void;
}

interface ErrorBoundaryProps {
  children: ReactNode;
  FallbackComponent?: ComponentType<ErrorFallbackProps>;
  /** Changing this clears a caught error. Pass the route to recover on navigation. */
  resetKey?: unknown;
}

interface ErrorBoundaryState {
  error: Error | null;
  componentStack: string;
}

function toError(value: unknown): Error {
  if (value instanceof Error) {
    return value;
  }
  if (typeof value === 'string') {
    return new Error(value);
  }
  try {
    return new Error(JSON.stringify(value));
  } catch {
    return new Error(String(value));
  }
}

function DefaultFallback({
  error,
  componentStack,
  resetError,
}: ErrorFallbackProps) {
  const diagnostics = [
    'AJO CENTRAL browser error',
    `Page: ${window.location.pathname}`,
    `Error: ${error.name}: ${error.message || String(error)}`,
    componentStack ? `Component stack:\n${componentStack.trim()}` : '',
  ]
    .filter(Boolean)
    .join('\n\n');

  const copyDiagnostics = async (): Promise<'copied' | 'failed'> => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(diagnostics);
      } else {
        const field = document.createElement('textarea');
        field.value = diagnostics;
        field.readOnly = true;
        field.style.position = 'fixed';
        field.style.opacity = '0';
        document.body.appendChild(field);
        field.select();
        const copied = document.execCommand('copy');
        field.remove();
        if (!copied) throw new Error('Clipboard copy was unavailable.');
      }
      return 'copied';
    } catch {
      return 'failed';
    }
  };

  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'failed'>(
    'idle',
  );

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-gray-50 p-6">
      <div className="max-w-lg w-full text-center">
        <h1 className="text-xl font-semibold text-gray-900">
          Something went wrong
        </h1>
        <p className="mt-2 text-sm text-gray-600">
          This part of the app hit an error. The rest of the app is still
          running.
        </p>
        {/* Dev only: messages can carry API responses and other internals. */}
        {import.meta.env.DEV ? (
          <pre className="mt-4 overflow-x-auto rounded bg-gray-100 p-3 text-left text-xs text-gray-800">
            {error.message || String(error)}
          </pre>
        ) : null}
        <button
          type="button"
          onClick={resetError}
          className="mt-4 rounded bg-gray-900 px-4 py-2 text-sm text-white hover:bg-gray-700"
        >
          Try again
        </button>
        <div className="mt-5">
          <button
            type="button"
            onClick={() =>
              void copyDiagnostics().then((result) => setCopyStatus(result))
            }
            className="rounded border border-gray-300 bg-white px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
          >
            Copy error details
          </button>
          <p className="mt-2 text-xs text-gray-500" aria-live="polite">
            {copyStatus === 'copied'
              ? 'Copied. Review the details before sharing them.'
              : copyStatus === 'failed'
                ? 'Copy was blocked. Open technical details below and select the text.'
                : 'Details stay on this device unless you choose to copy and share them.'}
          </p>
          <details className="mt-3 text-left text-sm text-gray-600">
            <summary className="cursor-pointer">Technical details</summary>
            <pre className="mt-2 max-h-56 overflow-auto whitespace-pre-wrap rounded bg-gray-100 p-3 text-xs">
              {diagnostics}
            </pre>
          </details>
        </div>
      </div>
    </div>
  );
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { error: null, componentStack: '' };

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return { error: toError(error), componentStack: '' };
  }

  componentDidCatch(error: unknown, info: ErrorInfo): void {
    this.setState({ componentStack: info.componentStack ?? '' });
    console.error(
      'ErrorBoundary caught an error:',
      toError(error),
      info.componentStack,
    );
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps): void {
    if (
      this.state.error !== null &&
      prevProps.resetKey !== this.props.resetKey
    ) {
      this.resetError();
    }
  }

  resetError = (): void => {
    this.setState({ error: null, componentStack: '' });
  };

  render(): ReactNode {
    const { error, componentStack } = this.state;
    if (error === null) {
      return this.props.children;
    }
    const Fallback = this.props.FallbackComponent ?? DefaultFallback;
    return (
      <Fallback
        error={error}
        componentStack={componentStack}
        resetError={this.resetError}
      />
    );
  }
}
