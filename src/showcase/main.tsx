import React from 'react';
import '../components/ui/tokens.css';
import '../components/ui/workspace.css';
import '../components/ui/studio.css';
import { createRoot } from 'react-dom/client';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { DialogHost } from '../components/ui/Dialog';
import { Showcase } from './Showcase';

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
        <Showcase />
      <DialogHost />
    </ErrorBoundary>
  </React.StrictMode>
);
