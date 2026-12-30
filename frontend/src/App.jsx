import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Login from './pages/auth/Login';
import Register from './pages/auth/Register';
import VerifyRegistration from './pages/auth/VerifyRegistration';
import DonorDashboard from './pages/donor/DonorDashboard';
import NgoFeed from './pages/ngo/NgoFeed';
import SelectVolunteer from './pages/ngo/SelectVolunteer';
import VolunteerTasks from './pages/volunteer/VolunteerTasks';
import VolunteerRide from './pages/volunteer/VolunteerRide';
import VerifyHandoverOtp from './pages/volunteer/VerifyHandoverOtp';
import AdminOverview from './pages/admin/AdminOverview';

function ProtectedRoute({ children, allowedRoles }) {
  const { user } = useAuth();

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={`/${user.role.toLowerCase()}`} replace />;
  }

  return children;
}

function RootRedirect() {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={`/${user.role.toLowerCase()}`} replace />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<RootRedirect />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/verify-registration" element={<VerifyRegistration />} />

          <Route
            path="/donor"
            element={
              <ProtectedRoute allowedRoles={['DONOR']}>
                <DonorDashboard />
              </ProtectedRoute>
            }
          />

          <Route
            path="/ngo"
            element={
              <ProtectedRoute allowedRoles={['NGO']}>
                <NgoFeed />
              </ProtectedRoute>
            }
          />

          <Route
            path="/ngo/select-volunteer/:listingId"
            element={
              <ProtectedRoute allowedRoles={['NGO']}>
                <SelectVolunteer />
              </ProtectedRoute>
            }
          />

          <Route
            path="/volunteer"
            element={
              <ProtectedRoute allowedRoles={['VOLUNTEER']}>
                <VolunteerTasks />
              </ProtectedRoute>
            }
          />

          <Route
            path="/volunteer/ride/:listingId"
            element={
              <ProtectedRoute allowedRoles={['VOLUNTEER']}>
                <VolunteerRide />
              </ProtectedRoute>
            }
          />

          <Route
            path="/volunteer/verify-otp/:listingId/:stage"
            element={
              <ProtectedRoute allowedRoles={['VOLUNTEER']}>
                <VerifyHandoverOtp />
              </ProtectedRoute>
            }
          />

          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <AdminOverview />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}