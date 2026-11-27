import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import { getMuiTheme } from './styles/theme';
import Navbar from './components/Navbar';
import LandingPage from './pages/LandingPage';
import Authentication from './pages/authentication';
import Dashboard from './pages/Dashboard';
import VideoMeet from './pages/VideoMeet';
import Profile from './pages/Profile';
import { ProtectedRoute, GuestRoute } from './components/ProtectedRoute';

function MainApp() {
  const { themeMode } = useAuth();
  const muiTheme = getMuiTheme(themeMode);

  return (
    <ThemeProvider theme={muiTheme}>
      <CssBaseline />
      <Routes>
        <Route
          path="/"
          element={
            <>
              <Navbar />
              <LandingPage />
            </>
          }
        />

        <Route
          path="/login"
          element={
            <GuestRoute>
              <Navbar />
              <Authentication />
            </GuestRoute>
          }
        />
        <Route
          path="/register"
          element={
            <GuestRoute>
              <Navbar />
              <Authentication />
            </GuestRoute>
          }
        />
        <Route
          path="/auth"
          element={
            <GuestRoute>
              <Navbar />
              <Authentication />
            </GuestRoute>
          }
        />

        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <Navbar />
              <Dashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/profile"
          element={
            <ProtectedRoute>
              <Navbar />
              <Profile />
            </ProtectedRoute>
          }
        />

        <Route
          path="/meet/:roomId"
          element={
            <ProtectedRoute>
              <VideoMeet />
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </ThemeProvider>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <MainApp />
      </AuthProvider>
    </BrowserRouter>
  );
}
