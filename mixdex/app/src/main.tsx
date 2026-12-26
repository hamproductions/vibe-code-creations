import {createRoot} from 'react-dom/client';
import {openPersonal} from 'personal-entry';
import App from './App.tsx';
import './index.css';

void openPersonal().then((replaced) => {
  if (!replaced) createRoot(document.getElementById('root')!).render(<App />);
});
