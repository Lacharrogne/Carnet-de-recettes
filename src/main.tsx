import './lib/installPrompt'
import './lib/errorReporting'
import { installPlayful } from './lib/playful'
import CelebrationHost from './components/playful/CelebrationHost'
import './lib/cloudSync'
import './lib/shoppingSync'
import { prepareOffline } from './lib/offlineReady'
import { keepPush } from './lib/push'
import { readStoredUser, supabase } from './lib/supabase'
import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import './index.css'
import { initCursor } from './lib/cursorPreference'
import { AuthProvider } from './context/AuthContext'
import EntitlementProvider from './context/EntitlementProvider'
import RecipeVisibilityProvider from './context/RecipeVisibilityProvider'
import FavoritesProvider from './context/FavoritesProvider'
import ToastProvider from './context/ToastProvider'
import DialogProvider from './components/ui/DialogProvider'
import { Analytics } from '@vercel/analytics/react'

// Applique la préférence de curseur enregistrée avant le premier rendu.
initCursor()

// Service worker (PWA) : installable + coquille disponible hors-ligne.
// Uniquement en production, pour ne pas gêner le rechargement à chaud en dev.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    // Au calme, une fois la page affichée.
    window.setTimeout(() => void prepareOffline(), 3000)
    window.setTimeout(
      () => void keepPush(supabase, 'recettes', readStoredUser()?.id ?? null),
      4000,
    )
    navigator.serviceWorker.register('/sw.js').catch((error) => {
      // Refusé par le navigateur (navigation privée, robot, extension) : le site marche sans.
      console.warn('Échec de l’enregistrement du service worker :', error)
    })
  })
}

// Animations ludiques : explosions d'emoji déclaratives (data-burst).
installPlayful()

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <EntitlementProvider>
          <RecipeVisibilityProvider>
            <FavoritesProvider>
              <ToastProvider>
                <DialogProvider>
                  <Analytics />
                  <App />
                  <CelebrationHost />
                </DialogProvider>
              </ToastProvider>
            </FavoritesProvider>
          </RecipeVisibilityProvider>
        </EntitlementProvider>
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>,
)