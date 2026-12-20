import { Component, type ErrorInfo, type ReactNode } from 'react';
import { useRouteError } from 'react-router';

interface Props {
  fallback: ReactNode;
  children: ReactNode;
}

/** Catches rendering errors so the shell stays usable; no error details are shown to users. */
export class ErrorBoundary extends Component<Props, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('UI error', error.name, info.componentStack?.split('\n')[1]?.trim());
  }

  override render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

/** Hands rendering errors to the ErrorBoundary above the router instead of the router's default page. */
export function RethrowRouteError(): never {
  throw useRouteError();
}
