import {createRoot} from 'react-dom/client';
import {openPersonal} from './personal/account';
import App from './App.tsx';
import './index.css';

const worksOffline = import.meta.env.PROD && !import.meta.env.VITE_PERSONAL && 'serviceWorker' in navigator;

function registerWorker() {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

void openPersonal().then((isLeaving) => {
  if (isLeaving) return;
  createRoot(document.getElementById('root')!).render(<App />);
  if (!worksOffline) return;
  if (document.readyState === 'complete') registerWorker();
  else window.addEventListener('load', registerWorker);
});
