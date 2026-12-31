import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { AccountNeeded } from '../components/AccountNeeded'
import Alert from '../components/ui/Alert'
import Button from '../components/ui/Button'
import { TermsCheckbox } from '../components/ui/TermsCheckbox'
import { VITRINE_URL } from '../config/site'
import { useAuth } from '../context/useAuth'
import { APP_NAME, LOGO_SRC } from '../data/brand'
import { accountReason } from '../lib/accountReasons'
import { authErrorMessage } from '../lib/authErrors'
import { readReturnPath } from '../lib/returnPath'
import { acceptedTerms, TERMS_NEEDED } from '../lib/terms'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import { supabase } from '../lib/supabase'

type SupabaseLikeError = {
  message?: string
}

function cleanFileName(fileName: string) {
  return fileName
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9.-]/g, '')
}

/** `/auth?inscription` : tout bouton qui invite à créer un compte, ici ou sur lescarnets.app. */
function wantsSignUp() {
  return new URLSearchParams(window.location.search).has('inscription')
}

/** `/auth?pour=…` : un geste demande un compte (favori, note…), on dit d'abord pourquoi. */
export default function AuthPage() {
  const { search } = window.location
  const wanted = new URLSearchParams(search).get('pour')
  if (wanted) return <AccountNeeded reason={accountReason(wanted)} from={readReturnPath(search)} />
  return <AuthForm />
}

