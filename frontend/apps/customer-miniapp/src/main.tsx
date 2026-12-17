import { BrowserRouter } from 'react-router';
import { readTelegramEnvironment } from '@telecart/telegram';
import { bootstrap } from './bootstrap';
import { App } from './App';
import { resources } from './locales';

const telegram = readTelegramEnvironment();
void bootstrap(
  <BrowserRouter>
    <App telegram={telegram} />
  </BrowserRouter>,
  resources,
  [telegram.languageCode, navigator.language],
);
