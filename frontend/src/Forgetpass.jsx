import { useState } from 'react'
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

function ForgetPass() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [message, setMessage] = useState('')
  const [isMessageError, setIsMessageError] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setMessage('')

    const trimmedEmail = email.trim()
    if (!trimmedEmail) {
      setIsMessageError(true)
      setMessage('Please enter your email address.')
      return
    }

    if (!newPassword) {
      setIsMessageError(true)
      setMessage('Please enter your new password.')
      return
    }

    if (newPassword.length < 6) {
      setIsMessageError(true)
      setMessage('New password must be at least 6 characters long.')
      return
    }

    if (!confirmPassword) {
      setIsMessageError(true)
      setMessage('Please confirm your new password.')
      return
    }

    if (newPassword !== confirmPassword) {
      setIsMessageError(true)
      setMessage('New password and Confirm password do not match.')
      return
    }

    setIsSubmitting(true)

    const payload = {
      email: trimmedEmail,
      newPassword,
      new_password: newPassword,
      confirmPassword,
      confirm_password: confirmPassword,
    }

    try {
      let response
      try {
        response = await fetch(apiUrl('/api/forgetpass'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        })

        // If POST returns 405 Method Not Allowed, fallback to PUT
        if (response.status === 405) {
          response = await fetch(apiUrl('/api/forgetpass'), {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          })
        }
      } catch {
        // Fallback directly to FastAPI url http://127.0.0.1:8000/forgetpass when running locally
        if (import.meta.env.VITE_API_BASE_URL) {
          throw new Error('Unable to connect to the password reset service. Please try again.')
        }
        response = await fetch('http://127.0.0.1:8000/forgetpass', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        })
      }

      const body = await response.text()
      let data = {}
      try {
        data = body ? JSON.parse(body) : {}
      } catch {
        data = { detail: body }
      }

      if (!response.ok) {
        const detail = data.detail || data.message
        const errorMessage = getApiErrorMessage(detail)
        throw new Error(errorMessage || `Password update failed (HTTP ${response.status}).`)
      }

      setIsMessageError(false)
      setMessage(
        (data && typeof data.message === 'string' && data.message) ||
        (data && typeof data.detail === 'string' && data.detail) ||
        'Password updated successfully! Redirecting to sign in...'
      )
      setNewPassword('')
      setConfirmPassword('')

      setTimeout(() => {
        navigate('/')
      }, 1500)
    } catch (error) {
      setIsMessageError(true)
      setMessage(error.message || 'Unable to update password. Please check your credentials and try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="login-page">
      <section className="login-card" aria-label="Password recovery form">
        <div className="login-visual">
          <img src={image} alt="A view of the campus" />
          <div className="visual-caption">
          </div>
        </div>

        <div className="login-panel">
          <div className="login-heading">
            <p className="eyebrow">Account recovery</p>
            <h1>Reset your password</h1>
            <p className="login-description">
              Enter your registered email and set a new password.
            </p>
          </div>

          <form className="login-form" onSubmit={handleSubmit}>
            <div className="form-field">
              <label htmlFor="reset-email">Email Address</label>
              <input
                autoComplete="email"
                id="reset-email"
                name="email"
                onChange={(event) => setEmail(event.target.value)}
                placeholder="name123@gmail.com"
                required
                type="email"
                value={email}
                disabled={isSubmitting}
              />
            </div>

            <div className="form-field">
              <label htmlFor="new-password">New Password</label>
              <input
                autoComplete="new-password"
                id="new-password"
                name="newPassword"
                onChange={(event) => setNewPassword(event.target.value)}
                placeholder="Enter new password (min. 6 characters)"
                required
                type="password"
                value={newPassword}
                disabled={isSubmitting}
              />
            </div>

            <div className="form-field">
              <label htmlFor="confirm-password">Confirm Password</label>
              <input
                autoComplete="new-password"
                id="confirm-password"
                name="confirmPassword"
                onChange={(event) => setConfirmPassword(event.target.value)}
                placeholder="Confirm new password"
                required
                type="password"
                value={confirmPassword}
                disabled={isSubmitting}
              />
            </div>

            {message && (
              <p
                className="form-message"
                data-kind={isMessageError ? 'error' : 'success'}
                role="alert"
              >
                {message}
              </p>
            )}

            <button
              className="primary-button"
              type="submit"
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Updating password...' : 'Update password'}
            </button>
          </form>

          <p className="signup-prompt">
            Remember your password?{' '}
            <button
              className="text-button"
              type="button"
              onClick={() => navigate('/')}
            >
              Back to sign in
            </button>
          </p>
        </div>
      </section>
    </main>
  )
}

export default ForgetPass
