import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from '@/lib/auth';
import Layout from '@/components/Layout';
import HomePage from '@/pages/HomePage';
import SelfCarePage from '@/pages/SelfCarePage';
import ParentsPage from '@/pages/ParentsPage';
import ForumPage from '@/pages/ForumPage';
import StorePage from '@/pages/StorePage';
import ForumPostPage from '@/pages/ForumPostPage';
import ProductDetailPage from '@/pages/store/ProductDetailPage';
import OrdersPage from '@/pages/store/OrdersPage';
import JournalPage from '@/pages/selfcare/JournalPage';
import BreathingPage from '@/pages/selfcare/BreathingPage';
import GroundingPage from '@/pages/selfcare/GroundingPage';
import AffirmationPage from '@/pages/selfcare/AffirmationPage';
import KindnessPage from '@/pages/selfcare/KindnessPage';
import LearningPage from '@/pages/selfcare/LearningPage';
import StressCheckPage from '@/pages/parents/StressCheckPage';
import AgeGuidesPage from '@/pages/parents/AgeGuidesPage';
import ScriptsPage from '@/pages/parents/ScriptsPage';
import MilestonesPage from '@/pages/parents/MilestonesPage';
import ConnectionCardPage from '@/pages/parents/ConnectionCardPage';
import AuthWelcomePage from '@/pages/AuthWelcomePage';
import AuthSignInPage from '@/pages/AuthSignInPage';
import ProfilePage from '@/pages/ProfilePage';
import SubscriptionPage from '@/pages/SubscriptionPage';
import LegalPage from '@/pages/LegalPage';
import '@/App.css';

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<HomePage />} />
            <Route path="selfcare" element={<SelfCarePage />} />
            <Route path="parents" element={<ParentsPage />} />
            <Route path="forum" element={<ForumPage />} />
            <Route path="store" element={<StorePage />} />
            <Route path="forum/:postId" element={<ForumPostPage />} />
            <Route path="store/product/:id" element={<ProductDetailPage />} />
            <Route path="store/orders" element={<OrdersPage />} />
            <Route path="selfcare/journal" element={<JournalPage />} />
            <Route path="selfcare/breathing" element={<BreathingPage />} />
            <Route path="selfcare/grounding" element={<GroundingPage />} />
            <Route path="selfcare/affirmation" element={<AffirmationPage />} />
            <Route path="selfcare/kindness" element={<KindnessPage />} />
            <Route path="selfcare/learning" element={<LearningPage />} />
            <Route path="parents/stress-check" element={<StressCheckPage />} />
            <Route path="parents/age-guides" element={<AgeGuidesPage />} />
            <Route path="parents/scripts" element={<ScriptsPage />} />
            <Route path="parents/milestones" element={<MilestonesPage />} />
            <Route path="parents/connection-card" element={<ConnectionCardPage />} />
            <Route path="subscription" element={<SubscriptionPage />} />
            <Route path="legal/:key" element={<LegalPage />} />
            <Route path="profile" element={<ProfilePage />} />
          </Route>
          <Route path="auth/welcome" element={<AuthWelcomePage />} />
          <Route path="auth/signin" element={<AuthSignInPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
