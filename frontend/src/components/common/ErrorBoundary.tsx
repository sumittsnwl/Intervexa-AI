import { Component } from "react";
import type { ErrorInfo, ReactNode } from "react";
import { ShieldAlert, RotateCcw } from "lucide-react";

interface Props {
  children?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Uncaught error inside ErrorBoundary:", error, errorInfo);
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: null });
    window.location.href = "/login";
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-dark-950 flex flex-col justify-center items-center p-4 relative overflow-hidden text-slate-100">
          <div className="absolute top-[-20%] left-[-20%] w-[60%] h-[60%] rounded-full bg-rose-900/10 blur-[120px] pointer-events-none"></div>
          <div className="w-full max-w-md z-10 space-y-6">
            <div className="glass-card rounded-2xl p-8 shadow-2xl border border-rose-500/20 text-center space-y-6 bg-dark-900/40 backdrop-blur-md">
              <div className="inline-flex items-center justify-center p-4 rounded-full bg-rose-500/10 text-rose-400 mb-2">
                <ShieldAlert className="w-12 h-12" />
              </div>
              <h2 className="text-2xl font-bold tracking-tight bg-gradient-to-r from-white to-slate-400 bg-clip-text text-transparent">
                Something went wrong
              </h2>
              <p className="text-sm text-slate-400">
                An unexpected error occurred while loading this view.
              </p>
              {this.state.error && (
                <div className="bg-rose-500/5 border border-rose-500/10 rounded-lg p-3 text-xs text-rose-300 font-mono text-left overflow-auto max-h-24">
                  {this.state.error.toString()}
                </div>
              )}
              <button
                onClick={this.handleReset}
                className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-medium py-3 rounded-lg flex items-center justify-center gap-2 text-sm transition-all duration-300"
              >
                <RotateCcw className="w-4.5 h-4.5" />
                Retry Loading
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
