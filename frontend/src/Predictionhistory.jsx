import { useEffect, useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { CalendarDays, Clock3, User, Sparkles, ArrowRight } from 'lucide-react'
import Sidebar from './components/Sidebar'
import { apiUrl } from './api'
import './Std_dabr.css'
import './Busroutes.css'
import './Crowdprediction.css'

function Predictionhistory() {
  const [isNavOpen, setIsNavOpen] = useState(false)
  const [activeFilter, setActiveFilter] = useState('All')
  const [search, setSearch] = useState('')
  const [history, setHistory] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [currentDate, setCurrentDate] = useState(() => new Date())
  const navigate = useNavigate()

  const userEmail = sessionStorage.getItem('campusUserEmail')
  const studentName = sessionStorage.getItem('campusUserName') || 'Student'
  const dateLabel = currentDate.toLocaleDateString(undefined, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
  const dateTime = [
    currentDate.getFullYear(),
    String(currentDate.getMonth() + 1).padStart(2, '0'),
    String(currentDate.getDate()).padStart(2, '0'),
  ].join('-')

  useEffect(() => {
    const now = new Date()
    const nextDay = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
    const timeout = window.setTimeout(
      () => setCurrentDate(new Date()),
      nextDay.getTime() - now.getTime(),
    )
    return () => window.clearTimeout(timeout)
  }, [currentDate])

  // Load user predictions from backend database
  useEffect(() => {
    let isMounted = true

    async function fetchPredictions() {
      try {
        setIsLoading(true)
        setError('')
        const url = userEmail
          ? apiUrl(`/api/predictions?email=${encodeURIComponent(userEmail)}`)
          : apiUrl('/api/predictions')
        const res = await fetch(url)
        if (res.ok) {
          const data = await res.json()
          if (isMounted) {
            setHistory(Array.isArray(data) ? data : [])
          }
        } else {
          throw new Error('Unable to fetch prediction records.')
        }
      } catch (err) {
        if (isMounted) {
          setError(err.message || 'Failed to connect to transit prediction service.')
        }
      } finally {
        if (isMounted) {
          setIsLoading(false)
        }
      }
    }

    fetchPredictions()
    return () => {
      isMounted = false
    }
  }, [userEmail])

  const filteredHistory = useMemo(() => {
    return history.filter((item) => {
      const routeStr = (item.route || '').toLowerCase()
      const dateStr = (item.date || '').toLowerCase()
      const statusStr = (item.status || '').toLowerCase()
      const searchStr = search.toLowerCase()

      const matchSearch = routeStr.includes(searchStr) || dateStr.includes(searchStr) || statusStr.includes(searchStr)
      const matchFilter = activeFilter === 'All' || statusStr === activeFilter.toLowerCase()
      return matchSearch && matchFilter
    })
  }, [history, search, activeFilter])

  return (
    <>
      <header id="header">
        <div className="header-intro">
          <button
            className="menu-toggle"
            type="button"
            aria-label={isNavOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={isNavOpen}
            aria-controls="dashboard-navigation"
            onClick={() => setIsNavOpen(!isNavOpen)}
          >
            <span />
            <span />
            <span />
          </button>
          <p style={{ fontSize: '20px' }} className="header-brand">Campus Transit System</p>
          <time className="current-date" dateTime={dateTime}>{dateLabel}</time>
        </div>
        <button
          className="account-button"
          type="button"
          aria-label={userEmail ? `Signed in as ${studentName}` : 'Sign in'}
          onClick={() => navigate(userEmail ? '/MyProfile' : '/')}>
          <span>{userEmail ? studentName : 'Sign in'}</span>
          <User size={18} aria-hidden="true" />
        </button>
      </header>
      <Sidebar role="student" isOpen={isNavOpen} onClose={() => setIsNavOpen(false)} />

      <main className="Body prediction-history-page">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px', marginBottom: '8px' }}>
          <div>
            <h1>My Prediction History</h1>
            <p style={{ color: '#64748b', margin: 0 }}>Review all previous crowd-level predictions generated for your travel plans.</p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/Crowdprediction')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '10px 18px',
              background: '#2563eb',
              color: '#ffffff',
              borderRadius: '10px',
              fontWeight: 600,
              fontSize: '13.5px',
              border: 'none',
              cursor: 'pointer',
              boxShadow: '0 2px 8px rgba(37, 99, 235, 0.25)',
            }}
          >
            <Sparkles size={16} />
            New Crowd Prediction
            <ArrowRight size={15} />
          </button>
        </div>

        <div className="bus-routes-container" style={{ marginTop: '20px' }}>
          <input
            type="search"
            placeholder="Search by route, date or crowd level..."
            className="search-bar"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <span className="route-filter-label">Crowd Status:</span>
          {['All', 'LOW', 'MODERATE', 'HIGH'].map((filter) => (
            <button
              key={filter}
              className={`route-filter-button${activeFilter === filter ? ' is-active' : ''}`}
              type="button"
              aria-pressed={activeFilter === filter}
              onClick={() => setActiveFilter(filter)}
            >
              {filter}
            </button>
          ))}
          <span className="route-result-count">
            {filteredHistory.length} record{filteredHistory.length === 1 ? '' : 's'}
          </span>
        </div>

        {error && (
          <div style={{ padding: '14px 18px', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '10px', color: '#b91c1c', margin: '20px 0' }}>
            {error}
          </div>
        )}

        {isLoading ? (
          <div style={{ textAlign: 'center', padding: '40px', color: '#64748b' }}>
            Loading your prediction records…
          </div>
        ) : (
          <div className="bus-routes-list" aria-label="Prediction inquiries list" style={{ marginTop: '16px' }}>
            {filteredHistory.map((item) => (
              <article key={item.id} className="schedule-item">
                <div className="schedule-clock-icon">
                  <Clock3 size={19} aria-hidden="true" />
                </div>
                <div className="schedule-item-copy">
                  <h3>{item.route}</h3>
                  <p>
                    <CalendarDays size={14} aria-hidden="true" />
                    <span>{item.date}</span>
                    <span className="schedule-dot">·</span>
                    <span>Departure: {item.time}</span>
                  </p>
                  {item.predicted_passengers !== undefined && item.predicted_passengers !== null && (
                    <p style={{ marginTop: '4px', fontSize: '12.5px', color: '#475569' }}>
                      <b>{item.predicted_passengers} / {item.capacity}</b> Passengers ({item.occupancy_rate}% Occupancy)
                    </p>
                  )}
                </div>
                <div style={{ display: 'flex', alignItems: 'center' }}>
                  <span
                    className={`prediction-status crowd-result-${(item.status || 'low').toLowerCase()}`}
                    style={{ padding: '6px 14px', borderRadius: '999px', fontWeight: 700, fontSize: '12px' }}
                  >
                    {item.status} CROWD
                  </span>
                </div>
              </article>
            ))}

            {!filteredHistory.length && (
              <div style={{ textAlign: 'center', padding: '48px 20px', background: '#ffffff', borderRadius: '16px', border: '1px solid #e2e8f0', marginTop: '20px' }}>
                <Sparkles size={36} color="#3b82f6" style={{ margin: '0 auto 12px' }} />
                <h3 style={{ fontSize: '18px', fontWeight: 700, color: '#0f172a', margin: '0 0 6px' }}>No Predictions Found</h3>
                <p style={{ fontSize: '14px', color: '#64748b', margin: '0 0 20px', maxWidth: '420px', marginInline: 'auto' }}>
                  {history.length === 0
                    ? "You haven't predicted any bus trip crowd levels yet. Use our AI model to predict occupancy and travel comfortably!"
                    : "No prediction records match your current search or status filter."}
                </p>
                {history.length === 0 && (
                  <button
                    type="button"
                    onClick={() => navigate('/Crowdprediction')}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '10px 22px',
                      background: '#2563eb',
                      color: '#ffffff',
                      borderRadius: '10px',
                      fontWeight: 600,
                      fontSize: '14px',
                      border: 'none',
                      cursor: 'pointer',
                    }}
                  >
                    <Sparkles size={16} />
                    Predict Crowd Level Now
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </main>
    </>
  )
}

export default Predictionhistory
