// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
import type { RouteObject } from 'react-router';
import { ProposalPage } from './ProposalPage';
import { ProposalsPage } from './ProposalsPage';
import { ReorderPage } from './ReorderPage';
import './proposals.css';

export const proposalsRoutes: RouteObject[] = [
  { path: '/propuestas', element: <ProposalsPage /> },
  { path: '/propuestas/:id', element: <ProposalPage /> },
  { path: '/propuestas/:id/reordenar', element: <ReorderPage /> },
];
