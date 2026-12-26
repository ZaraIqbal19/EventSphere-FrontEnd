import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './routes/ProtectedRoute';
import LandingPage from './pages/LandingPage';
import EventsPage from './pages/EventsPage';
import EventDetailsPage from './pages/EventDetailsPage';
import EventBookingPage from './pages/EventBookingPage';
import TicketVerificationPage from './pages/TicketVerificationPage';
import AboutPage from './pages/AboutPage';
import ContactPage from './pages/ContactPage';
import LoginPage from './pages/auth/LoginPage';
import RegisterPage from './pages/auth/RegisterPage';
import VerifyOtpPage from './pages/auth/VerifyOtpPage';
import ForgotPasswordPage from './pages/auth/ForgotPasswordPage';
import ResetPasswordPage from './pages/auth/ResetPasswordPage';
import DashboardPage from './pages/DashboardPage';
import AttendeeAccountPage from './pages/account/AttendeeAccountPage';
import ErrorBoundary from './components/common/ErrorBoundary';
import ChatbotWidget from './components/common/ChatbotWidget';
import WelcomeToast from './components/common/WelcomeToast';
import { ThemeProvider } from './context/ThemeContext';
import { BoothFloorProvider } from './context/BoothFloorContext';
import './App.css';
import './organizer.css';
import './theme.css';
import AttendeeRegistrationsPage from './pages/account/AttendeeRegistrationsPage';
import RegistrationDetailsPage from './pages/account/RegistrationDetailsPage';

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
            <BoothFloorProvider>
              <Routes>
                <Route path="/" element={<LandingPage />} />
                <Route path="/events" element={<EventsPage />} />
                <Route path="/events/:eventId/book" element={<ProtectedRoute roles={['attendee']}><EventBookingPage /></ProtectedRoute>} />
                <Route path="/events/:eventId" element={<EventDetailsPage />} />
                <Route path="/verify-ticket/:token" element={<TicketVerificationPage />} />
                <Route path="/about" element={<AboutPage />} />
                <Route path="/help-support" element={<ContactPage />} />
                <Route path="/contact" element={<Navigate to="/help-support" replace />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/verify-otp" element={<VerifyOtpPage />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                <Route path="/reset-password" element={<ResetPasswordPage />} />
                <Route path="/account" element={<ProtectedRoute roles={['attendee']}><Navigate to="/account/profile" replace /></ProtectedRoute>} />
                <Route path="/account/registrations" element={<ProtectedRoute roles={['attendee']}><AttendeeRegistrationsPage /></ProtectedRoute>} />
                <Route path="/account/registrations/:registrationId" element={<ProtectedRoute roles={['attendee']}><RegistrationDetailsPage /></ProtectedRoute>} />
                <Route path="/account/:section" element={<ProtectedRoute roles={['attendee']}><AttendeeAccountPage /></ProtectedRoute>} />
                <Route path="/organizer/*" element={<ProtectedRoute roles={['organizer']}><DashboardPage /></ProtectedRoute>} />
                <Route path="/admin/*" element={<Navigate to="/organizer" replace />} />
                <Route path="/exhibitor/*" element={<ProtectedRoute roles={['exhibitor']}><DashboardPage /></ProtectedRoute>} />
                <Route path="/attendee/*" element={<ProtectedRoute roles={['attendee']}><DashboardPage /></ProtectedRoute>} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </BoothFloorProvider>
            <WelcomeToast />
            <ChatbotWidget />
          </BrowserRouter>
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
