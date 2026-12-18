import { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  BusFront,
  CalendarDays,
  Clock3,
  Sparkles,
  User,
  Users,
  CheckCircle2,
  ArrowRight,
  AlertCircle,
} from 'lucide-react'
import Sidebar from './components/Sidebar'
import { apiUrl } from './api'
import './Crowdprediction.css'

// Time parsing & normalization utilities
function normalizeTo24Hour(timeStr) {
  if (!timeStr) return ''
  const str = String(timeStr).trim().toUpperCase()
  const match = str.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i)
  if (!match) return str
  let hours = parseInt(match[1], 10)
  const minutes = match[2]
  const meridian = match[3]
  if (meridian) {
    if (meridian === 'PM' && hours < 12) hours += 12
    if (meridian === 'AM' && hours === 12) hours = 0
  }
  return `${String(hours).padStart(2, '0')}:${minutes}`
}

function normalizeTo12Hour(timeStr) {
  if (!timeStr) return ''
  const str = String(timeStr).trim()
  const match = str.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i)
  if (!match) return str
  let hours = parseInt(match[1], 10)
  const minutes = match[2]
  const meridian = match[3]
  if (meridian) {
    return `${hours}:${minutes} ${meridian.toUpperCase()}`
  }
  const period = hours >= 12 ? 'PM' : 'AM'
  const h12 = hours % 12 || 12
  return `${h12}:${minutes} ${period}`
}

const fallbackRoutes = [
  { id: '1', name: 'Route A1 Kumbakonam', origin: 'Kovilacheri', destination: 'Kumbakonam', capacity: 50, display: 'Route A1 Kumbakonam (Kovilacheri → Kumbakonam)' },
  { id: '2', name: 'Route A2 Swamimalai', origin: 'Kovilacheri', destination: 'Swamimalai', capacity: 40, display: 'Route A2 Swamimalai (Kovilacheri → Swamimalai)' },
  { id: '3', name: 'Route B1 Yaravancheri', origin: 'Kovilacheri', destination: 'Yaravancheri', capacity: 35, display: 'Route B1 Yaravancheri (Kovilacheri → Yaravancheri)' },
  { id: '4', name: 'Route B2 Thanjavur', origin: 'Kovilacheri', destination: 'Thanjavur', capacity: 55, display: 'Route B2 Thanjavur (Kovilacheri → Thanjavur)' },
  { id: '5', name: 'Route B3 Annakarai', origin: 'Kovilacheri', destination: 'Annakarai', capacity: 45, display: 'Route B3 Annakarai (Kovilacheri → Annakarai)' },
]

