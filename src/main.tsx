import React from 'react';
import './components/ui/tokens.css';
import './components/ui/workspace.css';
import './components/ui/studio.css';
import { createRoot } from 'react-dom/client';
import { InterfaceProvider } from './components/ui/InterfaceComparison';
import { App } from './components/App';
import { ErrorBoundary } from './components/ErrorBoundary';
import { DesignSystemPage } from './components/designSystem/DesignSystemPage';
import { DialogHost } from './components/ui/Dialog';

// /design-system shows the living style reference instead of the editor (no project loads).
const isDesignSystem = window.location.pathname.replace(/\/+$/, '') === '/design-system';

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <InterfaceProvider persist={!isDesignSystem}>
        {isDesignSystem ? <DesignSystemPage /> : <App />}
      </InterfaceProvider>
      <DialogHost />
    </ErrorBoundary>
  </React.StrictMode>
);
