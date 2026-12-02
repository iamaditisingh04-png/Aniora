import { AnimatePresence, motion } from 'framer-motion'
import { Suspense, lazy, useEffect } from 'react'
import { Route, Routes, useLocation } from 'react-router-dom'
import { AppLayout } from './components/layout/AppLayout'
import { LibraryProvider } from './lib/library'
import { PreferencesProvider } from './lib/preferences'
import { AuthProvider } from './lib/auth'
import { OnboardingProvider } from './onboarding/OnboardingContext'
import { ErrorBoundary } from './components/system/ErrorBoundary'
import Home from './pages/Home'

// Only the landing experience is in the initial bundle; every other route is
// split so the 3D shelves, charts and player code load on demand.
const Discover = lazy(() => import('./pages/Discover'))
const AnimeDetail = lazy(() => import('./pages/AnimeDetail'))
const Library = lazy(() => import('./pages/Library'))
const Mood = lazy(() => import('./pages/Mood'))
const Profile = lazy(() => import('./pages/Profile'))
const Stats = lazy(() => import('./pages/Stats'))
const Settings = lazy(() => import('./pages/Settings'))
const NotFound = lazy(() => import('./pages/NotFound'))
const Watch = lazy(() => import('./pages/Watch'))
const Auth = lazy(() => import('./pages/Auth'))
const Community = lazy(() => import('./pages/Community'))
const CommunityGuidelines = lazy(() => import('./pages/CommunityGuidelines'))
const CommunityProfile = lazy(() => import('./pages/CommunityProfile'))
const Debates = lazy(() => import('./pages/Debates'))
const DebateDetail = lazy(() => import('./pages/DebateDetail'))
const Requests = lazy(() => import('./pages/Requests'))
const Feedback = lazy(() => import('./pages/Feedback'))
const WatchTogether = lazy(() => import('./pages/WatchTogether'))
const WatchRoom = lazy(() => import('./pages/WatchRoom'))
const AdminLogin = lazy(() => import('./admin/AdminLogin'))
const AdminLayout = lazy(() =>
  import('./admin/AdminAuth').then((mod) => ({ default: mod.AdminLayout })),
)
const AdminDashboard = lazy(() => import('./admin/AdminDashboard'))
const AdminAnimeList = lazy(() => import('./admin/AdminAnimeList'))
const AdminAnimeEdit = lazy(() => import('./admin/AdminAnimeEdit'))
const AdminMedia = lazy(() => import('./admin/AdminMedia'))
const AdminMediaControl = lazy(() => import('./admin/AdminMediaControl'))
const AdminHeroMedia = lazy(() => import('./admin/AdminHeroMedia'))
const AdminAudit = lazy(() => import('./admin/AdminAudit'))
const AdminCommunity = lazy(() => import('./admin/AdminCommunity'))

function ScrollManager() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return null
}

function RouteFallback() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <span
        role="status"
        aria-label="Loading"
        className="h-7 w-7 animate-spin rounded-full border border-white/15 border-t-lav"
      />
    </div>
  )
}

function AnimatedPublicRoutes() {
  const location = useLocation()
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={location.pathname}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.16, ease: 'easeOut' }}
      >
        <Routes location={location}>
          <Route path="/" element={<Home />} />
          <Route path="/discover" element={<Discover />} />
          <Route path="/anime/:id" element={<AnimeDetail />} />
          <Route path="/library" element={<Library />} />
          <Route path="/mood" element={<Mood />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/stats" element={<Stats />} />
          <Route path="/community" element={<Community />} />
          <Route path="/community/guidelines" element={<CommunityGuidelines />} />
          <Route path="/community/debates" element={<Debates />} />
          <Route path="/community/debates/:slug" element={<DebateDetail />} />
          <Route path="/community/requests" element={<Requests />} />
          <Route path="/community/feedback" element={<Feedback />} />
          <Route path="/community/watch" element={<WatchTogether />} />
          <Route path="/community/watch/:code" element={<WatchRoom />} />
          <Route path="/community/u/:id" element={<CommunityProfile />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </motion.div>
    </AnimatePresence>
  )
}

export default function App() {
  return (
    <ErrorBoundary>
      <PreferencesProvider>
        <LibraryProvider>
          <AuthProvider>
            <OnboardingProvider>
            <Suspense fallback={<RouteFallback />}>
            <Routes>
              <Route path="/login" element={<Auth mode="login" />} />
              <Route path="/register" element={<Auth mode="register" />} />
              <Route path="/reset" element={<Auth mode="reset" />} />
              <Route path="/admin/login" element={<AdminLogin />} />
              <Route path="/admin" element={<AdminLayout />}>
                <Route index element={<AdminDashboard />} />
                <Route path="anime" element={<AdminAnimeList />} />
                <Route path="anime/new" element={<AdminAnimeEdit />} />
                <Route path="anime/:id" element={<AdminAnimeEdit />} />
                <Route path="media" element={<AdminMedia />} />
                <Route path="media-control" element={<AdminMediaControl />} />
                <Route path="hero" element={<AdminHeroMedia />} />
                <Route path="community" element={<AdminCommunity />} />
                <Route path="audit" element={<AdminAudit />} />
              </Route>

              <Route
                path="/watch/:id"
                element={
                  <AppLayout>
                    <ScrollManager />
                    <Suspense fallback={<RouteFallback />}>
                      <Watch />
                    </Suspense>
                  </AppLayout>
                }
              />

              {/*
                The suspense boundary sits inside AppLayout, so lazy routes
                stream in while the navbar, footer and background stay put
                instead of the whole shell being replaced by a spinner.
              */}
              <Route
                path="*"
                element={
                  <AppLayout>
                    <ScrollManager />
                    <Suspense fallback={<RouteFallback />}>
                      <AnimatedPublicRoutes />
                    </Suspense>
                  </AppLayout>
                }
              />
            </Routes>
            </Suspense>
            </OnboardingProvider>
          </AuthProvider>
        </LibraryProvider>
      </PreferencesProvider>
    </ErrorBoundary>
  )
}