function AuthForm() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [returnPath] = useState(() => readReturnPath(window.location.search))

  const [mode, setMode] = useState<'login' | 'signup'>(() => (wantsSignUp() ? 'signup' : 'login'))
  useDocumentTitle(mode === 'login' ? 'Connexion' : 'Créer un compte')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [username, setUsername] = useState('')
  const [hasAcceptedTerms, setHasAcceptedTerms] = useState(false)
  const [avatarFile, setAvatarFile] = useState<File | null>(null)
  const [avatarPreview, setAvatarPreview] = useState('')
  const [message, setMessage] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [loading, setLoading] = useState(false)

  function handleAvatarChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null

    setAvatarFile(file)
    setErrorMessage('')

    if (!file) {
      setAvatarPreview('')
      return
    }

    if (!file.type.startsWith('image/')) {
      setAvatarFile(null)
      setAvatarPreview('')
      setErrorMessage('Le fichier choisi doit être une image.')
      return
    }

    if (file.size > 2 * 1024 * 1024) {
      setAvatarFile(null)
      setAvatarPreview('')
      setErrorMessage('La photo ne doit pas dépasser 2 Mo.')
      return
    }

    const reader = new FileReader()

    reader.onload = () => {
      setAvatarPreview(String(reader.result))
    }

    reader.readAsDataURL(file)
  }

  async function uploadAvatar(userId: string) {
    if (!avatarFile) return ''

    const fileExtension = avatarFile.name.split('.').pop() || 'jpg'
    const fileNameWithoutExtension = avatarFile.name.replace(/\.[^/.]+$/, '')
    const fileName = `${Date.now()}-${cleanFileName(
      fileNameWithoutExtension,
    )}.${fileExtension}`

    const filePath = `${userId}/${fileName}`

    const { error } = await supabase.storage
      .from('avatars')
      .upload(filePath, avatarFile, {
        cacheControl: '3600',
        upsert: true,
      })

    if (error) throw error

    const { data } = supabase.storage.from('avatars').getPublicUrl(filePath)

    return data.publicUrl
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoading(true)
    setMessage('')
    setErrorMessage('')

    try {
      if (mode === 'signup') {
        const cleanUsername = username.trim()

        if (!cleanUsername) {
          setErrorMessage('Vous devez choisir un pseudo.')
          setLoading(false)
          return
        }

        if (!hasAcceptedTerms) {
          setErrorMessage(TERMS_NEEDED)
          setLoading(false)
          return
        }

        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              username: cleanUsername,
              ...acceptedTerms(),
            },
          },
        })

        if (error) throw error

        if (data.user && data.session) {
          const avatarUrl = await uploadAvatar(data.user.id)

          const { error: profileError } = await supabase.from('profiles').upsert({
            user_id: data.user.id,
            username: cleanUsername,
            bio: '',
            avatar_url: avatarUrl,
            updated_at: new Date().toISOString(),
          })

          if (profileError) throw profileError

          navigate(returnPath, { replace: true })
          return
        }

        setMessage(
          'Compte créé ! Touchez le bouton de l’e-mail que nous venons de vous envoyer. Il n’est pas là ? Regardez dans les indésirables. Votre pseudo est enregistré, vous pourrez ajouter une photo depuis votre profil.',
        )
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        })

        if (error) throw error

        navigate(returnPath, { replace: true })
      }
    } catch (error: unknown) {
      console.error(error)

      const err = error as SupabaseLikeError
      setErrorMessage(
        err.message ? authErrorMessage(err.message) : "Impossible de terminer l'action.",
      )
    } finally {
      setLoading(false)
    }
  }

  // Déjà connecté : ici, ou dans un autre onglet après l'e-mail de confirmation.
  if (user && !loading) return <Navigate to={returnPath} replace />

  return (
    <section className="mx-auto max-w-md rounded-3xl shadow-sm bg-white p-5 md:p-6">
      <div className="mb-6 flex flex-col items-center text-center">
        <img
          src={LOGO_SRC}
          alt={APP_NAME}
          className="h-16 w-16 object-contain drop-shadow-md"
        />

        <h1 className="mt-3 text-espresso text-2xl">
          {mode === 'login' ? 'Heureux de vous revoir !' : 'Créez votre carnet'}
        </h1>

        <p className="mt-2 leading-7 text-cacao/80">
          {mode === 'login'
            ? 'Connectez-vous pour retrouver vos recettes, vos courses et votre planning.'
            : 'Quelques secondes suffisent pour commencer votre carnet de cuisine.'}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-5">
        {mode === 'signup' && (
          <>
            <div>
              <label htmlFor="auth-username" className="mb-2 block font-bold text-stone-800">
                Pseudo
              </label>

              <input
                id="auth-username"
                autoComplete="nickname"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Ex : Julie, Cuisine du dimanche..."
                className="pop-field"
                required
              />
            </div>

            <div>
              <p className="mb-2 font-bold text-stone-800">
                Photo de profil
              </p>

              <div className="flex items-center gap-4">
                <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full bg-orange-100 text-3xl ring-1 ring-orange-200">
                  {avatarPreview ? (
                    <img
                      src={avatarPreview}
                      alt="Aperçu de la photo de profil"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    '👤'
                  )}
                </div>

                <label className="cursor-pointer rounded-full bg-card px-5 py-3 text-sm font-bold text-orange-700 transition hover:bg-orange-50 shadow-sm">
                  Choisir une photo
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarChange}
                    className="hidden"
                  />
                </label>
              </div>

              <p className="mt-2 text-xs font-medium text-stone-500">
                Image conseillée&nbsp;: carrée, maximum 2 Mo.
              </p>
            </div>
          </>
        )}

        <div>
          <label htmlFor="auth-email" className="mb-2 block font-bold text-stone-800">Email</label>

          <input
            id="auth-email"
            autoComplete="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="pop-field"
            required
          />
        </div>

        <div>
          <label htmlFor="auth-password" className="mb-2 block font-bold text-stone-800">
            Mot de passe
          </label>

          <div className="relative">
            <input
              id="auth-password"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === 'signup' ? 'Minimum 6 caractères' : undefined}
              minLength={mode === 'signup' ? 6 : undefined}
              className="pop-field pr-14"
              required
            />

            <button
              type="button"
              onClick={() => setShowPassword((current) => !current)}
              className="absolute right-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-lg transition hover:bg-orange-50"
              aria-label={
                showPassword
                  ? 'Cacher le mot de passe'
                  : 'Afficher le mot de passe'
              }
            >
              {showPassword ? '🙈' : '👁️'}
            </button>
          </div>
        </div>

        {mode === 'login' && (
          <a
            href={`${VITRINE_URL}/#mot-de-passe`}
            className="w-fit py-1 text-sm font-bold text-terracotta-deep! underline!"
          >
            Mot de passe oublié&nbsp;?
          </a>
        )}

        {mode === 'signup' && (
          <TermsCheckbox checked={hasAcceptedTerms} onChange={setHasAcceptedTerms} />
        )}

        {message && <Alert tone="success">{message}</Alert>}

        {errorMessage && <Alert tone="error">{errorMessage}</Alert>}

        <Button type="submit" disabled={loading || (mode === 'signup' && !hasAcceptedTerms)} size="lg" fullWidth>
          {loading
            ? 'Chargement...'
            : mode === 'login'
              ? 'Se connecter'
              : 'Créer le compte'}
        </Button>

        {mode === 'signup' && (
          <p className="text-center text-xs font-semibold text-hazel">
            ✓ 14 jours gratuits · ✓ Sans carte bancaire · ✓ Sans publicité
          </p>
        )}
      </form>

      <button
        type="button"
        onClick={() => {
          setMode(mode === 'login' ? 'signup' : 'login')
          setMessage('')
          setErrorMessage('')
          setUsername('')
          setAvatarFile(null)
          setAvatarPreview('')
          setShowPassword(false)
          setHasAcceptedTerms(false)
        }}
        className="pop-btn pop-btn-secondary mt-4 w-full"
      >
        {mode === 'login'
          ? 'Créer mon carnet'
          : 'J’ai déjà un compte'}
      </button>
    </section>
  )
}