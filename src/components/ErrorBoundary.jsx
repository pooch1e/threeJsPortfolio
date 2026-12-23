/**
 * ErrorBoundary — contains a render error to the part of the app inside it and
 * shows `fallback` instead. Changing `resetKey` clears the error, so moving to
 * another page recovers without a reload.
 */
import { Component } from "react";

export default class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error) {
    console.error(error);
  }

  componentDidUpdate(previous) {
    if (this.state.error && previous.resetKey !== this.props.resetKey) {
      this.setState({ error: null });
    }
  }

  render() {
    return this.state.error ? this.props.fallback : this.props.children;
  }
}
