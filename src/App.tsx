// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
import { createBrowserRouter, RouterProvider } from 'react-router';
import { journalRoutes } from './features/journal/routes';
import { libraryRoutes } from './features/library/routes';
import { playRoutes } from './features/play/routes';
import { proposalsRoutes } from './features/proposals/routes';
import { settingsRoutes } from './features/settings/routes';
import { shelvesRoutes } from './features/shelves/routes';
import { StoreProvider } from './lib/store';
import { Shell } from './shell/Shell';

// Cada feature declara sus rutas en su routes.tsx.
const router = createBrowserRouter([
  {
    element: <Shell />,
    children: [...shelvesRoutes, ...proposalsRoutes, ...playRoutes, ...libraryRoutes, ...journalRoutes, ...settingsRoutes],
  },
]);

export function App() {
  return (
    <StoreProvider>
      <RouterProvider router={router} />
    </StoreProvider>
  );
}
