import './App.css'
import image from './posterimage.jpg'
import { useNavigate } from 'react-router-dom'
import { apiUrl } from './api'

const DEMO_ACCOUNTS = {
  'admin123@gmail.com': { password: 'admin@123', role: 'admin', redirect: '/Overview', name: 'Fleet Administrator', allocated_bus: 'All Fleet Routes' },
  'afsal123@gmail.com': { password: 'afsal@1234', role: 'student', redirect: '/Std_dabr', name: 'Afsal', allocated_bus: 'Route A2 Swamimalai' },
  'sandy123@gmail.com': { password: 'sandy123', role: 'student', redirect: '/Std_dabr', name: 'Sandy', allocated_bus: 'Route B1 Yaravancheri' },
  'paramesh123@gmail.com': { password: 'paramesh@123', role: 'student', redirect: '/Std_dabr', name: 'Paramesh', allocated_bus: 'Route B2 Thanjavur' },
  'nafil123@gmail.com': { password: 'nafiil@123', role: 'student', redirect: '/Std_dabr', name: 'Nafil', allocated_bus: 'Route A1 Kumbakonam' },
}

function Loginpage() {
  const usenavigate = useNavigate()
  async function handleSubmit(event) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    const email = String(formData.get('email')).trim().toLowerCase()
    const password = String(formData.get('password'))
    let response
    let useFallback = false

    try {
      response = await fetch(apiUrl('/api/login'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, password }),
      })
      if (response.status === 404) {
        useFallback = true
      }
    } catch {
      useFallback = true
    }

    if (useFallback) {
      const demoUser = DEMO_ACCOUNTS[email]
      if (demoUser && demoUser.password === password) {
        sessionStorage.setItem('campusUserEmail', email)
        sessionStorage.setItem('campusUserRole', demoUser.role)
        sessionStorage.setItem('campusUserName', demoUser.name)
        sessionStorage.setItem('campusUserAllocatedBus', demoUser.allocated_bus)
        usenavigate(demoUser.redirect)
        return
      } else if (demoUser) {
        alert('Invalid password. Demo credentials for this account: ' + demoUser.password)
        return
      } else {
        alert('Unable to connect to live backend server. For demo access on static preview, use demo email: admin123@gmail.com (Password: admin@123) or afsal123@gmail.com (Password: afsal@1234)')
        return
      }
    }

    const body = await response.text()
    let data = {}
    try {
      data = body ? JSON.parse(body) : {}
    } catch {
      data = { detail: body }
    }

    if (!response.ok) {
      const detail = data.detail
      const message = typeof detail === 'string'
        ? detail
        : Array.isArray(detail)
          ? detail.map((error) => {
            const location = Array.isArray(error.loc) ? error.loc.join('.') : ''
            return [location, error.msg].filter(Boolean).join(': ')
          }).join('\n')
          : ''
      alert(message || `Unable to sign in (HTTP ${response.status}).`)
      return
    }

    const redirect = data.redirect
    const allowedRedirects = ['/admin-dashboard', '/user-dashboard', '/Overview', '/Std_dabr']
    if (!allowedRedirects.includes(redirect)) {
      alert('Sign in succeeded, but the server returned an invalid dashboard URL.')
      return
    }

    sessionStorage.setItem('campusUserEmail', email)
    sessionStorage.setItem(
      'campusUserRole',
      redirect === '/admin-dashboard' || redirect === '/Overview' ? 'admin' : 'student',
    )
    if (data.user) {
      if (data.user.name) sessionStorage.setItem('campusUserName', data.user.name)
      if (data.user.allocated_bus) sessionStorage.setItem('campusUserAllocatedBus', data.user.allocated_bus)
    }
    usenavigate(redirect)
  }

  return (
    <main className="login-page">
      <section className="login-card" aria-label="Campus Crowd Forecasting sign in">
        <div className="login-visual">
          <img src={image} alt="A view of the campus" />
          <div className="visual-caption">
          </div>
        </div>

        <div className="login-panel">
          <div className="login-heading">
            <p className="eyebrow">Heyyy Buddy..!!!! DO YOU WANT TO LOGIN</p>
            <h1>Sign in your account</h1>
            <p className="login-description">
              Access campus crowd forecasts and plan ahead.
            </p>
          </div>

          <form className="login-form" onSubmit={handleSubmit}>
            <div className="form-field">
              <label htmlFor="email">Email Address</label>
              <input autoComplete="email" id="email" name="email" placeholder="name123@gmail.com" required type="email" />
            </div>
            <div className="form-field">
              <div className="field-heading">
                <label htmlFor="password">Password</label>
                <button className="text-button" type="button" onClick={() => usenavigate('/forgetpass')}>
                  Forgot password
                </button>
              </div>
              <input autoComplete="current-password" id="password" name="password" placeholder="Enter your password" required type="password" />
            </div>

            <button className="primary-button" type="submit">
              Sign in
            </button>
          </form>

          <p className="signup-prompt">
            Are You New To This Site?{' '}
            <button onClick={() => usenavigate('/Createacc')} className="text-button" type="button">
              Create Account
            </button>
          </p>
        </div>
      </section>
    </main>
  )
}

export default Loginpage