import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { LanguageProvider, useLanguage } from './context/LanguageContext';
import { ProtectedRoute } from './components/common/ProtectedRoute';

// Layout
import { Navbar } from './components/layout/Navbar';
import { Footer } from './components/layout/Footer';

// Public Pages
import { Home } from './pages/Home';
import { Discover } from './pages/Discover';
import { PublicArtistProfile } from './pages/PublicArtistProfile';
import { HowItWorks } from './pages/HowItWorks';
import { About } from './pages/About';
import { Contact } from './pages/Contact';
import { Privacy } from './pages/Privacy';
import { Terms } from './pages/Terms';
import { Pricing } from './pages/Pricing';
import { RefundPolicy } from './pages/RefundPolicy';
import { SafetyCentre } from './pages/SafetyCentre';

// Billing Page (Protected)
import { Billing } from './pages/Billing';

// Auth Pages
import { Login } from './pages/Login';
import { Register } from './pages/Register';
import { ForgotPassword } from './pages/ForgotPassword';
import { ResetPassword } from './pages/ResetPassword';
import { VerifyEmail } from './pages/VerifyEmail';

// Artist Pages (Protected)
import { ArtistDashboard } from './pages/ArtistDashboard';
import { ArtistAvailability } from './pages/ArtistAvailability';
import { ArtistSettings } from './pages/ArtistSettings';

// Producer Pages (Protected)
import { ProducerDashboard } from './pages/ProducerDashboard';
import { ProjectsList } from './pages/ProjectsList';
import { ProjectDetail } from './pages/ProjectDetail';
import { ProjectRoleDetail } from './pages/ProjectRoleDetail';
import { SavedArtists } from './pages/SavedArtists';
import { ProducerSettings } from './pages/ProducerSettings';

// Shared Protected & Community Pages
import { Messages } from './pages/Messages';
import { Notifications } from './pages/Notifications';
import { CastingCalls } from './pages/CastingCalls';
import { Auditions } from './pages/Auditions';
import { Learn } from './pages/Learn';
import { TeacherDetail } from './pages/TeacherDetail';
import { TeacherDashboard } from './pages/TeacherDashboard';
import { Locations } from './pages/Locations';
import { VenueDetail } from './pages/VenueDetail';
import { VenueOwnerDashboard } from './pages/VenueOwnerDashboard';
import { Meetups } from './pages/Meetups';

// Admin Pages (Protected)
import { AdminPanel } from './pages/AdminPanel';

// Error Pages
import { NotFound } from './pages/NotFound';
import { Forbidden } from './pages/Forbidden';
import { ServerError } from './pages/ServerError';

