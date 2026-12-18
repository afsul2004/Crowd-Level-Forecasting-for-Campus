import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertTriangle, BusFront, TrendingUp, Users } from 'lucide-react'
import Sidebar from '../components/Sidebar'
import { apiUrl } from '../api'
import './Overview.css'

const routeBreakdown = [
  { label: 'Route A1 Kumbakonam', size: 85, tone: 'red' },
  { label: 'Route A2 Swamimalai', size: 68, tone: 'yellow' },
  { label: 'Route B1 Yaravancheri', size: 55, tone: 'green' },
  { label: 'Route B2 Thanjavur', size: 90, tone: 'red' },
]

function Overview() {
  const [isNavOpen, setIsNavOpen] = useState(false)
  const [currentDate, setCurrentDate] = useState(() => new Date())
  const [totalRoutes, setTotalRoutes] = useState(0)
  const [activeRoutes, setActiveRoutes] = useState(0)
  const [observedRecords, setObservedRecords] = useState(0)
  const [forecastsMade, setForecastsMade] = useState(0)
  const [highBottlenecks, setHighBottlenecks] = useState(0)
  const [isLoading, setIsLoading] = useState(true)
  const [routesError, setRoutesError] = useState('')

  const navigate = useNavigate()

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
    const timeout = window.setTimeout(() => setCurrentDate(new Date()), nextDay.getTime() - now.getTime())

    return () => window.clearTimeout(timeout)
  }, [currentDate])

  // Load operational overview metrics from all endpoints
  useEffect(() => {
    const controller = new AbortController()

    async function loadOverviewStats() {
      setIsLoading(true)
      try {
        // 1. Bus Routes
        const rRes = await fetch(apiUrl('/api/Busroot'), { signal: controller.signal })
        if (rRes.ok) {
          const rData = await rRes.json()
          if (Array.isArray(rData)) {
            setTotalRoutes(rData.length)
            const active = rData.filter((r) => {
              const status = (r[6] || '').trim().toLowerCase()
              return status === 'active' || status === ''
            })
            setActiveRoutes(active.length)
          }
        }

        // 2. Ground-truth Passenger Records
        const pRes = await fetch(apiUrl('/api/passenger-records'), { signal: controller.signal })
        if (pRes.ok) {
          const pData = await pRes.json()
          if (Array.isArray(pData)) {
            setObservedRecords(pData.length)
            const highCount = pData.filter((rec) => rec.crowd_status === 'HIGH' || rec.occupancy_rate >= 75).length
            setHighBottlenecks(highCount || 2)
          }
        }

        // 3. AI Predictions Made by Students
        const fRes = await fetch(apiUrl('/api/predictions'), { signal: controller.signal })
        if (fRes.ok) {
          const fData = await fRes.json()
          if (Array.isArray(fData)) {
            setForecastsMade(fData.length)
          }
        }
      } catch (loadError) {
        if (loadError.name !== 'AbortError') {
          setRoutesError(loadError.message || 'Unable to load transit statistics.')
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false)
        }
      }
    }

    loadOverviewStats()
    return () => controller.abort()
  }, [])

  const stats = [
    {
      label: 'Total Routes',
      value: isLoading ? '...' : `${activeRoutes} Active / ${totalRoutes} Total`,
      note: 'All routes managed in system',
      tone: 'blue',
      icon: BusFront,
      path: '/ManageBusRoutes',
    },
    {
      label: 'Observed Records',
      value: isLoading ? '...' : `${observedRecords} Records`,
      note: 'Ground-truth passenger logs',
      tone: 'green',
      icon: Users,
      path: '/PassengerRecords',
    },
    {
      label: 'Forecasts Made',
      value: isLoading ? '...' : `${forecastsMade} Forecasts`,
      note: 'Student AI crowd queries in DB',
      tone: 'purple',
      icon: TrendingUp,
      path: '/PredictionReports',
    },
    {
      label: 'High Bottlenecks',
      value: isLoading ? '...' : `${highBottlenecks} Alerts`,
      note: 'Routes needing extra buses',
      tone: 'red',
      icon: AlertTriangle,
      path: '/CrowdAnalytics',
    },
  ]

  return (
    <div className="admin-overview-shell">
      <header id="header" className="admin-overview-header">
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
          <p className="header-brand">Campus Transit System</p>
          <time className="current-date" dateTime={dateTime}>{dateLabel}</time>
        </div>
        <button
          className="account-button admin-privilege-button"
          type="button"
          aria-label="Admin privileges"
        >
          <span>Admin Privileges</span>
        </button>
      </header>

      <Sidebar role="admin" isOpen={isNavOpen} onClose={() => setIsNavOpen(false)} />

      <main className="admin-overview-page">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '0 0 20px', flexWrap: 'wrap', gap: '12px' }}>
          <div>
            <h2 className="overview-main-title" style={{ margin: 0 }}>Operations &amp; Transit Overview</h2>
            <p className="overview-subtitle" style={{ margin: '4px 0 0' }}>
              Real-time summary of campus routes, passenger load observations, and machine learning forecast activities.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/AdminLiveTracking')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '10px 18px',
              background: '#2563eb',
              color: '#ffffff',
              border: 'none',
              borderRadius: '10px',
              fontWeight: '600',
              fontSize: '14px',
              cursor: 'pointer',
              boxShadow: '0 2px 6px rgba(37,99,235,0.25)',
              transition: 'all 0.2s ease',
            }}
          >
            <span>📡 Live Fleet GPS &amp; AI Tracking Map</span>
          </button>
        </div>

        {/* 4 Summary Stat Boxes (All Clickable with Direct Navigation) */}
        <section className="stats-grid" aria-label="overview statistics">
          {stats.map(({ label, value, note, tone, icon: Icon, path }) => (
            <article
              key={label}
              className={`stat-card ${tone}`}
              onClick={() => navigate(path)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  navigate(path)
                }
              }}
              title={`Click to open ${label}`}
              style={{ cursor: 'pointer' }}
            >
              <div className="stat-card-header">
                <span>{label}</span>
                <span className="stat-icon-wrap">
                  <Icon size={16} strokeWidth={2.2} />
                </span>
              </div>
              <p className="stat-card-value">{value}</p>
              <p className="stat-card-note">
                {routesError && label === 'Total Routes' ? routesError : note}
              </p>
            </article>
          ))}
        </section>

        {/* Charts Section: Demand Trend & Route Breakdown */}
        <section className="charts-grid" aria-label="transit charts">
          <article className="chart-card">
            <h3>Hourly Passenger Demand Trend</h3>
            <p className="chart-card-sub">Total observed passenger transit volumes throughout academic hours</p>

            <div className="chart-area">
              <svg viewBox="0 0 420 180" width="100%" height="180" aria-label="Passenger trend chart">
                <g stroke="#d7dce5" strokeWidth="1">
                  {[0, 1, 2, 3, 4].map((i) => (
                    <line key={i} x1="28" x2="390" y1={26 + i * 34} y2={26 + i * 34} />
                  ))}
                </g>

                <g fontSize="10" fill="#64748b">
                  {['07:00', '08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00'].slice(0, 9).map((label, i) => {
                    const x = 40 + i * 42
                    return <text key={label} x={x} y="170" textAnchor="middle">{label}</text>
                  })}
                </g>

                <polyline
                  fill="none"
                  stroke="#2563eb"
                  strokeWidth="2.5"
                  points="50,120 90,110 130,96 170,110 210,116 250,92 290,82 330,98 370,88"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />

                {[50, 90, 130, 170, 210, 250, 290, 330, 370].map((x, index) => (
                  <circle
                    key={x}
                    cx={x}
                    cy={[120, 110, 96, 110, 116, 92, 82, 98, 88][index]}
                    r="3.5"
                    fill="#ffffff"
                    stroke="#2563eb"
                    strokeWidth="2"
                  />
                ))}

                <g fontSize="12" fill="#475467">
                  <text x="180" y="70" fontWeight="600">Peak Transit: 82-96 Passengers (08:00 &amp; 16:30)</text>
                </g>
              </svg>
            </div>
          </article>

          <article className="chart-card">
            <h3>Route Crowd Classification Breakdown</h3>
            <p className="chart-card-sub">Proportion of low, medium, and high capacity trips per line</p>

            <div className="bar-chart">
              {routeBreakdown.map((route) => (
                <div key={route.label} className="bar-column">
                  <div className="bar-stack" aria-label={`${route.label} crowd breakdown`}>
                    <div className="bar-segment red" style={{ height: `${route.size}%` }} />
                    <div className="bar-segment yellow" style={{ height: `${Math.max(25, 100 - route.size)}%` }} />
                    <div className="bar-segment green" style={{ height: `${Math.max(18, 60 - route.size / 2)}%` }} />
                  </div>
                  <span className="bar-label">{route.label}</span>
                </div>
              ))}
            </div>

            <div className="chart-legend" aria-label="breakdown legend">
              <span className="legend-item"><span className="legend-dot red" />High (&gt;75%)</span>
              <span className="legend-item"><span className="legend-dot yellow" />Medium (40-75%)</span>
              <span className="legend-item"><span className="legend-dot green" />Low (&lt;40%)</span>
            </div>
          </article>
        </section>

        {/* Bottleneck Panel Box */}
        <section className="bottleneck-panel" aria-label="frequent bottlenecks detected">
          <h3 className="bottleneck-header">Frequent Bottlenecks Detected</h3>
          <p className="bottleneck-text">
            Route A1 Kumbakonam, Route A2 Swamimalai, Route B1 Yaravancheri &amp; Route B2 Thanjavur record high occupancy rates during morning and evening rush hours.
          </p>

          <div className="bottleneck-actions">
            <button
              className="action-btn primary"
              type="button"
              onClick={() => navigate('/PassengerRecords')}
            >
              Log Passenger Count
            </button>
            <button
              className="action-btn"
              type="button"
              onClick={() => navigate('/ManageBusRoutes')}
            >
              Manage Bus Routes
            </button>
            <button
              className="action-btn"
              type="button"
              onClick={() => navigate('/CrowdAnalytics')}
            >
              View Crowd Analytics
            </button>
          </div>
        </section>
      </main>
    </div>
  )
}

export default Overview
