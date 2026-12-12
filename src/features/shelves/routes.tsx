// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
import type { RouteObject } from 'react-router';
import { ArrangePage } from './ArrangePage';
import { ShelvesPage } from './ShelvesPage';
import { ShelvesSettingsPage } from './ShelvesSettingsPage';
import './shelves.css';

export const shelvesRoutes: RouteObject[] = [
  { path: '/', element: <ShelvesPage /> },
  { path: '/estanterias/ordenar', element: <ArrangePage /> },
  { path: '/ajustes/estanterias', element: <ShelvesSettingsPage /> },
];
