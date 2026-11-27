import React from "react";
import { WarningCircle, ArrowClockwise, House } from "@phosphor-icons/react";

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("Cosmic Cutz caught an uncaught render error:", error, errorInfo);
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
  };

  handleGoHome = () => {
    this.setState({ hasError: false, error: null });
    try {
      window.history.pushState(null, "", "/");
      window.location.reload();
    } catch {
      window.location.href = "/";
    }
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="error-boundary-wrapper">
          <div className="error-boundary-card">
            <div className="error-boundary-icon">
              <WarningCircle size={36} weight="fill" />
            </div>
            <h2 className="error-boundary-title">Something went wrong</h2>
            <p className="error-boundary-desc">
              Cosmic Cutz encountered an unexpected issue while rendering this view. Your projects, clips, and saved settings remain safe.
            </p>
            {this.state.error?.message && (
              <pre className="error-boundary-details">
                {this.state.error.message}
              </pre>
            )}
            <div className="error-boundary-actions">
              <button
                type="button"
                className="button button-primary"
                onClick={this.handleReset}
              >
                <ArrowClockwise size={16} weight="bold" />
                <span>Try Again</span>
              </button>
              <button
                type="button"
                className="button button-secondary"
                onClick={this.handleGoHome}
              >
                <House size={16} weight="fill" />
                <span>Return to Home</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