const RouteTitleManager = () => {
  const location = useLocation();
  const { lang, t } = useLanguage();

  useEffect(() => {
    const path = location.pathname;
    let key = 'default';

    if (path === '/') key = 'home';
    else if (path === '/discover' || path === '/browse') key = 'discover';
    else if (path.startsWith('/artists/')) key = 'artistProfile';
    else if (path === '/how-it-works') key = 'howItWorks';
    else if (path === '/about') key = 'about';
    else if (path === '/contact') key = 'contact';
    else if (path === '/privacy') key = 'privacy';
    else if (path === '/terms') key = 'terms';
    else if (path === '/pricing') key = 'pricing';
    else if (path === '/billing') key = 'billing';
    else if (path === '/refund-policy') key = 'refundPolicy';
    else if (path === '/login') key = 'login';
    else if (path === '/register') key = 'register';
    else if (path === '/forgot-password') key = 'forgotPassword';
    else if (path === '/reset-password') key = 'resetPassword';
    else if (path === '/verify-email') key = 'verifyEmail';
    else if (path === '/dashboard/artist') key = 'artistDashboard';
    else if (path === '/artist/availability') key = 'artistAvailability';
    else if (path === '/artist/settings') key = 'artistSettings';
    else if (path === '/dashboard/producer') key = 'producerDashboard';
    else if (path === '/projects') key = 'projects';
    else if (path.includes('/roles/')) key = 'projectRole';
    else if (path.startsWith('/projects/')) key = 'projectDetail';
    else if (path === '/saved-artists') key = 'savedArtists';
    else if (path === '/producer/settings') key = 'producerSettings';
    else if (path === '/messages') key = 'messages';
    else if (path === '/notifications') key = 'notifications';
    else if (path === '/casting-calls') key = 'castingCalls';
    else if (path === '/auditions') key = 'auditions';
    else if (path === '/learn' || path.startsWith('/learn/')) key = 'learn';
    else if (path === '/locations' || path.startsWith('/locations/')) key = 'locations';
    else if (path === '/meetups') key = 'meetups';
    else if (path === '/me/profile') key = 'meProfile';
    else if (path === '/dashboard/teacher') key = 'teacherDashboard';
    else if (path === '/dashboard/venue') key = 'venueDashboard';
    else if (path === '/admin') key = 'admin';
    else if (path === '/forbidden') key = 'forbidden';
    else if (path === '/500') key = 'serverError';
    else if (path === '/404') key = 'notFound';

    const FALLBACK_TITLES = {
      default: 'ArtistHub',
      home: 'ArtistHub | Maharashtra & Regional Talent',
      discover: 'Browse Talent | ArtistHub',
      artistProfile: 'Artist Profile | ArtistHub',
      howItWorks: 'How It Works | ArtistHub',
      about: 'About | ArtistHub',
      contact: 'Contact | ArtistHub',
      privacy: 'Privacy Policy | ArtistHub',
      terms: 'Terms of Service | ArtistHub',
      pricing: 'Pricing & Plans | ArtistHub',
      billing: 'Billing | ArtistHub',
      refundPolicy: 'Refund Policy | ArtistHub',
      login: 'Sign In | ArtistHub',
      register: 'Join Ensemble | ArtistHub',
      forgotPassword: 'Forgot Password | ArtistHub',
      resetPassword: 'Reset Password | ArtistHub',
      verifyEmail: 'Verify Email | ArtistHub',
      artistDashboard: 'My Studio | ArtistHub',
      artistAvailability: 'Availability | ArtistHub',
      artistSettings: 'Account Settings | ArtistHub',
      producerDashboard: 'Casting Desk | ArtistHub',
      projects: 'Projects | ArtistHub',
      projectRole: 'Role Kanban | ArtistHub',
      projectDetail: 'Project Details | ArtistHub',
      savedArtists: 'Saved Talent | ArtistHub',
      producerSettings: 'Producer Settings | ArtistHub',
      messages: 'Messages | ArtistHub',
      notifications: 'Notifications | ArtistHub',
      castingCalls: 'Casting Calls | ArtistHub',
      auditions: 'Auditions | ArtistHub',
      learn: 'Learn | ArtistHub',
      locations: 'Locations | ArtistHub',
      meetups: 'Meetups | ArtistHub',
      meProfile: 'My Profile | ArtistHub',
      teacherDashboard: 'Classroom | ArtistHub',
      venueDashboard: 'Locations Desk | ArtistHub',
      admin: 'Admin Control Room | ArtistHub',
      forbidden: 'Access Restricted | ArtistHub',
      serverError: 'Server Error | ArtistHub',
      notFound: 'Page Not Found | ArtistHub',
    };

    const resolvedTitle = t(`routeTitles.${key}`, FALLBACK_TITLES[key] || 'ArtistHub');
    document.title = resolvedTitle.startsWith('routeTitles.') ? (FALLBACK_TITLES[key] || 'ArtistHub') : resolvedTitle;
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) {
      metaDesc.setAttribute('content', t('routeTitles.metaDescription'));
    }
  }, [location.pathname, lang, t]);

  return null;
};

