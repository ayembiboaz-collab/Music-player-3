import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import App from './App';
import './index.css';
import { registerServiceWorker } from './services/pwa';

const container = document.getElementById('root');
if (!container) throw new Error('Root container missing');

createRoot(container).render(
  <StrictMode>
    <HashRouter>
      <App />
    </HashRouter>
  </StrictMode>,
);

// Register after paint so the first interaction is never blocked.
if (import.meta.env.PROD) {
  window.setTimeout(() => void registerServiceWorker(), 800);
}
