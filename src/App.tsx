import { lazy, Suspense, type ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import AuthBootstrap from './components/auth/AuthBootstrap';
import HomePage from './pages/HomePage';
const AdminLayout = lazy(() => import('./components/admin/AdminLayout'));
import ScrollToTop from './components/layout/ScrollToTop';
import StorefrontLayout from './components/layout/StorefrontLayout';

const ShopPage = lazy(() => import('./pages/ShopPage'));
const ProductPage = lazy(() => import('./pages/ProductPage'));
const CartPage = lazy(() => import('./pages/CartPage'));
const CheckoutPage = lazy(() => import('./pages/CheckoutPage'));
const AccountPage = lazy(() => import('./pages/AccountPage'));
const OrderDetailPage = lazy(() => import('./pages/OrderDetailPage'));
const WishlistPage = lazy(() => import('./pages/WishlistPage'));
const TrackOrderPage = lazy(() => import('./pages/TrackOrderPage'));
const LoginPage = lazy(() => import('./pages/LoginPage'));
const RegisterPage = lazy(() => import('./pages/RegisterPage'));
const AuthCallbackPage = lazy(() => import('./pages/AuthCallbackPage'));
const AboutPage = lazy(() => import('./pages/AboutPage'));
const ContactPage = lazy(() => import('./pages/ContactPage'));
const HelpPage = lazy(() => import('./pages/HelpPage'));
const PrivacyPage = lazy(() => import('./pages/PrivacyPage'));
const TermsPage = lazy(() => import('./pages/TermsPage'));
const ShippingPage = lazy(() => import('./pages/ShippingPage'));
const ReturnsPage = lazy(() => import('./pages/ReturnsPage'));
const CancellationPage = lazy(() => import('./pages/CancellationPage'));
const AdminDashboardPage = lazy(() => import('./pages/admin/AdminDashboardPage'));
const AdminProductsPage = lazy(() => import('./pages/admin/AdminProductsPage'));
const AdminOrdersPage = lazy(() => import('./pages/admin/AdminOrdersPage'));
const AdminOrderDetailPage = lazy(() => import('./pages/admin/AdminOrderDetailPage'));
const AdminCategoriesPage = lazy(() => import('./pages/admin/AdminCategoriesPage'));
const AdminReviewsPage = lazy(() => import('./pages/admin/AdminReviewsPage'));
const AdminBannersPage = lazy(() => import('./pages/admin/AdminBannersPage'));
const AdminCouponsPage = lazy(() => import('./pages/admin/AdminCouponsPage'));
const AdminSettingsPage = lazy(() => import('./pages/admin/AdminSettingsPage'));
const AdminCustomersPage = lazy(() => import('./pages/admin/AdminCustomersPage'));

function PageBoundary({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="min-h-[40vh] bg-ivory" aria-busy="true">
          <span role="status" className="sr-only">Loading page…</span>
        </div>
      }
    >
      {children}
    </Suspense>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthBootstrap />
      <ScrollToTop />
      <Toaster
        position="top-right"
        containerStyle={{ top: '205px', right: '20px', bottom: 'auto', zIndex: 10000 }}
        toastOptions={{
          style: {
            background: '#2D2320',
            color: '#FFFCF8',
            borderRadius: '10px',
            fontSize: '13px',
          },
        }}
      />

      <Routes>
        <Route element={<StorefrontLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/products" element={<PageBoundary><ShopPage /></PageBoundary>} />
          <Route path="/product/:id" element={<PageBoundary><ProductPage /></PageBoundary>} />
          <Route path="/cart" element={<PageBoundary><CartPage /></PageBoundary>} />
          <Route path="/checkout" element={<PageBoundary><CheckoutPage /></PageBoundary>} />
          <Route path="/profile" element={<PageBoundary><AccountPage /></PageBoundary>} />
          <Route path="/orders/:id" element={<PageBoundary><OrderDetailPage /></PageBoundary>} />
          <Route path="/wishlist" element={<PageBoundary><WishlistPage /></PageBoundary>} />
          <Route path="/track-order" element={<PageBoundary><TrackOrderPage /></PageBoundary>} />
          <Route path="/login" element={<PageBoundary><LoginPage /></PageBoundary>} />
          <Route path="/register" element={<PageBoundary><RegisterPage /></PageBoundary>} />
          <Route path="/auth/callback" element={<PageBoundary><AuthCallbackPage /></PageBoundary>} />
          <Route path="/about" element={<PageBoundary><AboutPage /></PageBoundary>} />
          <Route path="/contact" element={<PageBoundary><ContactPage /></PageBoundary>} />
          <Route path="/help" element={<PageBoundary><HelpPage /></PageBoundary>} />
          <Route path="/privacy" element={<PageBoundary><PrivacyPage /></PageBoundary>} />
          <Route path="/terms" element={<PageBoundary><TermsPage /></PageBoundary>} />
          <Route path="/shipping" element={<PageBoundary><ShippingPage /></PageBoundary>} />
          <Route path="/returns" element={<PageBoundary><ReturnsPage /></PageBoundary>} />
          <Route path="/cancellation" element={<PageBoundary><CancellationPage /></PageBoundary>} />
        </Route>

        <Route path="/admin" element={<PageBoundary><AdminLayout /></PageBoundary>}>
          <Route index element={<PageBoundary><AdminDashboardPage /></PageBoundary>} />
          <Route path="products" element={<PageBoundary><AdminProductsPage /></PageBoundary>} />
          <Route path="orders" element={<PageBoundary><AdminOrdersPage /></PageBoundary>} />
          <Route path="orders/:id" element={<PageBoundary><AdminOrderDetailPage /></PageBoundary>} />
          <Route path="categories" element={<PageBoundary><AdminCategoriesPage /></PageBoundary>} />
          <Route path="reviews" element={<PageBoundary><AdminReviewsPage /></PageBoundary>} />
          <Route path="banners" element={<PageBoundary><AdminBannersPage /></PageBoundary>} />
          <Route path="coupons" element={<PageBoundary><AdminCouponsPage /></PageBoundary>} />
          <Route path="settings" element={<PageBoundary><AdminSettingsPage /></PageBoundary>} />
          <Route path="customers" element={<PageBoundary><AdminCustomersPage /></PageBoundary>} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
