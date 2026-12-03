import { BrowserRouter, Routes, Route } from "react-router-dom";

import { ToastProvider } from "#contexts/ToastContext";
import { AuthProvider } from '#contexts/AuthContext';
import { LogoutProvider } from "#contexts/LogoutContext";
import { ProtectedRoute } from "#components/protected-route";
import { GuestRoute } from "#components/guest-route";

import LandingPage from "#pages/public/landing-page";
import LoginPage from "#pages/public/login";
import RegisterFlow from "#pages/public/register";
import RegistrationStatus from "#pages/public/registration-status";
import UnauthorizedPage from "#pages/public/unauthorized-page";
import NotFoundPage from "#pages/public/not-found";
import AnnouncementDetailsPage from "#pages/public/announcement-details";

import ResidentDashboard from "#pages/resident/resident-dashboard";
import ResidentAnnouncement from "#pages/resident/resident-announcement";
import SubmitTicketPage from "#pages/resident/resident-concerns";
import ResidentTicketDetailsPage from "#pages/resident/resident-ticket-details";
import AdminDashboard from "#pages/admin/admin-dashboard";
import AdminAnnouncement from "#pages/admin/admin-announcement";
import AdminConcernsPage from "#pages/admin/admin-concerns";
import AdminConcernDetailsPage from "#pages/admin/admin-concern-details";
import ResidentsListPage from "#pages/admin/admin-list";
import CreateAdminPage from "#pages/users/create-admin";
import UserAdminListPage from "#pages/users/users-list"; 

import PropertyListPage from "#pages/property/property-list";
import ResidentUnitsPage from "#pages/resident/resident-units";

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
      <AuthProvider>
        <LogoutProvider>
          <Routes>
            {/* ================= PUBLIC ROUTES ================= */}
            <Route path="/" element={<LandingPage />} />
            <Route path="/unauthorized" element={<UnauthorizedPage />} />
            <Route path="/announcements/:id" element={<AnnouncementDetailsPage />} />

            {/* ================= GUEST ONLY ROUTES ================= */}
            <Route element={<GuestRoute />}>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterFlow />} />
              <Route path="/registration-status" element={<RegistrationStatus />} />
            </Route>

            {/* ================= RESIDENT ROUTES ================= */}
            <Route path="/resident" element={<ProtectedRoute allowedRoles={['resident']} />}>
              <Route path="dashboard" element={<ResidentDashboard />} />
              <Route path="announcement" element={<ResidentAnnouncement/>} />
              <Route path="concern" element={<SubmitTicketPage />} />
              <Route path="tickets" element={<SubmitTicketPage />} />
              <Route path="resolved" element={<SubmitTicketPage />} />
              <Route path="tickets/:id" element={<ResidentTicketDetailsPage />} />
              <Route path="units" element={<ResidentUnitsPage />} />
            </Route>

            {/* ================= ADMIN STAFF ROUTES ================= */}
            <Route path="/admin" element={ <ProtectedRoute allowedRoles={['administrative_staff', 'board_member']} />}>
              <Route path="dashboard" element={<AdminDashboard />} />
              <Route path="announcement" element={<AdminAnnouncement />} />
              <Route path="concerns" element={<AdminConcernsPage />} />
              <Route path="concerns/resolved" element={<AdminConcernsPage />} />
              <Route path="concerns/:id" element={<AdminConcernDetailsPage />} />
              <Route path="list" element={<ResidentsListPage />} />
              <Route path="properties" element={<PropertyListPage />} />
            </Route>

            {/* ================= USER ADMINISTRATOR ROUTES ================= */}
            <Route path="/user-admin" element={ <ProtectedRoute allowedRoles={['user_administrator']} />}>
              <Route path="list" element={<UserAdminListPage />} />
              <Route path="register-staff" element={<CreateAdminPage />} />
            </Route>

            {/* ================= FALLBACK ================= */}
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </LogoutProvider>
      </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}