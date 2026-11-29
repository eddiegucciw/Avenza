import { Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./hooks/useAuth";
import { Header } from "./components/Header";
import { BottomNav } from "./components/BottomNav";
import Home from "./pages/Home";
import Shop from "./pages/Shop";
import ProductDetail from "./pages/ProductDetail";
import Cart from "./pages/Cart";
import Checkout from "./pages/Checkout";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Account from "./pages/Account";
import AccountOrders from "./pages/AccountOrders";
import OrderDetail from "./pages/OrderDetail";
import SellerRegistration from "./pages/SellerRegistration";
import SellerDashboard from "./pages/seller/Dashboard";
import SellerProducts from "./pages/seller/Products";
import SellerProductForm from "./pages/seller/ProductForm";
import SellerOrders from "./pages/seller/Orders";
import SellerSubscription from "./pages/seller/Subscription";
import SellerStore from "./pages/seller/Store";
import AdminDashboard from "./pages/admin/Dashboard";
import AdminApplications from "./pages/admin/Applications";
import AdminProducts from "./pages/admin/Products";
import AdminOrders from "./pages/admin/Orders";
import AdminPlans from "./pages/admin/Plans";
import AdminUsers from "./pages/admin/Users";
import AdminSettings from "./pages/admin/Settings";
import AdminSubscriptions from "./pages/admin/Subscriptions";
import AdminPochi from "./pages/admin/Pochi";
import NotFound from "./pages/NotFound";
import Categories from "./pages/Categories";
import Wishlist from "./pages/Wishlist";
import More from "./pages/More";
import Notifications from "./pages/Notifications";
import StorePage from "./pages/StorePage";
import Chats from "./pages/Chats";
import ChatThread from "./pages/ChatThread";

function RequireAuth({ children }: { children: JSX.Element }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="p-20 text-center text-stone">Loading…</div>;
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

function RequireRole({ role, children }: { role: "seller" | "admin"; children: JSX.Element }) {
  const { user, profile, loading } = useAuth();
  if (loading) return <div className="p-20 text-center text-stone">Loading…</div>;
  if (!user) return <Navigate to="/login" replace />;
  // Admins can also use the seller pages for their own store.
  const ok = profile?.role === role || (role === "seller" && profile?.role === "admin");
  if (!ok) return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  return (
    <AuthProvider>
      <div className="min-h-screen flex flex-col">
        <Header />
        <main className="flex-1 pb-24 md:pb-12">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/shop" element={<Shop />} />
            <Route path="/shop/:category" element={<Shop />} />
            <Route path="/search" element={<Shop />} />
            <Route path="/product/:productId" element={<ProductDetail />} />
            <Route path="/store/:storeId" element={<StorePage />} />
            <Route path="/cart" element={<Cart />} />
            <Route path="/categories" element={<Categories />} />
            <Route path="/wishlist" element={<Wishlist />} />
            <Route path="/more" element={<More />} />
            <Route path="/notifications" element={<RequireAuth><Notifications /></RequireAuth>} />
            <Route path="/chats" element={<RequireAuth><Chats /></RequireAuth>} />
            <Route path="/chats/:chatId" element={<RequireAuth><ChatThread /></RequireAuth>} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/seller-registration" element={<SellerRegistration />} />

            <Route path="/checkout" element={<RequireAuth><Checkout /></RequireAuth>} />
            <Route path="/account" element={<RequireAuth><Account /></RequireAuth>} />
            <Route path="/account/orders" element={<RequireAuth><AccountOrders /></RequireAuth>} />
            <Route path="/account/orders/:orderId" element={<RequireAuth><OrderDetail /></RequireAuth>} />

            <Route path="/seller" element={<RequireRole role="seller"><SellerDashboard /></RequireRole>} />
            <Route path="/seller/dashboard" element={<RequireRole role="seller"><SellerDashboard /></RequireRole>} />
            <Route path="/seller/store" element={<RequireRole role="seller"><SellerStore /></RequireRole>} />
            <Route path="/seller/products" element={<RequireRole role="seller"><SellerProducts /></RequireRole>} />
            <Route path="/seller/products/new" element={<RequireRole role="seller"><SellerProductForm /></RequireRole>} />
            <Route path="/seller/products/:productId" element={<RequireRole role="seller"><SellerProductForm /></RequireRole>} />
            <Route path="/seller/orders" element={<RequireRole role="seller"><SellerOrders /></RequireRole>} />
            <Route path="/seller/subscription" element={<RequireRole role="seller"><SellerSubscription /></RequireRole>} />

            <Route path="/admin" element={<RequireRole role="admin"><AdminDashboard /></RequireRole>} />
            <Route path="/admin/dashboard" element={<RequireRole role="admin"><AdminDashboard /></RequireRole>} />
            <Route path="/admin/settings" element={<RequireRole role="admin"><AdminSettings /></RequireRole>} />
            <Route path="/admin/applications" element={<RequireRole role="admin"><AdminApplications /></RequireRole>} />
            <Route path="/admin/products" element={<RequireRole role="admin"><AdminProducts /></RequireRole>} />
            <Route path="/admin/orders" element={<RequireRole role="admin"><AdminOrders /></RequireRole>} />
            <Route path="/admin/plans" element={<RequireRole role="admin"><AdminPlans /></RequireRole>} />
            <Route path="/admin/users" element={<RequireRole role="admin"><AdminUsers /></RequireRole>} />
            <Route path="/admin/subscriptions" element={<RequireRole role="admin"><AdminSubscriptions /></RequireRole>} />
            <Route path="/admin/pochi" element={<RequireRole role="admin"><AdminPochi /></RequireRole>} />

            <Route path="*" element={<NotFound />} />
          </Routes>
        </main>
        <BottomNav />
      </div>
    </AuthProvider>
  );
}
