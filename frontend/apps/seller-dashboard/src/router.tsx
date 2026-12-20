import type { RouteObject } from 'react-router';
import { App } from './App';
import { RethrowRouteError } from './ErrorBoundary';

/**
 * One catch-all route: the screens stay in App's <Routes>. A data router is needed only so that
 * unsaved changes can stop any navigation, including the browser's back button.
 */
export const routes: RouteObject[] = [{ path: '*', element: <App />, errorElement: <RethrowRouteError /> }];