function Crowdprediction() {
  const [isNavOpen, setIsNavOpen] = useState(false)
  const [currentDate, setCurrentDate] = useState(() => new Date())
  const [routes, setRoutes] = useState(fallbackRoutes)
  const [allSchedules, setAllSchedules] = useState([])
  const [selectedRoute, setSelectedRoute] = useState(fallbackRoutes[0].name)
  const [travelDate, setTravelDate] = useState(() => {
    const today = new Date()
    return [
      today.getFullYear(),
      String(today.getMonth() + 1).padStart(2, '0'),
      String(today.getDate()).padStart(2, '0'),
    ].join('-')
  })
  const [departureTime, setDepartureTime] = useState('07:00')
  const [isPredicting, setIsPredicting] = useState(false)
  const [prediction, setPrediction] = useState(null)
  const [predictError, setPredictError] = useState('')
  const navigate = useNavigate()

  const userEmail = sessionStorage.getItem('campusUserEmail')
  const userName = sessionStorage.getItem('campusUserName') || ''
  const displayName = userName || 'Student'
  const dateTime = [
    currentDate.getFullYear(),
    String(currentDate.getMonth() + 1).padStart(2, '0'),
    String(currentDate.getDate()).padStart(2, '0'),
  ].join('-')
  const dateLabel = currentDate.toLocaleDateString(undefined, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

  useEffect(() => {
    const now = new Date()
    const nextDay = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
    const timeout = window.setTimeout(
      () => setCurrentDate(new Date()),
      nextDay.getTime() - now.getTime(),
    )

    return () => window.clearTimeout(timeout)
  }, [currentDate])

  // Load real active bus routes and schedules from database
  useEffect(() => {
    let isMounted = true

    async function loadRoutesAndSchedules() {
      try {
        const [rRes, sRes] = await Promise.all([
          fetch(apiUrl('/api/Busroot')),
          fetch(apiUrl('/api/busschedule')),
        ])

        if (rRes.ok) {
          const data = await rRes.json()
          if (Array.isArray(data) && data.length > 0) {
            const active = data
              .filter((r) => {
                const status = (r[6] || '').trim().toLowerCase()
                return status === 'active' || status === ''
              })
              .map((r) => ({
                id: String(r[0]),
                name: r[1],
                origin: r[2],
                destination: r[3],
                stoppingPoint: r[4],
                capacity: Number(r[5]) || 50,
                status: r[6] || 'Active',
                display: `${r[1]} (${r[2]} → ${r[3]})`,
              }))

            if (isMounted && active.length > 0) {
              setRoutes(active)
              setSelectedRoute(active[0].name)
            }
          }
        }

        if (sRes.ok) {
          const sData = await sRes.json()
          if (isMounted && Array.isArray(sData)) {
            setAllSchedules(sData)
          }
        }
      } catch {
        // Fallback remains active
      }
    }

    loadRoutesAndSchedules()
    return () => {
      isMounted = false
    }
  }, [])

  // Dynamic list of allocated schedule departure times for currently selected route
  const allocatedTimes = useMemo(() => {
    const target = String(selectedRoute || '').trim().toLowerCase()
    const matching = allSchedules.filter((s) => {
      const rName = String(s[1] || s.route || '').trim().toLowerCase()
      return rName === target || target.includes(rName) || rName.includes(target)
    })

    if (matching.length > 0) {
      const uniqueTimes = []
      matching.forEach((m) => {
        const time = String(m[2] || m.departure || '').trim()
        if (time && !uniqueTimes.includes(time)) {
          uniqueTimes.push(time)
        }
      })
      if (uniqueTimes.length > 0) {
        return uniqueTimes
      }
    }

    // Standard fallback allocated schedule times if no schedules in DB for this route
    return ['7:00 AM', '8:00 AM', '9:00 AM', '1:45 PM', '2:30 PM']
  }, [allSchedules, selectedRoute])

  const handleRouteChange = (newRoute) => {
    setSelectedRoute(newRoute)
    setPrediction(null)

    // Default to the first allocated departure time of the newly selected route
    const target = String(newRoute || '').trim().toLowerCase()
    const matching = allSchedules.filter((s) => {
      const rName = String(s[1] || s.route || '').trim().toLowerCase()
      return rName === target || target.includes(rName) || rName.includes(target)
    })
    const newTimes = matching.map((m) => String(m[2] || m.departure || '').trim()).filter(Boolean)
    if (newTimes.length > 0) {
      setDepartureTime(normalizeTo24Hour(newTimes[0]))
    } else {
      setDepartureTime('07:00')
    }
  }

  async function handlePrediction(event) {
    event.preventDefault()
    setPrediction(null)
    setPredictError('')

    if (!departureTime) {
      setPredictError('Please select an allocated bus departure time from the list above.')
      return
    }

    setIsPredicting(true)

    try {
      const res = await fetch(apiUrl('/api/predict-crowd'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          route_name: selectedRoute,
          travel_date: travelDate,
          departure_time: departureTime,
          user_email: userEmail || 'student@campus.edu',
          user_name: userName || 'Student',
        }),
      })

      if (!res.ok) {
        throw new Error('Prediction service temporarily unavailable.')
      }

      const data = await res.json()
      setPrediction({
        id: data.id,
        routeName: data.route_name,
        travelDate: data.travel_date,
        departureTime: data.departure_time,
        crowdLevel: data.crowd_level,
        occupancyRate: data.occupancy_rate,
        predictedPassengers: data.predicted_passengers,
        capacity: data.capacity,
        availableSeats: data.available_seats,
        confidence: data.confidence || 93,
      })
    } catch (err) {
      setPredictError(err.message || 'Failed to estimate crowd level.')
    } finally {
      setIsPredicting(false)
    }
  }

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
          aria-label={userEmail ? `Signed in as ${displayName}` : 'Sign in'}
          onClick={() => navigate(userEmail ? '/MyProfile' : '/')}>
          <span>{userEmail ? displayName : 'Sign in'}</span>
          <User size={18} aria-hidden="true" />
        </button>
      </header>
      <Sidebar role="student" isOpen={isNavOpen} onClose={() => setIsNavOpen(false)} />

      <main className="crowd-prediction-page">
        <div className="crowd-prediction-heading">
          <p className="crowd-prediction-eyebrow">
            <Sparkles size={15} aria-hidden="true" /> CAMPUS TRANSIT AI
          </p>
          <h1>Predict Bus Crowd Level</h1>
          <p>Select your route and departure time to run real-time AI crowd forecasting and save to your history.</p>
        </div>

        <section id="crowd-prediction-container" aria-label="Crowd prediction form">
          <form className="crowd-prediction-form" onSubmit={handlePrediction}>
            <div className="crowd-prediction-fields">
              <div className="crowd-prediction-field">
                <label htmlFor="crowd-route">
                  <BusFront size={18} aria-hidden="true" />
                  Select Bus Route (Active Only)
                </label>
                <select
                  id="crowd-route"
                  value={selectedRoute}
                  onChange={(event) => handleRouteChange(event.target.value)}
                >
                  {routes.map(({ id, name, display, capacity }) => (
                    <option key={id} value={name}>
                      {display || name} (Cap: {capacity})
                    </option>
                  ))}
                </select>
              </div>

              <div className="crowd-prediction-field">
                <label htmlFor="crowd-date">
                  <CalendarDays size={18} aria-hidden="true" />
                  Travel Date
                </label>
                <input
                  id="crowd-date"
                  type="date"
                  value={travelDate}
                  onChange={(event) => {
                    setTravelDate(event.target.value)
                    setPrediction(null)
                  }}
                  required
                />
              </div>
            </div>

            {/* Quick-Select Allocated Schedule Chips */}
            <div className="allocated-schedule-selector">
              <div className="allocated-schedule-title">
                <Clock3 size={15} className="text-blue" />
                <span>Select Allocated Departure Time for <b>{selectedRoute}</b>:</span>
                {departureTime && (
                  <span className="selected-time-badge">
                    Selected: <b>{normalizeTo12Hour(departureTime)}</b>
                  </span>
                )}
              </div>
              <div className="allocated-schedule-pills">
                {allocatedTimes.map((t) => {
                  const isSelected = normalizeTo24Hour(departureTime) === normalizeTo24Hour(t)
                  return (
                    <button
                      key={t}
                      type="button"
                      className={`allocated-time-chip ${isSelected ? 'is-selected' : ''}`}
                      onClick={() => {
                        setDepartureTime(normalizeTo24Hour(t))
                        setPrediction(null)
                      }}
                      title={`Select ${t} scheduled departure`}
                    >
                      <span>🚌 {t}</span>
                      {isSelected && <span className="chip-check">✓</span>}
                    </button>
                  )
                })}
              </div>
              <span className="allocated-schedule-hint">
                * Buses operate strictly on these scheduled departure times. Click any time badge above to select it.
              </span>
            </div>

            <div className="crowd-prediction-actions">
              <button className="crowd-predict-button" type="submit" disabled={isPredicting}>
                <Sparkles size={17} aria-hidden="true" />
                {isPredicting ? 'Forecasting Crowd…' : 'Predict Crowd Level'}
              </button>
            </div>

            {isPredicting && (
              <p className="crowd-prediction-status" role="status">
                Running ML occupancy model &amp; saving to your history…
              </p>
            )}

            {predictError && (
              <div style={{ color: '#dc2626', marginTop: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <AlertCircle size={18} />
                <span>{predictError}</span>
              </div>
            )}

            {prediction && (
              <div className="crowd-prediction-result" aria-live="polite">
                <div style={{ flex: 1 }}>
                  <p className="crowd-result-label">AI Crowd Prediction Forecast</p>
                  <p className="crowd-result-details">
                    {prediction.routeName} &bull; {prediction.travelDate} at {normalizeTo12Hour(prediction.departureTime)}
                  </p>

                  <div className="crowd-result-metrics">
                    <span className="crowd-result-metric-item">
                      <Users size={15} color="#2563eb" />
                      <b>{prediction.predictedPassengers} / {prediction.capacity}</b> Passengers ({prediction.occupancyRate}% Occupancy)
                    </span>
                    <span className="crowd-result-metric-item">
                      <CheckCircle2 size={15} color="#16a34a" />
                      <b>{prediction.availableSeats}</b> Seats Available
                    </span>
                    <span className="crowd-result-metric-item">
                      <Sparkles size={15} color="#9333ea" />
                      <b>{prediction.confidence}%</b> AI Confidence
                    </span>
                  </div>

                  <p className="crowd-result-save-note">
                    <CheckCircle2 size={16} /> Successfully saved to your personal prediction history!
                  </p>

                  <button
                    type="button"
                    className="crowd-history-cta"
                    onClick={() => navigate('/Predictionhistory')}
                  >
                    View in Prediction History
                    <ArrowRight size={16} />
                  </button>
                </div>

                <span
                  className={`crowd-result-badge crowd-result-${prediction.crowdLevel.toLowerCase().replace(' ', '-')}`}
                >
                  {prediction.crowdLevel} CROWD
                </span>
              </div>
            )}
          </form>
        </section>
      </main>
    </>
  )
}

export default Crowdprediction
