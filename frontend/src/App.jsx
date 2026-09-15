import { Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import { useAuth } from './auth';
import Home from './pages/Home';
import Welcome from './pages/Welcome';
import Onboarding from './pages/Onboarding';
import InterestPicker from './pages/InterestPicker';
import SignIn from './pages/SignIn';
import ForgotPassword from './pages/ForgotPassword';
import Profile from './pages/Profile';
import SelfCare from './pages/SelfCare';
import Journal from './pages/selfcare/Journal';
import Breathing from './pages/selfcare/Breathing';
import Grounding from './pages/selfcare/Grounding';
import Affirmation from './pages/selfcare/Affirmation';
import Kindness from './pages/selfcare/Kindness';
import Learning from './pages/selfcare/Learning';
import ParentsCorner from './pages/ParentsCorner';
import StressCheck from './pages/StressCheck';
import AgeGuides from './pages/AgeGuides';
import Scripts from './pages/Scripts';
import Milestones from './pages/Milestones';
import SosScripts from './pages/SosScripts';
import ConnectionCard from './pages/ConnectionCard';
import Forum from './pages/Forum';
import PostDetail from './pages/PostDetail';
import Store from './pages/Store';
import ProductDetail from './pages/ProductDetail';
import Checkout from './pages/Checkout';
import OrderSuccess from './pages/OrderSuccess';
import Orders from './pages/Orders';
import PlusHome from './pages/PlusHome';
import PlusCategory from './pages/PlusCategory';
import PlusPlayer from './pages/PlusPlayer';
import Subscription from './pages/Subscription';
import Legal from './pages/Legal';
import Contact from './pages/Contact';
import Admin from './pages/Admin';
import AuthCallback from './pages/AuthCallback';

/* Redirect new Google users to interest-picker */
function AuthRedirectGuard() {
  const { pendingNewUser, setPendingNewUser, hydrated } = useAuth();
  if (!hydrated) return null;
  if (pendingNewUser) {
    setPendingNewUser(false);
    return <Navigate to="/interest-picker" replace />;
  }
  return <Home />;
}

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<AuthRedirectGuard />} />
        <Route path="welcome" element={<Welcome />} />
        <Route path="onboarding" element={<Onboarding />} />
        <Route path="interest-picker" element={<InterestPicker />} />
        <Route path="auth/callback" element={<AuthCallback />} />
        <Route path="selfcare" element={<SelfCare />} />
        <Route path="selfcare/journal" element={<Journal />} />
        <Route path="selfcare/breathing" element={<Breathing />} />
        <Route path="selfcare/grounding" element={<Grounding />} />
        <Route path="selfcare/affirmation" element={<Affirmation />} />
        <Route path="selfcare/kindness" element={<Kindness />} />
        <Route path="selfcare/learning" element={<Learning />} />
        <Route path="parents" element={<ParentsCorner />} />
        <Route path="parents/stress-check" element={<StressCheck />} />
        <Route path="parents/age-guides" element={<AgeGuides />} />
        <Route path="parents/scripts" element={<Scripts />} />
        <Route path="parents/milestones" element={<Milestones />} />
        <Route path="parents/sos-scripts" element={<SosScripts />} />
        <Route path="parents/connection-card" element={<ConnectionCard />} />
        <Route path="forum" element={<Forum />} />
        <Route path="forum/:postId" element={<PostDetail />} />
        <Route path="store" element={<Store />} />
        <Route path="store/product/:id" element={<ProductDetail />} />
        <Route path="store/checkout/:productId" element={<Checkout />} />
        <Route path="store/success/:orderId" element={<OrderSuccess />} />
        <Route path="store/orders" element={<Orders />} />
        <Route path="plus" element={<PlusHome />} />
        <Route path="plus/category/:id" element={<PlusCategory />} />
        <Route path="plus/play/:id" element={<PlusPlayer />} />
        <Route path="subscription" element={<Subscription />} />
        <Route path="auth/signin" element={<SignIn />} />
        <Route path="auth/forgot-password" element={<ForgotPassword />} />
        <Route path="profile" element={<Profile />} />
        <Route path="legal/:key" element={<Legal />} />
        <Route path="contact" element={<Contact />} />
        <Route path="admin/*" element={<Admin />} />
      </Route>
    </Routes>
  );
}
