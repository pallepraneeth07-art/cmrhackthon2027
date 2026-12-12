import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { LanguageProvider } from './context/LanguageContext';
import { ModeProvider } from './context/ModeContext';
import ProtectedRoute from './components/ProtectedRoute';
import AppShell from './components/AppShell';
import LandingPage from './pages/LandingPage';
import AuthPage from './pages/AuthPage';
import DashboardPage from './pages/DashboardPage';
import IrrigationPage from './pages/IrrigationPage';
import VoiceAIPage from './pages/VoiceAIPage';
import PlantDoctorPage from './pages/PlantDoctorPage';
import FarmerAssistantPage from './pages/FarmerAssistantPage';
import CropsPage from './pages/CropsPage';
import ClimatePage from './pages/ClimatePage';
import DevicesPage from './pages/DevicesPage';
import WaterAnalyticsPage from './pages/WaterAnalyticsPage';
import AlertsPage from './pages/AlertsPage';
import ReportsPage from './pages/ReportsPage';
import ProfilePage from './pages/ProfilePage';

export default function App() {
  return (
    <AuthProvider>
      <LanguageProvider>
        <ModeProvider>
          <BrowserRouter>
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
        </BrowserRouter>
      </ModeProvider>
      </LanguageProvider>
    </AuthProvider>
  );
}
