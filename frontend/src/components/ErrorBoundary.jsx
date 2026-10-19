import React from 'react';
import { Heart, RefreshCw, Compass } from 'lucide-react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('Memento ErrorBoundary caught an error:', error, errorInfo);
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAF7F2] flex items-center justify-center p-6 text-center">
          <div className="max-w-md w-full bg-white rounded-3xl p-8 border border-amber-200 shadow-xl space-y-6">
            <div className="w-16 h-16 rounded-2xl bg-rose-100 text-rose-600 mx-auto flex items-center justify-center">
              <Heart className="w-8 h-8 fill-rose-500" />
            </div>
            <div>
              <h2 className="text-2xl font-extrabold text-slate-900 font-serif-warm">
                You are Safe & Loved
              </h2>
              <p className="text-slate-600 mt-2 text-base leading-relaxed">
                Take a gentle breath. Everything is okay and all your memories and safe zones are preserved.
              </p>
            </div>
            <div className="pt-2 flex flex-col sm:flex-row gap-3 justify-center">
              <button
                onClick={this.handleReset}
                className="px-6 py-3 rounded-2xl bg-rose-500 hover:bg-rose-600 text-white font-extrabold shadow-md transition flex items-center justify-center gap-2"
              >
                <Compass className="w-5 h-5" />
                <span>Return to Compass</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