export const App = () => {
  return (
    <AuthProvider>
      <LanguageProvider>
        <ToastProvider>
          <BrowserRouter basename={import.meta.env.BASE_URL}>
          <RouteTitleManager />
          <div className="min-h-screen flex flex-col bg-bg text-ink">
            <Navbar />
            <main className="flex-1">
              <Routes>
                {/* Public Routes */}
                <Route path="/" element={<Home />} />
                <Route
                  path="/discover"
                  element={
                    <ProtectedRoute allowedRoles={['producer', 'admin']}>
                      <Discover />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/browse"
                  element={
                    <ProtectedRoute allowedRoles={['producer', 'admin']}>
                      <Discover />
                    </ProtectedRoute>
                  }
                />
                <Route path="/artists/:id" element={<PublicArtistProfile />} />
                <Route path="/how-it-works" element={<HowItWorks />} />
                <Route path="/about" element={<About />} />
                <Route path="/contact" element={<Contact />} />
                <Route path="/privacy" element={<Privacy />} />
                <Route path="/terms" element={<Terms />} />
                <Route path="/pricing" element={<Pricing />} />
                <Route path="/refund-policy" element={<RefundPolicy />} />
              <Route path="/safety" element={<SafetyCentre />} />

                {/* Billing (Shared Protected: all 5 roles) */}
                <Route
                  path="/billing"
                  element={
                    <ProtectedRoute allowedRoles={['artist', 'producer', 'teacher', 'venue_owner', 'admin']}>
                      <Billing />
                    </ProtectedRoute>
                  }
                />

                {/* Own Artist Profile Route */}
                <Route
                  path="/me/profile"
                  element={
                    <ProtectedRoute allowedRoles={['artist', 'admin']}>
                      <PublicArtistProfile selfOnly={true} />
                    </ProtectedRoute>
                  }
                />

                {/* Community, Learning, Locations, Meetups */}
                <Route path="/learn" element={<Learn />} />
                <Route path="/learn/:id" element={<TeacherDetail />} />
                <Route path="/locations" element={<Locations />} />
                <Route path="/locations/:id" element={<VenueDetail />} />
                <Route path="/casting-calls" element={<CastingCalls />} />
                <Route
                  path="/meetups"
                  element={
                    <ProtectedRoute allowedRoles={['artist', 'producer', 'teacher', 'venue_owner', 'admin']}>
                      <Meetups />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/auditions"
                  element={
                    <ProtectedRoute allowedRoles={['artist', 'producer', 'admin']}>
                      <Auditions />
                    </ProtectedRoute>
                  }
                />

                {/* Teacher & Venue Owner Dashboards */}
                <Route
                  path="/dashboard/teacher"
                  element={
                    <ProtectedRoute allowedRoles={['teacher', 'admin']}>
                      <TeacherDashboard />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/dashboard/venue"
                  element={
                    <ProtectedRoute allowedRoles={['venue_owner', 'admin']}>
                      <VenueOwnerDashboard />
                    </ProtectedRoute>
                  }
                />

                {/* Auth Routes */}
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />
                <Route path="/forgot-password" element={<ForgotPassword />} />
                <Route path="/reset-password" element={<ResetPassword />} />
                <Route path="/verify-email" element={<VerifyEmail />} />

                {/* Artist Routes (Guarded: artist) */}
                <Route
                  path="/dashboard/artist"
                  element={
                    <ProtectedRoute allowedRoles={['artist', 'admin']}>
                      <ArtistDashboard />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/artist/availability"
                  element={
                    <ProtectedRoute allowedRoles={['artist', 'admin']}>
                      <ArtistAvailability />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/artist/settings"
                  element={
                    <ProtectedRoute allowedRoles={['artist', 'admin']}>
                      <ArtistSettings />
                    </ProtectedRoute>
                  }
                />

                {/* Producer Routes (Guarded: producer) */}
                <Route
                  path="/dashboard/producer"
                  element={
                    <ProtectedRoute allowedRoles={['producer', 'admin']}>
                      <ProducerDashboard />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/projects"
                  element={
                    <ProtectedRoute allowedRoles={['producer', 'admin']}>
                      <ProjectsList />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/projects/:id"
                  element={
                    <ProtectedRoute allowedRoles={['producer', 'admin']}>
                      <ProjectDetail />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/projects/:id/roles/:roleId"
                  element={
                    <ProtectedRoute allowedRoles={['producer', 'admin']}>
                      <ProjectRoleDetail />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/saved-artists"
                  element={
                    <ProtectedRoute allowedRoles={['producer', 'admin']}>
                      <SavedArtists />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/producer/settings"
                  element={
                    <ProtectedRoute allowedRoles={['producer', 'admin']}>
                      <ProducerSettings />
                    </ProtectedRoute>
                  }
                />

                {/* Shared Authenticated Routes */}
                <Route
                  path="/messages"
                  element={
                    <ProtectedRoute allowedRoles={['artist', 'producer', 'teacher', 'venue_owner', 'admin']}>
                      <Messages />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/notifications"
                  element={
                    <ProtectedRoute allowedRoles={['artist', 'producer', 'teacher', 'venue_owner', 'admin']}>
                      <Notifications />
                    </ProtectedRoute>
                  }
                />

                {/* Admin Routes (Guarded: admin) */}
                <Route
                  path="/admin"
                  element={
                    <ProtectedRoute allowedRoles={['admin']}>
                      <AdminPanel />
                    </ProtectedRoute>
                  }
                />

                {/* Error Pages */}
                <Route path="/forbidden" element={<Forbidden />} />
                <Route path="/500" element={<ServerError />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </main>
            <Footer />
          </div>
        </BrowserRouter>
      </ToastProvider>
      </LanguageProvider>
    </AuthProvider>
  );
};

export default App;
