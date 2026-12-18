import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import './App.css'
import image from './posterimage.jpg'
import { apiUrl } from './api'

function getApiErrorMessage(detail) {
  if (typeof detail === 'string') return detail
  if (!Array.isArray(detail)) return ''

  return detail.map((error) => {
    const location = Array.isArray(error.loc) ? error.loc.join('.') : ''
    return [location, error.msg].filter(Boolean).join(': ')
  }).join('\n')
}

async function readApiResponse(response, failureMessage) {
  const body = await response.text()
  let data = {}

  try {
    data = body ? JSON.parse(body) : {}
  } catch {
    throw new Error(body || `${failureMessage} (HTTP ${response.status}).`)
  }

  if (!response.ok) {
    throw new Error(getApiErrorMessage(data && data.detail) || `${failureMessage} (HTTP ${response.status}).`)
  }

  return data
}

function Createacc() {
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [message, setMessage] = useState('')
  const [isMessageError, setIsMessageError] = useState(false)
  const [routes, setRoutes] = useState([])
  const [isLoadingRoutes, setIsLoadingRoutes] = useState(true)
  const [routesError, setRoutesError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    const controller = new AbortController()

    async function loadRoutes() {
      try {
        const response = await fetch(apiUrl('/api/Busroot'), { signal: controller.signal })
        const data = await readApiResponse(response, 'Unable to load bus routes')

        if (!Array.isArray(data) || data.some((route) => !Array.isArray(route) || route.length < 2)) {
          throw new Error('The bus routes API returned data in an unexpected format.')
        }

        // Filter ONLY Active bus routes; strictly exclude Maintenance / Inactive routes
        const activeRoutes = data
          .filter((route) => String(route[6] || '').trim().toLowerCase() === 'active')
          .map(([id, name]) => ({ id, name }))

        setRoutes(activeRoutes)
      } catch (loadError) {
        if (loadError.name !== 'AbortError') {
          setRoutesError(loadError.message || 'Unable to load bus routes.')
        }
      } finally {
        if (!controller.signal.aborted) setIsLoadingRoutes(false)
      }
    }

    loadRoutes()
    return () => controller.abort()
  }, [])

  async function handleSubmit(event) {
    event.preventDefault()
    setMessage('')

    if (password !== confirmPassword) {
      setIsMessageError(true)
      setMessage('Passwords do not match. Please check them and try again.')
      return
    }

    const form = event.currentTarget
    setIsSubmitting(true)

    const formData = new FormData(form)
    const account = {
      name: String(formData.get('name')).trim(),
      email: String(formData.get('email')).trim(),
      password,
      Allocated_Bus: String(formData.get('Allocated_Bus')),
    }

    try {
      const response = await fetch(apiUrl('/api/create'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(account),
      })
      const data = await readApiResponse(response, 'Unable to create account')
      setIsMessageError(false)
      setMessage(data && typeof data.message === 'string' ? data.message : 'Account created successfully. You can now sign in.')
      setPassword('')
      setConfirmPassword('')
      form.reset()
    } catch (submitError) {
      setIsMessageError(true)
      setMessage(submitError.message || 'Unable to create account.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="login-page">
      <section className="login-card" aria-label="Create a campus crowd forecasting account">
        <div className="login-visual">
          <img src={image} alt="A view of the campus" />
          <div className="visual-caption" />
        </div>

        <div className="login-panel">
          <div className="login-heading">
            <p className="eyebrow">Create your account</p>
            <h1>Join our new community</h1>
            <p className="login-description">
              Sign up to access campus crowd forecasts and plan ahead.
            </p>
          </div>

          <form className="login-form" onSubmit={handleSubmit}>
            <div className="form-field">
              <label htmlFor="create-name">Full name</label>
              <input
                autoComplete="name"
                id="create-name"
                name="name"
                placeholder="Your full name"
                required
                type="text"
              />
            </div>

            <div className="form-field">
              <label htmlFor="create-email">Email address</label>
              <input
                autoComplete="email"
                id="create-email"
                name="email"
                placeholder="name123@example.com"
                required
                type="email"
              />
            </div>

            <div className="form-field">
              <label htmlFor="create-password">Password</label>
              <input
                autoComplete="new-password"
                id="create-password"
                minLength={8}
                name="password"
                onChange={(event) => setPassword(event.target.value)}
                placeholder="At least 8 characters"
                required
                type="password"
                value={password}
              />
            </div>

            <div className="form-field">
              <label htmlFor="confirm-password">Confirm password</label>
              <input
                autoComplete="new-password"
                id="confirm-password"
                minLength={8}
                name="confirmPassword"
                onChange={(event) => setConfirmPassword(event.target.value)}
                placeholder="Enter your password again"
                required
                type="password"
                value={confirmPassword}
              />
            </div>

            <div className="form-field">
              <label htmlFor="allocated-bus">Select a bus route</label>
              <select
                autoComplete="off"
                disabled={isLoadingRoutes || Boolean(routesError) || !routes.length}
                id="allocated-bus"
                name="Allocated_Bus"
                required
              >
                <option value="">
                  {isLoadingRoutes ? 'Loading bus routes...' : routesError ? 'Bus routes unavailable' : 'Select a bus route'}
                </option>
                {routes.map((route) => (
                  <option key={route.id} value={route.name}>{route.name}</option>
                ))}
              </select>
              {routesError && <p className="login-description" role="alert">{routesError}</p>}
              {!isLoadingRoutes && !routesError && !routes.length && (
                <p className="login-description" role="status">No bus routes are available yet.</p>
              )}
            </div>

            <button className="primary-button" type="submit" disabled={isSubmitting || isLoadingRoutes || Boolean(routesError) || !routes.length}>
              {isSubmitting ? 'Creating account...' : 'Create account'}
            </button>
            {message && (
              <p className="login-description" role={isMessageError ? 'alert' : 'status'}>
                {message}
              </p>
            )}
          </form>

          <p className="signup-prompt">
            Already have an account?{' '}
            <button className="text-button" onClick={() => navigate('/')} type="button">
              Sign in
            </button>
          </p>
        </div>
      </section>
    </main>
  )
}

export default Createacc
