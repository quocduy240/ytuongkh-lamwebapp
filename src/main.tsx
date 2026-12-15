import { createRoot } from 'react-dom/client';
import { domAnimation, LazyMotion, MotionConfig } from 'motion/react';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { AppProvider } from './context/AppContext.tsx';
import { CorePlatformProvider } from './context/CorePlatformContext.tsx';
import { installVitePreloadErrorGuard } from './utils/lazyWithRetry.ts';
import './index.css';

installVitePreloadErrorGuard();

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <MotionConfig reducedMotion="user">
      <LazyMotion features={domAnimation}>
        <AppProvider>
          <CorePlatformProvider>
            <App />
          </CorePlatformProvider>
        </AppProvider>
      </LazyMotion>
    </MotionConfig>
  </ErrorBoundary>
);
