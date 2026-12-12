// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
/* Prefijo de clase: play- */
import type { RouteObject } from 'react-router';
import { ChosenPage } from './Chosen';
import { MoodPage } from './MoodPage';
import { PlayPage } from './PlayPage';
import { SessionRoute } from './SessionPage';
import { TogetherPage } from './TogetherPage';
import './play.css';

export const playRoutes: RouteObject[] = [
  { path: '/jugar', element: <PlayPage /> },
  { path: '/jugar/apetece', element: <MoodPage /> },
  { path: '/jugar/juntos', element: <TogetherPage /> },
  { path: '/jugar/juntos/:id', element: <SessionRoute /> },
  { path: '/jugar/elegido/:gameId', element: <ChosenPage /> },
];
