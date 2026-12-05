import { Component, type ReactNode } from "react";
import { Button } from "./ui/button";

export interface PageErrorBoundaryProps {
  /** The address. A new one tries the page again, so the header's links still work. */
  resetKey: string;
  children: ReactNode;
}

interface PageErrorBoundaryState {
  failed: boolean;
  /** The address the boundary last drew for. */
  resetKey: string;
}

/** Around the routes (App.tsx): when a page fails to draw, most often because its file or its
    fight's data did not load, it shows one line and a Reload button instead of a blank page.
    React has no hook for this, so it is a class, as react.dev's "Catching rendering errors with an
    error boundary" shows. React logs the error to the console itself. */
// TS note: `class ... extends Component<Props, State>` is a React class component. The two type
// arguments are the props and the state, like a C# generic base class.
export class PageErrorBoundary extends Component<PageErrorBoundaryProps, PageErrorBoundaryState> {
  state: PageErrorBoundaryState = { failed: false, resetKey: this.props.resetKey };

  // A child threw while it drew: draw the message instead.
  static getDerivedStateFromError(): Partial<PageErrorBoundaryState> {
    return { failed: true };
  }

  // A new address clears the error and draws its page.
  static getDerivedStateFromProps(props: PageErrorBoundaryProps, state: PageErrorBoundaryState): Partial<PageErrorBoundaryState> | null {
    return props.resetKey === state.resetKey ? null : { failed: false, resetKey: props.resetKey };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" className="flex flex-col items-center gap-4 px-4 py-16 text-center">
        <p>This page did not load.</p>
        <Button onClick={() => window.location.reload()}>Reload</Button>
      </div>
    );
  }
}
