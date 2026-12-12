import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { LanguageProvider } from './context/LanguageContext';
import { ModeProvider } from './context/ModeContext';
import ProtectedRoute from './components/ProtectedRoute';
import AppShell from './components/AppShell';
import { LoadingState } from './components/StatusPill';
import LandingPage from './pages/LandingPage';
import AuthPage from './pages/AuthPage';

const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const IrrigationPage = lazy(() => import('./pages/IrrigationPage'));
const VoiceAIPage = lazy(() => import('./pages/VoiceAIPage'));
const PlantDoctorPage = lazy(() => import('./pages/PlantDoctorPage'));
const FarmerAssistantPage = lazy(() => import('./pages/FarmerAssistantPage'));
const CropsPage = lazy(() => import('./pages/CropsPage'));
const ClimatePage = lazy(() => import('./pages/ClimatePage'));
const DevicesPage = lazy(() => import('./pages/DevicesPage'));
const WaterAnalyticsPage = lazy(() => import('./pages/WaterAnalyticsPage'));
const AlertsPage = lazy(() => import('./pages/AlertsPage'));
const ReportsPage = lazy(() => import('./pages/ReportsPage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));

function PageFallback() {
  return (
    <div className="py-6">
      <LoadingState />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <LanguageProvider>
        <ModeProvider>
          <BrowserRouter>
            <Suspense fallback={<PageFallback />}>
              <Routes>
                <Route path="/" element={<LandingPage />} />
                <Route path="/auth" element={<AuthPage />} />
                <Route
                  path="/app"
                  element={
                    <ProtectedRoute>
                      <AppShell />
                    </ProtectedRoute>
                  }
                >
                  <Route index element={<Navigate to="dashboard" replace />} />
                  <Route path="dashboard" element={<DashboardPage />} />
                  <Route path="irrigation" element={<IrrigationPage />} />
                  <Route path="voice-ai" element={<VoiceAIPage />} />
                  <Route path="plant-doctor" element={<PlantDoctorPage />} />
                  <Route path="farmer-assistant" element={<FarmerAssistantPage />} />
                  <Route path="crops" element={<CropsPage />} />
                  <Route path="climate" element={<ClimatePage />} />
                  <Route path="devices" element={<DevicesPage />} />
                  <Route path="water-analytics" element={<WaterAnalyticsPage />} />
                  <Route path="alerts" element={<AlertsPage />} />
                  <Route path="reports" element={<ReportsPage />} />
                  <Route path="profile" element={<ProfilePage />} />
                </Route>
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </BrowserRouter>
        </ModeProvider>
      </LanguageProvider>
    </AuthProvider>
  );
}
