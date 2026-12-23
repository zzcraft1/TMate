import { createRoot } from 'react-dom/client';
import VoltLogApp from '../components/voltlog-app';
import '../app/globals.css';
import {
  clearLegacyMapSettings,
  harmony,
  mapsDisabled,
} from '../lib/distribution';

if (mapsDisabled) {
  document.documentElement.dataset.distribution = harmony ? 'harmony' : 'vivo';
  try {
    clearLegacyMapSettings(window.localStorage);
  } catch {
    // Map features are removed at build time even if storage is unavailable.
  }
}

createRoot(document.getElementById('root')!).render(<VoltLogApp />);
