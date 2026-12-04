import { leavingForSite } from './siteGate';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import '@fontsource-variable/manrope/wght.css';
import './styles.css';

if (!leavingForSite) registerSW({ immediate: true });

// Apply saved theme before first paint to avoid a flash.
try {
  const t = localStorage.getItem('theme');
  if (t === 'light' || t === 'dark') document.documentElement.setAttribute('data-theme', t);
} catch {
  /* ignore */
}

if (!leavingForSite)
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
