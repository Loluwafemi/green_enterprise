import { createBrowserRouter, Navigate } from 'react-router-dom';
import { AdminGuard } from './guards/AdminGuard';
import { AppShell } from '@/components/layout/AppShell';
import { Overview } from '@/pages/Overview';
import { UsersPage } from '@/features/users/UsersPage';
import { ListingsPage } from '@/features/listings/ListingsPage';
import { AppointmentsPage } from '@/features/appointments/AppointmentsPage';
import { FeedsPage } from '@/features/feeds/FeedsPage';
import { CommercialPage } from '@/features/commercial/CommercialPage';

export const router = createBrowserRouter([
  { path: '/', element: <Navigate to="/admin" replace /> },
  {
    path: '/admin',
    element: <AdminGuard><AppShell /></AdminGuard>,
    children: [
      { index: true, element: <Overview /> },
      { path: 'users', element: <UsersPage /> },
      { path: 'listings', element: <ListingsPage /> },
      // Map code is heavy, so the location routes load on demand
      { path: 'locations', lazy: async () => ({ Component: (await import('@/features/locations/LocationsWorkspace')).LocationsWorkspace }) },
      { path: 'locations/new', lazy: async () => ({ Component: (await import('@/features/locations/LocationForm')).LocationForm }) },
      { path: 'locations/import', lazy: async () => ({ Component: (await import('@/features/locations/BulkImport')).BulkImport }) },
      { path: 'appointments', element: <AppointmentsPage /> },
      { path: 'feeds', element: <FeedsPage /> },
      { path: 'commercial', element: <CommercialPage /> },
    ],
  },
]);
