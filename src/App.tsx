import { lazy, Suspense } from 'react'
import { Route, Routes, useLocation } from 'react-router-dom'

import Header from './components/layout/Header'
import TrialBanner from './components/layout/TrialBanner'
import Footer from './components/layout/Footer'
import BottomNav from './components/layout/BottomNav'
import CookingResumeBar from './components/recipes/CookingResumeBar'
import JoinListCard from './components/shopping/JoinListCard'
import InstallPrompt from './components/InstallPrompt'
import OfflineNotice from './components/OfflineNotice'
import ProtectedRoute from './components/ProtectedRoute'
import PremiumRoute from './components/PremiumRoute'
import ScrollToTop from './components/ScrollToTop'
import ErrorBoundary from './components/ErrorBoundary'
import PageSkeleton from './components/ui/PageSkeleton'

const HomePage = lazy(() => import('./pages/HomePage'))
const RecipesPage = lazy(() => import('./pages/RecipesPage'))
const RecipeDetailsPage = lazy(() => import('./pages/RecipeDetailsPage'))
const AddRecipePage = lazy(() => import('./pages/AddRecipePage'))
const EditRecipePage = lazy(() => import('./pages/EditRecipePage'))
const MyRecipesPage = lazy(() => import('./pages/MyRecipesPage'))
const FavoritesPage = lazy(() => import('./pages/FavoritesPage'))
const AuthPage = lazy(() => import('./pages/AuthPage'))
const ProfilePage = lazy(() => import('./pages/ProfilePage'))
const PublicProfilePage = lazy(() => import('./pages/PublicProfilePage'))
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'))
const ShoppingListPage = lazy(() => import('./pages/ShoppingListPage'))
const FridgePage = lazy(() => import('./pages/FridgePage'))
const MealPlannerPage = lazy(() => import('./pages/MealPlannerPage'))
const SocialPage = lazy(() => import('./pages/SocialPage'))
const AdminPage = lazy(() => import('./pages/AdminPage'))
const IdeasPage = lazy(() => import('./pages/IdeasPage'))
const ToolsPage = lazy(() => import('./pages/ToolsPage'))
const FeedbackPage = lazy(() => import('./pages/FeedbackPage'))
const SubscriptionPage = lazy(() => import('./pages/SubscriptionPage'))
const CollectionsPage = lazy(() => import('./pages/CollectionsPage'))
const CollectionDetailPage = lazy(() => import('./pages/CollectionDetailPage'))

function getPageBackgroundClass(pathname: string) {
  if (pathname === '/') {
    return 'page-background-home'
  }

  if (pathname.startsWith('/frigo')) {
    return 'page-background-fridge'
  }

  if (pathname.startsWith('/shopping-list')) {
    return 'page-background-shopping'
  }

  if (pathname.startsWith('/planning')) {
    return 'page-background-planning'
  }

  if (pathname.startsWith('/favorites')) {
    return 'page-background-favorites'
  }

  if (pathname.startsWith('/my-recipes')) {
    return 'page-background-my-recipes'
  }

  if (pathname.startsWith('/add-recipe')) {
    return 'page-background-add-recipe'
  }

  if (pathname.startsWith('/recipes')) {
    return 'page-background-recipes'
  }

  if (pathname.startsWith('/profile') || pathname.startsWith('/users')) {
    return 'page-background-profile'
  }

  if (pathname.startsWith('/auth')) {
    return 'page-background-auth'
  }

  return 'page-background-default'
}

const PAPER_GRAIN =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='140' height='140'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")"

export default function App() {
  const location = useLocation()
  const pageBackgroundClass = getPageBackgroundClass(location.pathname)

  return (
    <div
      className={`min-h-screen text-slate-900 transition-colors duration-500 ${pageBackgroundClass}`}
    >
      <ScrollToTop />

      <Header />

      <OfflineNotice />

      <TrialBanner />

      <JoinListCard />

      <main className="mx-auto max-w-6xl px-4 py-6 md:px-8">
        <ErrorBoundary resetKey={location.pathname}>
        <Suspense fallback={<PageSkeleton />}>
        <Routes>
          <Route path="/" element={<HomePage />} />

          <Route path="/recipes" element={<RecipesPage />} />
          <Route path="/recipes/:id" element={<RecipeDetailsPage />} />
          <Route
            path="/frigo"
            element={
              <PremiumRoute>
                <FridgePage />
              </PremiumRoute>
            }
          />
          <Route path="/auth" element={<AuthPage key={location.search} />} />
          <Route
            path="/shopping-list"
            element={
              <PremiumRoute>
                <ShoppingListPage />
              </PremiumRoute>
            }
          />
          <Route path="/users/:userId" element={<PublicProfilePage />} />
          <Route
            path="/admin"
            element={
              <ProtectedRoute>
                <AdminPage />
              </ProtectedRoute>
            }
          />
          <Route path="/ideas" element={<IdeasPage />} />
          <Route path="/tools" element={<ToolsPage />} />
          <Route path="/avis" element={<FeedbackPage />} />
          <Route path="/premium" element={<SubscriptionPage />} />

          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <ProfilePage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/add-recipe"
            element={
              <PremiumRoute>
                <AddRecipePage />
              </PremiumRoute>
            }
          />

          <Route
            path="/recipes/:id/edit"
            element={
              <PremiumRoute>
                <EditRecipePage />
              </PremiumRoute>
            }
          />

          <Route
            path="/my-recipes"
            element={
              <PremiumRoute>
                <MyRecipesPage />
              </PremiumRoute>
            }
          />

          <Route
            path="/favorites"
            element={
              <PremiumRoute>
                <FavoritesPage />
              </PremiumRoute>
            }
          />

          <Route
            path="/planning"
            element={
              <PremiumRoute>
                <MealPlannerPage />
              </PremiumRoute>
            }
          />

          <Route
            path="/collections"
            element={
              <PremiumRoute>
                <CollectionsPage />
              </PremiumRoute>
            }
          />

          <Route
            path="/collections/:id"
            element={
              <PremiumRoute>
                <CollectionDetailPage />
              </PremiumRoute>
            }
          />

          <Route
            path="/social"
            element={
              <ProtectedRoute>
                <SocialPage />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
        </Suspense>
        </ErrorBoundary>
      </main>

      <Footer />

      <div className="h-[calc(env(safe-area-inset-bottom)+4.5rem)] lg:hidden print:hidden" />

      <BottomNav />

      <InstallPrompt />

      <CookingResumeBar />

      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 opacity-[0.04] mix-blend-multiply print:hidden"
        style={{ backgroundImage: PAPER_GRAIN, backgroundSize: '140px 140px' }}
      />
    </div>
  )
}