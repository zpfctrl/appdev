import React from 'react';
import { RefreshCw } from 'lucide-react';

interface ErrorBoundaryProps {
  pageName: string;
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    console.error(`[ErrorBoundary:${this.props.pageName}]`, error);
  }

  handleRecover = () => {
    this.setState({ hasError: false });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="h-full w-full flex flex-col items-center justify-center p-8 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-[#FFF1F0] text-[#FF5E62] flex items-center justify-center text-[22px]">
            ✨
          </div>
          <div className="text-[15px] font-semibold text-[#1C1C1E]">
            {this.props.pageName}刚刚开了个小差
          </div>
          <p className="text-[12px] text-[#8E8E93]">点击下方按钮即可立刻恢复，数据不会丢失</p>
          <button
            type="button"
            onClick={this.handleRecover}
            className="px-4 py-2 rounded-full bg-[#1C1C1E] text-white text-[12.5px] font-medium inline-flex items-center gap-1.5 active:scale-95 transition-transform"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            重新加载页面
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
