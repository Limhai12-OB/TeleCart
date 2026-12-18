import { BrowserRouter } from 'react-router';
import {
  getTelegramWebApp,
  loadTelegramWebApp,
  readTelegramEnvironment,
  readTelegramInitData,
  startTelegramApp,
} from '@telecart/telegram';
import { bootstrap } from './bootstrap';
import { App } from './App';
import { CustomerProvider } from './customer/CustomerProvider';
import { resources } from './locales';

void loadTelegramWebApp().then(async () => {
  const telegram = readTelegramEnvironment();
  const webApp = getTelegramWebApp();
  const session = startTelegramApp(webApp);
  await bootstrap(
    <BrowserRouter>
      <CustomerProvider initData={readTelegramInitData()} startParam={telegram.startParam} webApp={webApp}>
        <App telegram={telegram} />
      </CustomerProvider>
    </BrowserRouter>,
    resources,
    [telegram.languageCode, navigator.language],
  );
  // The first screen is rendered: hide Telegram's loading placeholder.
  requestAnimationFrame(() => session.ready());
});
