// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
import type { RouteObject } from 'react-router';
import { JournalPage } from './JournalPage';
import './journal.css';

export const journalRoutes: RouteObject[] = [{ path: '/partidas', element: <JournalPage /> }];
