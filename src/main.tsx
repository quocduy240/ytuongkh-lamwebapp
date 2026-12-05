import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { AppProvider } from './context/AppContext.tsx';
import { CorePlatformProvider } from './context/CorePlatformContext.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <AppProvider>
      <CorePlatformProvider>
        <App />
      </CorePlatformProvider>
    </AppProvider>
  </ErrorBoundary>
);
