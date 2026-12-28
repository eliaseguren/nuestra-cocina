import { useState } from 'react'
import {
  AlertCircle,
  ChefHat,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
} from 'lucide-react'
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient'

function translateAuthError(message = '') {
  const lower = message.toLowerCase()
  if (lower.includes('invalid login credentials')) {
    return 'Email o contraseña incorrectos. Revisá tus datos e intentá de nuevo.'
  }
  if (lower.includes('email not confirmed')) {
    return 'Tu cuenta todavía no confirmó el correo electrónico.'
  }
  if (lower.includes('too many requests')) {
    return 'Demasiados intentos seguidos. Esperá un momento y volvé a intentar.'
  }
  if (lower.includes('failed to fetch') || lower.includes('network')) {
    return 'No pudimos conectar con Supabase. Verificá tu conexión o las variables en .env.local.'
  }
  return message || 'No se pudo iniciar sesión. Intentá nuevamente.'
}

export default function LoginScreen() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')

    if (!isSupabaseConfigured) {
      setError(
        'Configurá VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY en .env.local y reiniciá el servidor.',
      )
      return
    }

    const trimmedEmail = email.trim()
    if (!trimmedEmail || !password) {
      setError('Completá tu email y contraseña para entrar.')
      return
    }

    setLoading(true)
    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      })
      if (signInError) {
        setError(translateAuthError(signInError.message))
      }
    } catch (err) {
      setError(translateAuthError(err?.message))
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="kitchen-surface flex min-h-dvh flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-md animate-fade-up">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-600 text-stone-50 shadow-md shadow-amber-900/15">
            <ChefHat size={28} strokeWidth={1.8} />
          </div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-stone-900 sm:text-4xl">
            Nuestra Cocina
          </h1>
          <p className="mt-2 text-sm text-stone-500">
            Recetario privado y compartido de Elías e Ivana
          </p>
        </div>

        <section
          aria-label="Inicio de sesión"
          className="rounded-3xl bg-white p-6 shadow-sm shadow-stone-900/5 ring-1 ring-stone-200/80 sm:p-8"
        >
          {!isSupabaseConfigured && (
            <div className="mb-5 flex items-start gap-3 rounded-2xl bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-900 ring-1 ring-amber-200/80">
              <AlertCircle
                size={16}
                className="mt-0.5 shrink-0 text-amber-700"
              />
              <div>
                <p className="font-semibold">Falta configurar Supabase</p>
                <p className="mt-0.5 text-amber-800">
                  Completá{' '}
                  <code className="rounded bg-amber-100 px-1 py-0.5 font-mono text-[11px]">
                    VITE_SUPABASE_URL
                  </code>{' '}
                  y{' '}
                  <code className="rounded bg-amber-100 px-1 py-0.5 font-mono text-[11px]">
                    VITE_SUPABASE_ANON_KEY
                  </code>{' '}
                  en{' '}
                  <code className="rounded bg-amber-100 px-1 py-0.5 font-mono text-[11px]">
                    .env.local
                  </code>{' '}
                  para iniciar sesión.
                </p>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div>
              <label
                htmlFor="login-email"
                className="mb-1.5 block text-xs font-semibold tracking-wide text-stone-600 uppercase"
              >
                Email
              </label>
              <div className="relative">
                <Mail
                  size={17}
                  className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-stone-400"
                />
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="elias@ejemplo.com"
                  className="w-full rounded-xl border border-stone-200 bg-stone-50/70 py-3 pr-4 pl-10 text-sm text-stone-900 placeholder:text-stone-400 transition focus:border-amber-500 focus:bg-white focus:ring-2 focus:ring-amber-500/20 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="mb-1.5 block text-xs font-semibold tracking-wide text-stone-600 uppercase"
              >
                Contraseña
              </label>
              <div className="relative">
                <Lock
                  size={17}
                  className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-stone-400"
                />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-stone-200 bg-stone-50/70 py-3 pr-11 pl-10 text-sm text-stone-900 placeholder:text-stone-400 transition focus:border-amber-500 focus:bg-white focus:ring-2 focus:ring-amber-500/20 focus:outline-none"
                />
                <button
                  type="button"
                  id="toggle-password-visibility"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={
                    showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'
                  }
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1.5 text-stone-400 transition hover:bg-stone-100 hover:text-stone-700"
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl bg-rose-50 px-3.5 py-3 text-xs font-medium text-rose-800 ring-1 ring-rose-200/80"
              >
                <AlertCircle size={15} className="mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              id="login-submit-button"
              type="submit"
              disabled={loading}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-amber-600 px-4 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-amber-700 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 size={17} className="animate-spin" />
                  <span>Ingresando...</span>
                </>
              ) : (
                <span>Entrar a la cocina</span>
              )}
            </button>
          </form>
        </section>

        <p className="mt-6 text-center text-xs text-stone-400">
          Acceso exclusivo para miembros del hogar · Sesión persistente
        </p>
      </div>
    </main>
  )
}
