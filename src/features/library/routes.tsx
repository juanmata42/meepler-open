// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
import type { RouteObject } from 'react-router';
import { GamePage } from './GamePage';
import { LibraryPage } from './LibraryPage';
import { ReviewPage } from './ReviewPage';
import './library.css';

export const libraryRoutes: RouteObject[] = [
  { path: '/ludoteca', element: <LibraryPage /> },
  { path: '/ludoteca/revisar', element: <ReviewPage /> },
  { path: '/ludoteca/:id', element: <GamePage /> },
];
