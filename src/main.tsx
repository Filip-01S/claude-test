import { leavingForSite } from './siteGate';
import { isPlayApp } from './lib/playApp';

isPlayApp();
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import '@fontsource-variable/manrope/wght.css';
import './styles.css';

if (!leavingForSite) registerSW({ immediate: true });

try {
  const t = localStorage.getItem('theme');
  if (t === 'light' || t === 'dark') document.documentElement.setAttribute('data-theme', t);
  const a = localStorage.getItem('accent');
  if (a && /^[a-z]+$/.test(a)) document.documentElement.setAttribute('data-accent', a);
} catch {
}

if (!leavingForSite)
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
