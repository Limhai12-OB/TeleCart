import { createBrowserRouter, RouterProvider } from 'react-router';
import { bootstrap } from './bootstrap';
import { resources } from './locales';
import { routes } from './router';

void bootstrap(<RouterProvider router={createBrowserRouter(routes)} />, resources);
