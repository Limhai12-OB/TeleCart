import { BrowserRouter } from 'react-router';
import { loadTelegramWebApp, readTelegramEnvironment, readTelegramInitData } from '@telecart/telegram';
import { bootstrap } from './bootstrap';
import { App } from './App';
import { CustomerProvider } from './customer/CustomerProvider';
import { resources } from './locales';

void loadTelegramWebApp().then(() => {
  const telegram = readTelegramEnvironment();
  return bootstrap(
    <BrowserRouter>
      <CustomerProvider initData={readTelegramInitData()} startParam={telegram.startParam}>
        <App telegram={telegram} />
      </CustomerProvider>
    </BrowserRouter>,
    resources,
    [telegram.languageCode, navigator.language],
  );
});
