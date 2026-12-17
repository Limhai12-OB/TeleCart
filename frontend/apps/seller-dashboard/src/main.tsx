import { BrowserRouter } from 'react-router';
import { bootstrap } from './bootstrap';
import { App } from './App';
import { resources } from './locales';

void bootstrap(
  <BrowserRouter>
    <App />
  </BrowserRouter>,
  resources,
);
