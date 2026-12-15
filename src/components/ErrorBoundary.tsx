import { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { isChunkLoadError, recoverFromStaleChunkOnce } from '../utils/lazyWithRetry';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  isStaleChunk: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, isStaleChunk: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      isStaleChunk: isChunkLoadError(error),
      errorMessage: error.message || 'Unknown error',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Application ErrorBoundary caught:', error, info);
    if (isChunkLoadError(error)) {
      recoverFromStaleChunkOnce('error-boundary');
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] p-6 text-[#0B192C]">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
            <div className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-amber-50 text-amber-700 border border-amber-200">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <h1 className="mt-4 font-display text-xl font-extrabold text-[#0B192C]">
              {this.state.isStaleChunk
                ? 'Hệ thống vừa cập nhật phiên bản mới / New Version Available'
                : 'Đã xảy ra sự cố kết nối / Unexpected Error'}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              {this.state.isStaleChunk
                ? 'Một phần giao diện đã được nâng cấp trên máy chủ. Vui lòng tải lại trang để đồng bộ phiên bản mới nhất — dữ liệu nháp của bạn vẫn được giữ nguyên.'
                : 'Hệ thống vừa gặp lỗi tạm thời khi đồng bộ dữ liệu. Dữ liệu nháp trên trình duyệt của bạn vẫn được bảo toàn.'}
            </p>
            {!this.state.isStaleChunk && (
              <p className="mt-3 rounded-lg bg-[#F8FAFC] p-3 font-mono text-xs text-slate-600 break-words border border-slate-200">
                {this.state.errorMessage.slice(0, 260)}
              </p>
            )}
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#C8102E] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#A50D26] transition-colors"
            >
              <RotateCcw className="h-4 w-4" />
              <span>
                {this.state.isStaleChunk
                  ? 'Cập nhật & tải lại trang / Refresh Now'
                  : 'Tải lại trang / Reload'}
              </span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
