import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ROLE_ROUTES } from './lib/format';
import LoginPage from './pages/LoginPage';
import { AdminLayout } from './components/AppShells';

const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'));
const SantriManagementPage = lazy(() => import('./pages/admin/SantriManagementPage'));
const KelasKamarPage = lazy(() => import('./pages/admin/KelasKamarPage'));
const AdminJadwalPage = lazy(() => import('./pages/admin/AdminJadwalPage'));
const AdminFinancePage = lazy(() => import('./pages/admin/AdminFinancePage'));
const AdminReportsPage = lazy(() => import('./pages/admin/AdminReportsPage'));
const UsersKantinPage = lazy(() => import('./pages/admin/UsersKantinPage'));
const WaliPortalPage = lazy(() => import('./pages/WaliPortalPage'));
const UstadzPortalPage = lazy(() => import('./pages/UstadzPortalPage'));
const KasirPortalPage = lazy(() => import('./pages/KasirPortalPage'));

function PageLoader() {
  return (
    <div className="min-h-[50vh] flex items-center justify-center">
      <div className="h-8 w-8 rounded-full border-3 border-sage-200 border-t-sage-600 animate-spin" />
    </div>
  );
}

function ProtectedRoute({ allowedRoles, children }) {
  const { user, loading } = useAuth();
  if (loading) return <PageLoader />;
  if (!user) return <Navigate to="/login" replace />;
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={ROLE_ROUTES[user.role] || '/login'} replace />;
  }
  return children;
}

function RootRedirect() {
  const { user, loading } = useAuth();
  if (loading) return <PageLoader />;
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={ROLE_ROUTES[user.role] || '/login'} replace />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Suspense fallback={<PageLoader />}>
          <Routes>
            <Route path="/" element={<RootRedirect />} />
            <Route path="/login" element={<LoginPage />} />

            <Route
              path="/admin"
              element={
                <ProtectedRoute allowedRoles={['super_admin']}>
                  <AdminLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<AdminDashboard />} />
              <Route path="santri" element={<SantriManagementPage />} />
              <Route path="akademik-master" element={<KelasKamarPage />} />
              <Route path="jadwal" element={<AdminJadwalPage />} />
              <Route path="keuangan" element={<AdminFinancePage />} />
              <Route path="laporan" element={<AdminReportsPage />} />
              <Route path="pengguna" element={<UsersKantinPage />} />
            </Route>

            <Route
              path="/wali"
              element={
                <ProtectedRoute allowedRoles={['wali_santri']}>
                  <WaliPortalPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="/ustadz"
              element={
                <ProtectedRoute allowedRoles={['ustadz']}>
                  <UstadzPortalPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="/kasir"
              element={
                <ProtectedRoute allowedRoles={['kasir']}>
                  <KasirPortalPage />
                </ProtectedRoute>
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </AuthProvider>
  );
}
