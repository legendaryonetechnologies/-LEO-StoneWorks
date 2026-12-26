import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { DashboardPage } from '@/pages/dashboard/DashboardPage';
import { CataloguePage } from '@/pages/catalogue/CataloguePage';
import { SlabDetailPage } from '@/pages/catalogue/SlabDetailPage';
import { EstimatesPage } from '@/pages/estimates/EstimatesPage';
import { EstimateDetailPage } from '@/pages/estimates/EstimateDetailPage';
import { ReservationsPage } from '@/pages/reservations/ReservationsPage';
import { ReservationDetailPage } from '@/pages/reservations/ReservationDetailPage';
import { WorkshopPage } from '@/pages/workshop/WorkshopPage';
import { JobDetailPage } from '@/pages/workshop/JobDetailPage';
import { DispatchPage } from '@/pages/dispatch/DispatchPage';
import { DispatchDetailPage } from '@/pages/dispatch/DispatchDetailPage';
import { AccountsPage } from '@/pages/accounts/AccountsPage';
import { ReportsPage } from '@/pages/reports/ReportsPage';
import { SettingsPage } from '@/pages/settings/SettingsPage';

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<DashboardPage />} />
          <Route path="catalogue" element={<CataloguePage />} />
          <Route path="catalogue/:id" element={<SlabDetailPage />} />
          <Route path="estimates" element={<EstimatesPage />} />
          <Route path="estimates/:id" element={<EstimateDetailPage />} />
          <Route path="reservations" element={<ReservationsPage />} />
          <Route path="reservations/:id" element={<ReservationDetailPage />} />
          <Route path="workshop" element={<WorkshopPage />} />
          <Route path="workshop/:id" element={<JobDetailPage />} />
          <Route path="dispatch" element={<DispatchPage />} />
          <Route path="dispatch/:id" element={<DispatchDetailPage />} />
          <Route path="accounts" element={<AccountsPage />} />
          <Route path="reports" element={<ReportsPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
};

export default App;
