import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import Layout from '../components/layout/Layout.jsx'
import RequireAuth from '../components/auth/RequireAuth.jsx'
import AdminLayout from '../components/admin/AdminLayout.jsx'

const HomePage = lazy(() => import('../pages/public/HomePage.jsx'))
const FindLovedOnePage = lazy(() => import('../pages/public/FindLovedOnePage.jsx'))
const MemorialPage = lazy(() => import('../pages/public/MemorialPage.jsx'))
const QrScanPage = lazy(() => import('../pages/public/QrScanPage.jsx'))
const QrResolvePage = lazy(() => import('../pages/public/QrResolvePage.jsx'))
const NotFoundPage = lazy(() => import('../pages/public/NotFoundPage.jsx'))
const LoginPage = lazy(() => import('../pages/auth/LoginPage.jsx'))
const RegisterPage = lazy(() => import('../pages/auth/RegisterPage.jsx'))
const ForgotPasswordPage = lazy(() => import('../pages/auth/ForgotPasswordPage.jsx'))
const ResetPasswordPage = lazy(() => import('../pages/auth/ResetPasswordPage.jsx'))
const ProfilePage = lazy(() => import('../pages/account/ProfilePage.jsx'))
const SubscriptionsPage = lazy(() => import('../pages/subscriptions/SubscriptionsPage.jsx'))
const MySubscriptionPage = lazy(() => import('../pages/subscriptions/MySubscriptionPage.jsx'))
const AdminSubscriptionsPage = lazy(() => import('../pages/admin/AdminSubscriptionsPage.jsx'))
const AdminQrCodesPage = lazy(() => import('../pages/admin/AdminQrCodesPage.jsx'))
const AdminCemeteryDashboardPage = lazy(() => import('../pages/admin/AdminCemeteryDashboardPage.jsx'))
const AdminCemeteriesPage = lazy(() => import('../pages/admin/AdminCemeteriesPage.jsx'))
const AdminCemeteryDetailPage = lazy(() => import('../pages/admin/AdminCemeteryDetailPage.jsx'))
const AdminSectionsPage = lazy(() => import('../pages/admin/AdminSectionsPage.jsx'))
const AdminRowsPage = lazy(() => import('../pages/admin/AdminRowsPage.jsx'))
const AdminPlotsPage = lazy(() => import('../pages/admin/AdminPlotsPage.jsx'))
const AdminMapEditorPage = lazy(() => import('../pages/admin/AdminMapEditorPage.jsx'))
const AdminMemorialsPage = lazy(() => import('../pages/admin/AdminMemorialsPage.jsx'))
const AdminMemorialEditorPage = lazy(() => import('../pages/admin/AdminMemorialEditorPage.jsx'))
const AdminMemorialManagePage = lazy(() => import('../pages/admin/AdminMemorialManagePage.jsx'))
const CemeteryDetailPage = lazy(() => import('../pages/public/CemeteryDetailPage.jsx'))
const CemeteryMapPage = lazy(() => import('../pages/public/CemeteryMapPage.jsx'))
const CemeteryInternalMapPage = lazy(() => import('../pages/public/CemeteryInternalMapPage.jsx'))

export default function App() {
  return (
    <Suspense fallback={<div className="page-shell flex min-h-[55vh] items-center justify-center text-sm text-stone" role="status">Loading EverRest…</div>}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<HomePage />} />
          <Route path="find" element={<FindLovedOnePage />} />
          <Route path="memorial/:slug" element={<MemorialPage />} />
          <Route path="scan" element={<QrScanPage />} />
          <Route path="q/:token" element={<QrResolvePage />} />
          <Route path="cemeteries/map" element={<CemeteryMapPage />} />
          <Route path="cemeteries/:cemeteryId/map" element={<CemeteryInternalMapPage />} />
          <Route path="cemeteries/:slug" element={<CemeteryDetailPage />} />
          <Route path="login" element={<LoginPage />} />
          <Route path="register" element={<RegisterPage />} />
          <Route path="forgot-password" element={<ForgotPasswordPage />} />
          <Route path="reset-password" element={<ResetPasswordPage />} />
          <Route path="profile" element={<RequireAuth><ProfilePage /></RequireAuth>} />
          <Route path="subscriptions" element={<SubscriptionsPage />} />
          <Route path="my-subscription" element={<RequireAuth><MySubscriptionPage /></RequireAuth>} />
          <Route path="admin/login" element={<LoginPage adminOnly />} />
          <Route path="admin" element={<RequireAuth adminOnly><AdminLayout /></RequireAuth>}>
            <Route index element={<AdminCemeteryDashboardPage />} />
            <Route path="cemeteries" element={<AdminCemeteriesPage />} />
            <Route path="cemeteries/:cemeteryId" element={<AdminCemeteryDetailPage />} />
            <Route path="sections" element={<AdminSectionsPage />} />
            <Route path="rows" element={<AdminRowsPage />} />
            <Route path="plots" element={<AdminPlotsPage />} />
            <Route path="maps" element={<AdminMapEditorPage />} />
            <Route path="memorials" element={<AdminMemorialsPage />} />
            <Route path="memorials/new" element={<AdminMemorialEditorPage isNew />} />
            <Route path="memorials/:recordId/manage" element={<AdminMemorialManagePage />} />
            <Route path="memorials/:recordId" element={<AdminMemorialEditorPage />} />
            <Route path="subscriptions" element={<AdminSubscriptionsPage />} />
            <Route path="qr-codes" element={<AdminQrCodesPage />} />
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </Suspense>
  )
}
