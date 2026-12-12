// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
import type { RouteObject } from 'react-router';
import { ImportPage } from './ImportPage';
import { SettingsPage } from './SettingsPage';
import './settings.css';
import { TagsPage } from './TagsPage';
import { WeightsPage } from './WeightsPage';

export const settingsRoutes: RouteObject[] = [
  { path: '/ajustes', element: <SettingsPage /> },
  { path: '/ajustes/etiquetas', element: <TagsPage /> },
  { path: '/ajustes/recomendador', element: <WeightsPage /> },
  { path: '/ajustes/importar', element: <ImportPage /> },
];
