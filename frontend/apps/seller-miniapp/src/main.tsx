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
import { SellerSessionProvider } from './session';
import { resources } from './locales';

void loadTelegramWebApp().then(async () => {
  const telegram = readTelegramEnvironment();
  const webApp = getTelegramWebApp();
  const session = startTelegramApp(webApp);
  await bootstrap(
    <BrowserRouter>
      <SellerSessionProvider initData={readTelegramInitData()} webApp={webApp}>
        <App telegram={telegram} />
      </SellerSessionProvider>
    </BrowserRouter>,
    resources,
    [telegram.languageCode, navigator.language],
  );
  // The first screen is rendered: hide Telegram's loading placeholder.
  requestAnimationFrame(() => session.ready());
});
